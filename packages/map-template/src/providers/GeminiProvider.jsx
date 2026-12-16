import i18n from 'i18next';
import { MAX_MESSAGE_LENGTH } from '../constants/chat';
import { createContext, useContext, useCallback, useState, useRef, useLayoutEffect, useImperativeHandle } from 'react';
import PropTypes from 'prop-types';
import { useStore } from 'jotai';
import chatHistoryState from '../atoms/chatHistoryState';
import userLocationShareState from '../atoms/userLocationShareState';
import userPositionState from '../atoms/userPositionState';
import filteredLocationsState from '../atoms/filteredLocationsState';
import { initialChatMessageState } from '../hooks/useInitialChatMessage';
import { chatVisitState } from '../hooks/useChatAction';
import mapResetState from '../atoms/mapResetState';
import apiKeyState from '../atoms/apiKeyState';
import { readChatStreamEvents } from './parseChatStreamEvents';
import { processFunctionData } from './processFunctionData';
import { API_BASE_URL, DEBUG } from './chatConfig';

// Create the context
const GeminiContext = createContext();

export { DEBUG };

// Server token limit warnings: APPROACHING from 75% used, CRITICAL from 90%
const TOKEN_WARNING_STATUS = {
    SESSION_TOKEN_LIMIT_APPROACHING: 'warning',
    SESSION_TOKEN_LIMIT_CRITICAL: 'critical'
};

async function endSession(id) {
    if (!id) return;
    try {
        await fetch(`${API_BASE_URL}/api/chat/end/${id}`, { method: 'DELETE' });
    } catch {
        console.warn('Could not end session.');
    }
}

function isExpired(res, body) {
    // Only this pre-response rejection guarantees the question was never processed.
    return res.status === 404 && !res.redirected && body?.error === 'Session not found' &&
        Object.keys(body).length === 1 && /^application\/json(?:;|$)/i.test(res.headers?.get('content-type'));
}

async function readResponse(res, onUpdate, current) {
    if (!onUpdate) return res.json();
    if (!res.body) throw new Error('Streaming response body is empty');

    let response = '';
    let functionData = null;
    let warning;
    for await (const chunk of readChatStreamEvents(res.body.getReader())) {
        if (!current()) return;
        if (TOKEN_WARNING_STATUS[chunk?.warning]) {
            warning = chunk.warning;
            continue;
        }
        if (typeof chunk?.text === 'string') {
            onUpdate({ text: chunk.text, isThought: chunk.isThought });
            response += chunk.text;
        }
        if (chunk?.functionResponse) functionData = chunk.functionResponse;
    }
    return { response, functionData, warning };
}

