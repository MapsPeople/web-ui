import { createContext, useContext, useCallback, useState, useRef, useEffect } from 'react';
import PropTypes from 'prop-types';
import { useAtomValue } from 'jotai';
import apiKeyState from '../atoms/apiKeyState';
import { processFunctionData } from './processFunctionData';
import { resolveChatApiUrl } from './resolveChatApiUrl';

// Create the context
const GeminiContext = createContext();

const API_BASE_URL = resolveChatApiUrl(import.meta.env.VITE_CHAT_API_URL);
const DEBUG = import.meta.env.VITE_GEMINI_DEBUG === 'true';

// Server token limit warnings: APPROACHING from 75% used, CRITICAL from 90%
const TOKEN_WARNING_STATUS = {
    SESSION_TOKEN_LIMIT_APPROACHING: 'warning',
    SESSION_TOKEN_LIMIT_CRITICAL: 'critical'
};

export function GeminiProvider({ children, enabled }) {
    const [isLoading, setIsLoading] = useState(false);
    const [sessionStatus, setSessionStatus] = useState('active'); // 'active' | 'warning' | 'critical' | 'exhausted' | 'unavailable'
    const defaultPrompt = '';
    const apiKey = useAtomValue(apiKeyState);

    // The monthly cap is per solution, so another API key may have Ask available again
    useEffect(() => {
        setSessionStatus(status => status === 'unavailable' ? 'active' : status);
    }, [apiKey]);

    // Store session info - using refs to track current session without causing re-renders
    const sessionIdRef = useRef(null);
    const currentApiKeyRef = useRef(null);

    const resetSession = useCallback(async () => {
        if (sessionIdRef.current) {
            try {
                await fetch(`${API_BASE_URL}/api/chat/end/${sessionIdRef.current}`, { method: 'DELETE' });
            } catch (error) {
                console.warn('Error ending session on reset:', error);
            }
            sessionIdRef.current = null;
            currentApiKeyRef.current = null;
        }
        // 'unavailable' (the solution's monthly cap is reached) lasts until the page reloads or the API key changes
        setSessionStatus(status => status === 'unavailable' ? status : 'active');
    }, []);

    // Helper function to create or get session
    const ensureSession = useCallback(async (apiKey) => {
        // Every chat request starts here, so an unset URL never reaches fetch as a relative path
        if (!API_BASE_URL) {
            throw new Error('VITE_CHAT_API_URL is not set. Set it at build time (see .env.example).');
        }

        // Check if we need to create a new session
        const needsNewSession =
            !sessionIdRef.current ||
            currentApiKeyRef.current !== apiKey;

        if (needsNewSession) {
            setSessionStatus(status => status === 'unavailable' ? status : 'active');

            // If we have an old session, clean it up first
            if (sessionIdRef.current) {
                try {
                    await fetch(`${API_BASE_URL}/api/chat/end/${sessionIdRef.current}`, {
                        method: 'DELETE'
                    });
                } catch (error) {
                    console.warn('Error ending previous session:', error);
                }
            }

            // Create new session with a client-generated session ID
            const sessionId = crypto.randomUUID();
            const startRes = await fetch(`${API_BASE_URL}/api/chat/start`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    apiKey,
                    sessionId
                })
            });

            if (!startRes.ok) {
                const errorData = await startRes.json().catch(() => ({}));
                throw new Error(errorData.error || `Failed to create session: ${startRes.status}`);
            }

            sessionIdRef.current = sessionId;
            currentApiKeyRef.current = apiKey;
        }

        return sessionIdRef.current;
    }, []);

    // Helper function to process function data into the shape consumers need.
    // Returns all per-response results so they can be delivered via onComplete
    // rather than through provider-level state.
    const processFunctionDataCallback = useCallback((functionData) => processFunctionData(functionData), []);

    // Handle streaming response from /api/chat/stream endpoint
    const handleStreamingResponse = useCallback(async (sessionId, prompt, extra, callbacks) => {
        const { onUpdate, onComplete } = callbacks;

        try {
            const streamRes = await fetch(`${API_BASE_URL}/api/chat/stream`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    sessionId,
                    message: prompt,
                    extra: extra
                })
            });

            if (!streamRes.ok) {
                const errorData = await streamRes.json().catch(() => ({}));
                throw new Error(errorData.error || `HTTP error! status: ${streamRes.status}`);
            }

            if (!streamRes.body) {
                throw new Error('Streaming response body is empty');
            }
            const reader = streamRes.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';
            let fullResponse = '';
            let lastFunctionData = null;

            let streamTokenLimitWarning;
            let reading = true;
            while (reading) {
                const { done, value } = await reader.read();
                if (done) {
                    reading = false;
                }

                if (!done) {
                    buffer += decoder.decode(value, { stream: true });
                }

                const lines = buffer.split('\n');

                // Keep the last incomplete line in the buffer (unless we're done)
                buffer = !done ? (lines.pop() || '') : '';

                for (const line of lines) {
                    if (!line.trim() || line.startsWith(':')) continue;

                    // Parse SSE format: "data: {...}"
                    if (line.startsWith('data: ')) {
                        // Remove SSE "data: " prefix (6 characters)
                        const jsonStr = line.slice(6);

                        // Skip completion signal
                        if (jsonStr === '[DONE]') {
                            continue;
                        }

                        try {
                            const chunk = JSON.parse(jsonStr);

                            // Handle server warning signals without passing them to onUpdate
                            if (TOKEN_WARNING_STATUS[chunk.warning]) {
                                streamTokenLimitWarning = chunk.warning;
                                continue;
                            }

                            // Update consumer with the flag and text
                            if (onUpdate) {
                                onUpdate({
                                    text: chunk.text,
                                    isThought: chunk.isThought
                                });
                            }

                            // Accumulate response text (both thoughts and responses)
                            fullResponse += chunk.text;

                            // Track function data if present
                            if (chunk.functionResponse) {
                                lastFunctionData = chunk.functionResponse;
                            }

                            // Log tool calls if present
                            if (chunk.log?.toolCalls) {
                                DEBUG && console.log('Agent tool calls:\n' + JSON.stringify(chunk.log.toolCalls, null, 2));
                            }
                        } catch (parseError) {
                            console.warn('Failed to parse streaming chunk:', jsonStr, parseError);
                        }
                    }
                }

                if (done) {
                    break;
                }
            }

            if (streamTokenLimitWarning) setSessionStatus(TOKEN_WARNING_STATUS[streamTokenLimitWarning]);

            const processed = processFunctionDataCallback(lastFunctionData);
            DEBUG && console.log('Search result IDs:', processed.searchResultIds);

            if (onComplete) {
                onComplete({
                    response: fullResponse,
                    functionData: lastFunctionData,
                    searchResultIds: processed.searchResultIds,
                    directionsLocationIds: processed.directionsLocationIds,
                    distanceResults: processed.distanceResults,
                });
            }

            return fullResponse;
        } catch (error) {
            console.error('Error in streaming response:', error);
            throw error;
        }
    }, [processFunctionDataCallback]);

    // Handle non-streaming API response
    const handleNonStreamingResponse = useCallback(async (sessionId, prompt, extra, onComplete) => {
        const messageRes = await fetch(`${API_BASE_URL}/api/chat/message`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                sessionId,
                message: prompt,
                extra: extra
            })
        });

        if (!messageRes.ok) {
            const errorData = await messageRes.json().catch(() => ({}));
            throw new Error(errorData.error || `HTTP error! status: ${messageRes.status}`);
        }

        const { response, tools, functionData, warning } = await messageRes.json();

        if (TOKEN_WARNING_STATUS[warning]) setSessionStatus(TOKEN_WARNING_STATUS[warning]);

        const processed = processFunctionDataCallback(functionData);

        DEBUG && console.log('Search result IDs:', processed.searchResultIds);
        DEBUG && console.log('Agent tool calls:\n' + JSON.stringify(tools, null, 2));

        if (onComplete) {
            onComplete({
                response,
                tools,
                functionData,
                searchResultIds: processed.searchResultIds,
                directionsLocationIds: processed.directionsLocationIds,
                distanceResults: processed.distanceResults,
            });
        }

        return response;
    }, [processFunctionDataCallback]);

    // Wrapper function to generate a response using the Gemini service
    // Supports optional callbacks for streaming and intermediate data
    const generateResponseWrapper = useCallback(async (apiKey, prompt, options = {}) => {
        if (!enabled) {
            const errorMessage = '';
            if (options.onComplete) {
                options.onComplete({ response: errorMessage, error: new Error('Gemini provider is disabled') });
            }
            return errorMessage;
        }

        setIsLoading(true);

        try {
            DEBUG && console.log('Generating response for prompt:', prompt);

            // Extract options
            const extra = options.extra || {};
            const { onUpdate, onComplete } = options;

            // Ensure we have a valid session
            const sessionId = await ensureSession(apiKey);

            // Route to streaming or non-streaming endpoint based on callbacks
            if (onUpdate) {
                return await handleStreamingResponse(sessionId, prompt, extra, {
                    onUpdate,
                    onComplete
                });
            }

            return await handleNonStreamingResponse(sessionId, prompt, extra, onComplete);
        } catch (error) {
            if (error?.message === 'SESSION_TOKEN_LIMIT_EXCEEDED') {
                setSessionStatus('exhausted');
                const limitMessage = 'SESSION_LIMIT_MESSAGE';
                if (options.onComplete) {
                    options.onComplete({ response: limitMessage, error });
                }
                return limitMessage;
            }

            // The chat server answers 503 with this code when the solution's monthly cap is reached.
            // Keyed on the code, not the status: a 503 can also mean the MCP server is down.
            if (error?.message === 'ASK_UNAVAILABLE') {
                setSessionStatus('unavailable');
                const unavailableMessage = 'ASK_UNAVAILABLE_MESSAGE';
                if (options.onComplete) {
                    options.onComplete({ response: unavailableMessage, error });
                }
                return unavailableMessage;
            }

            console.error('Error generating response:', error);
            if (error instanceof Error) {
                console.error('Error message:', error.message);
                console.error('Error stack:', error.stack);
            }

            const errorMessage = 'I\'m sorry, I encountered an error processing your request. Please try again later.';
            // Call onComplete with error if provided
            if (options.onComplete) {
                options.onComplete({ response: errorMessage, error });
            }
            return errorMessage;
        } finally {
            setIsLoading(false);
        }
    }, [ensureSession, enabled, handleStreamingResponse, handleNonStreamingResponse]);

    // Cleanup: end session on unmount
    useEffect(() => {
        return () => {
            if (sessionIdRef.current) {
                fetch(`${API_BASE_URL}/api/chat/end/${sessionIdRef.current}`, {
                    method: 'DELETE'
                }).catch(error => {
                    console.warn('Error ending session on unmount:', error);
                });
            }
        };
    }, []);

    // Provider value
    const geminiContextValue = {
        // Hides the Ask entry points once Ask is unavailable
        enabled: enabled && sessionStatus !== 'unavailable',
        generateResponse: generateResponseWrapper,
        isLoading,
        defaultPrompt,
        sessionStatus,
        resetSession
    };

    return (
        <GeminiContext.Provider value={geminiContextValue}>
            {children}
        </GeminiContext.Provider>
    );
}

// Custom hook to use the Gemini context
export function useGemini() {
    const context = useContext(GeminiContext);
    if (context === undefined) {
        throw new Error('useGemini must be used within a GeminiProvider');
    }
    return context;
}

export default GeminiProvider;

GeminiProvider.propTypes = {
    children: PropTypes.node.isRequired,
    enabled: PropTypes.bool
};