export function GeminiProvider({ children, enabled, kiosk = false, resetRef, onVisitEnd }) {
    const store = useStore();
    const [isLoading, setIsLoading] = useState(false);
    const [sessionStatus, setSessionStatus] = useState('active');
    const [kioskConsent, setKioskConsent] = useState(false);
    const previousKiosk = useRef(kiosk);
    const session = useRef(null);
    const request = useRef(null);

    const cancelRequest = useCallback(() => {
        const controller = request.current;
        request.current = null;
        controller?.abort();
        setIsLoading(false);
    }, []);

    const resetSession = useCallback(() => {
        cancelRequest();
        const id = session.current;
        session.current = null;
        setSessionStatus(status => status === 'unavailable' ? status : 'active');
        store.set(chatVisitState, visit => visit + 1);
        store.set(chatHistoryState, []);
        store.set(initialChatMessageState, '');
        store.set(userLocationShareState, null);
        store.set(filteredLocationsState, []);
        if (kiosk) {
            setKioskConsent(false);
            store.set(userPositionState, null);
        }
        endSession(id);
    }, [cancelRequest, kiosk, store]);

    useImperativeHandle(resetRef, () => resetSession, [resetSession]);

    useLayoutEffect(() => {
        if (kiosk && !previousKiosk.current) resetSession();
        previousKiosk.current = kiosk;
        if (kiosk) {
            try {
                sessionStorage.removeItem('chatUsageConsentAccepted');
            } catch {
                // Shared devices use in-memory consent even when storage is blocked.
            }
        }
        // The parent owns the complete shared-display reset, including map history.
        const onPageHide = kiosk ? (onVisitEnd ?? resetSession) : cancelRequest;
        window.addEventListener('pagehide', onPageHide);
        window.addEventListener('popstate', cancelRequest);
        // A pending restart can resolve before the panel unmounts.
        const unsubscribeMap = store.sub(mapResetState, cancelRequest);
        const unsubscribe = store.sub(apiKeyState, () => {
            resetSession();
            setSessionStatus('active');
        });
        return () => {
            window.removeEventListener('pagehide', onPageHide);
            window.removeEventListener('popstate', cancelRequest);
            unsubscribeMap();
            unsubscribe();
            if (kiosk) resetSession();
            else {
                cancelRequest();
                endSession(session.current);
                session.current = null;
            }
        };
    }, [store, resetSession, kiosk, cancelRequest, onVisitEnd]);

    useLayoutEffect(() => {
        if (!enabled) cancelRequest();
    }, [enabled, cancelRequest]);

    const generateResponseWrapper = useCallback(async (apiKey, prompt, options = {}) => {
        const { onUpdate, onComplete, onExpired } = options;
        if (!enabled) {
            onComplete?.({ response: '', error: new Error('Provider is disabled') });
            return '';
        }
        if (request.current || apiKey !== store.get(apiKeyState)) return '';
        if (sessionStatus === 'unavailable') {
            onComplete?.({ response: 'ASK_UNAVAILABLE_MESSAGE', error: new Error('ASK_UNAVAILABLE') });
            return 'ASK_UNAVAILABLE_MESSAGE';
        }

        const controller = new AbortController();
        request.current = controller;
        if (options.onCancel) controller.signal.addEventListener('abort', options.onCancel, { once: true });
        const current = () => request.current === controller && apiKey === store.get(apiKeyState);
        const post = (endpoint, body) => fetch(`${API_BASE_URL}/api/chat/${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            signal: controller.signal
        });
        setIsLoading(true);
        let restarted = false;
        let result;
        try {
            if (!API_BASE_URL) throw new Error('VITE_CHAT_API_URL is not set. Set it at build time (see .env.example).');
            while (current()) {
                if (!session.current) {
                    setSessionStatus(status => status === 'unavailable' ? status : 'active');
                    const sessionId = crypto.randomUUID();
                    const start = await post('start', { apiKey, sessionId });
                    if (!current()) {
                        if (start.ok && sessionId !== session.current) endSession(sessionId);
                        return '';
                    }
                    if (!start.ok) {
                        const body = await start.json().catch(() => null);
                        throw new Error(body?.error || `Failed to create session: ${start.status}`);
                    }
                    session.current = sessionId;
                }

                const res = await post(onUpdate ? 'stream' : 'message', {
                    sessionId: session.current, message: prompt, extra: options.extra || {}
                });
                if (!current()) return '';
                if (!res.ok) {
                    const body = await res.json().catch(() => null);
                    if (!current()) return '';
                    if (isExpired(res, body)) {
                        session.current = null;
                        if (!restarted) {
                            restarted = true;
                            store.set(filteredLocationsState, []);
                            onExpired?.();
                            continue;
                        }
                    }
                    throw new Error(body?.error || `HTTP error! status: ${res.status}`);
                }

                const data = await readResponse(res, onUpdate, current);
                if (!current()) return '';
                if (TOKEN_WARNING_STATUS[data.warning]) setSessionStatus(TOKEN_WARNING_STATUS[data.warning]);
                result = {
                    response: data.response,
                    ...(!onUpdate && { tools: data.tools }),
                    functionData: data.functionData,
                    ...processFunctionData(data.functionData)
                };
                break;
            }
        } catch (error) {
            if (!current()) return '';
            let response;
            if (error?.message === 'MESSAGE_TOO_LONG') {
                response = i18n.t('Chat message too long', { limit: MAX_MESSAGE_LENGTH });
            } else if (error?.message === 'SESSION_TOKEN_LIMIT_EXCEEDED') {
                setSessionStatus('exhausted');
                response = 'SESSION_LIMIT_MESSAGE';
            } else if (error?.message === 'ASK_UNAVAILABLE') {
                setSessionStatus('unavailable');
                response = 'ASK_UNAVAILABLE_MESSAGE';
            } else {
                console.error('Error generating response.');
                response = restarted ? 'SESSION_RESTART_FAILED' : 'I\'m sorry, I encountered an error processing your request. Please try again later.';
            }
            result = { response, error };
        } finally {
            if (current()) {
                request.current = null;
                setIsLoading(false);
            }
        }
        if (!result) return '';
        onComplete?.(result);
        return result.response;
    }, [enabled, store, sessionStatus]);

    // Provider value
    const geminiContextValue = {
        // Hides the Ask entry points once Ask is unavailable
        enabled: enabled && sessionStatus !== 'unavailable',
        generateResponse: generateResponseWrapper,
        isLoading,
        defaultPrompt: '',
        kiosk,
        kioskConsent,
        setKioskConsent,
        cancelRequest,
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
    enabled: PropTypes.bool,
    kiosk: PropTypes.bool,
    resetRef: PropTypes.object,
    onVisitEnd: PropTypes.func
};