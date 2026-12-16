import { useEffect, useLayoutEffect, useRef, useCallback, useState } from 'react';
import { useGemini } from '../../providers/GeminiProvider';
import { useAtomValue, useAtom, useStore } from 'jotai';
import chatHistoryState from '../../atoms/chatHistoryState';
import { chatVisitState, useChatAction } from '../../hooks/useChatAction';
import { useInitialChatMessage } from '../../hooks/useInitialChatMessage';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import { useKeyboardHeight } from '../../hooks/useKeyboardHeight';
import PropTypes from 'prop-types';
import './ChatWindow.scss';

import primaryColorState from '../../atoms/primaryColorState';
import apiKeyState from '../../atoms/apiKeyState';
import userPositionState from '../../atoms/userPositionState';
import currentVenueNameState from '../../atoms/currentVenueNameState';
import venueListState from '../../atoms/venueListState';
import userLocationShareState from '../../atoms/userLocationShareState';
import ChatMessages from './ChatMessages/ChatMessages';
import { MAX_MESSAGE_LENGTH } from '../../constants/chat';
import ChatInput from './ChatInput/ChatInput';
import LocationConsentPopup from './LocationConsentPopup/LocationConsentPopup';
import UsageConsentOverlay from './UsageConsentOverlay/UsageConsentOverlay';
import { useTranslation } from 'react-i18next';


function ChatWindow(props) {
    const visit = useAtomValue(chatVisitState);
    return <Conversation key={visit} {...props} />;
}

function Conversation({ isVisible, onClose, onSearchResults, onShowRoute }) {
    const { t } = useTranslation();
    const primaryColor = useAtomValue(primaryColorState);
    const apiKey = useAtomValue(apiKeyState);
    const userPosition = useAtomValue(userPositionState);
    const currentVenueName = useAtomValue(currentVenueNameState);
    const venueList = useAtomValue(venueListState);
    const isDesktop = useIsDesktop();
    const chatWindowRef = useRef(null);
    const sending = useRef(null);
    const { getInitialMessage, clearInitialMessage } = useInitialChatMessage();
    const keyboardHeight = useKeyboardHeight(isDesktop);
    const isMobileKeyboardVisible = keyboardHeight > 0;

    // Use Gemini provider
    const { generateResponse, isLoading, sessionStatus, resetSession, cancelRequest, kiosk, kioskConsent, setKioskConsent } = useGemini();
    const startAction = useChatAction();
    const store = useStore();
    const visit = useAtomValue(chatVisitState);
    useLayoutEffect(() => {
        if (isVisible) return cancelRequest;
    }, [isVisible, cancelRequest]);

    // Use Jotai for chat history
    const [chatHistory, setChatHistory] = useAtom(chatHistoryState);

    // Location sharing consent state
    const [locationShareConsent, setLocationShareConsent] = useAtom(userLocationShareState);

    const [personalConsent, setPersonalConsent] = useState(() => {
        try {
            return !kiosk && sessionStorage.getItem('chatUsageConsentAccepted') === 'true';
        } catch {
            return false;
        }
    });
    const usageConsentAccepted = kiosk ? kioskConsent : personalConsent;

    // Pending message waiting for consent decision
    const [pendingMessage, setPendingMessage] = useState(null);

    // Track the current thought during streaming
    const [currentThought, setCurrentThought] = useState('');

    // Deferred animation state: starts false, becomes true after isVisible so off-screen state is painted
    const [isAnimated, setIsAnimated] = useState(false);

    // Show consent popup when user position is available and consent hasn't been decided
    const shouldShowConsentPopup = userPosition && locationShareConsent === null && pendingMessage !== null;

    const handleConsentAccept = useCallback(() => {
        setLocationShareConsent('granted');
    }, [setLocationShareConsent]);

    const handleConsentDecline = useCallback(() => {
        setLocationShareConsent('denied');
    }, [setLocationShareConsent]);

    const handleDisclaimerDecline = () => {
        clearInitialMessage();
        onClose();
    };

    const handleDisclaimerAccept = () => {
        if (kiosk) return setKioskConsent(true);
        setPersonalConsent(true);
        try {
            sessionStorage.setItem('chatUsageConsentAccepted', 'true');
        } catch {
            // Consent still applies while this window is open.
        }
    };

    const fetchLocationsAndUpdateMessage = useCallback(async (searchResultIds, messageId, signal) => {
        try {
            const promises = searchResultIds.map(id =>
                window.mapsindoors.services.LocationsService.getLocation(id)
            );
            const results = await Promise.allSettled(promises);
            if (signal.aborted) return;
            const validLocations = results
                .filter(result => result.status === 'fulfilled' && result.value !== null)
                .map(result => result.value);

            setChatHistory(prev => {
                const updatedHistory = [...prev];
                const messageIndex = updatedHistory.findIndex(m => m.id === messageId);
                if (messageIndex >= 0) {
                    updatedHistory[messageIndex] = { ...updatedHistory[messageIndex], locations: validLocations };
                }
                return updatedHistory;
            });
            return validLocations;
        } catch (error) {
            console.error('ChatWindow: Error fetching locations by IDs:', error);
            return [];
        }
    }, []);

    // Handle sending messages
    // messageText is required - from the ChatInput component
    const handleSendMessage = useCallback(async (messageText) => {
        const trimmedMessage = messageText.trim();

        // Block all messages until usage consent is accepted
        if (visit !== store.get(chatVisitState) || !isVisible || !usageConsentAccepted || sessionStatus === 'unavailable' || sessionStatus === 'exhausted') return;

        if (!trimmedMessage || isLoading || sending.current) return;

        if (messageText.length > MAX_MESSAGE_LENGTH) {
            setChatHistory(prev => [...prev, {
                id: crypto.randomUUID(),
                type: 'server',
                error: true,
                text: t('Chat message too long', { limit: MAX_MESSAGE_LENGTH })
            }]);
            return;
        }

        // If user position is available but consent hasn't been decided, wait for consent
        if (userPosition && locationShareConsent === null) {
            setPendingMessage(trimmedMessage);
            return;
        }

        const signal = startAction();
        const userMessage = {
            id: crypto.randomUUID(),
            text: trimmedMessage,
            type: 'user'
        };

        // Build extra context object
        const extra = {};

        // Add user position and timezone if available and consent is granted
        if (userPosition && locationShareConsent === 'granted') {
            extra.userPosition = {
                latitude: userPosition.coords.latitude,
                longitude: userPosition.coords.longitude,
                floor: userPosition.floorIndex?.toString()
            };
            extra.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        }

        // Add venue info if available
        if (currentVenueName) {
            const currentVenueItem = venueList.find(venue => venue.name.toLowerCase() === currentVenueName.toLowerCase());

            extra.venue = {
                name: currentVenueName
            };

            if (currentVenueItem?.id) {
                extra.venue.venueId = currentVenueItem.id;
            }
        }

        sending.current = signal;
        try {
            const responseId = crypto.randomUUID();
            setCurrentThought(''); // Reset current thought when starting a new message

            const placeholder = { id: responseId, text: '', type: 'server', locations: [], directionsLocationIds: null };
            setChatHistory(prev => [...prev, userMessage, placeholder]);

            // Call with streaming callbacks to update the message as chunks arrive and to set the current thought
            // The provider will handle updating the message text and metadata as chunks arrive, and will call onComplete when done
            await generateResponse(apiKey, trimmedMessage, {
                extra,
                onCancel: () => {
                    setChatHistory(prev => prev.filter(message => message.id !== responseId));
                    setCurrentThought('');
                    sending.current = null;
                },
                onExpired: () => {
                    setChatHistory(history => history.map(message =>
                        message.id === userMessage.id ? { ...message, startsSession: true } : message
                    ));
                },
                onUpdate: ({ text, isThought }) => {
                    if (isThought) {
                        // Update UI with current thought
                        setCurrentThought(text);
                    } else {
                        // Update message with response text
                        setChatHistory(prev => {
                            const updatedHistory = [...prev];
                            const messageIndex = updatedHistory.findIndex(m => m.id === responseId);
                            if (messageIndex >= 0) {
                                updatedHistory[messageIndex] = {
                                    ...updatedHistory[messageIndex],
                                    text: (updatedHistory[messageIndex].text || '') + text
                                };
                            }
                            return updatedHistory;
                        });
                    }
                },
                onComplete: (payload) => {
                    if (payload && payload.error) {
                        setChatHistory(prev => {
                            const updatedHistory = [...prev];
                            const messageIndex = updatedHistory.findIndex(m => m.id === responseId);
                            if (messageIndex >= 0) {
                                updatedHistory[messageIndex] = {
                                    ...updatedHistory[messageIndex],
                                    text: {
                                        SESSION_RESTART_FAILED: t('Session restart failed'),
                                        SESSION_LIMIT_MESSAGE: t('Session limit message'),
                                        ASK_UNAVAILABLE_MESSAGE: t('Ask unavailable message')
                                    }[payload.response] ?? (payload.response || t('An error occurred')),
                                    error: true
                                };
                            }
                            return updatedHistory;
                        });
                    } else if (payload) {
                        const { searchResultIds, directionsLocationIds, distanceResults } = payload;

                        if (directionsLocationIds || distanceResults?.length > 0) {
                            const messageUpdates = {};
                            if (directionsLocationIds) {
                                messageUpdates.directionsLocationIds = directionsLocationIds;
                                messageUpdates.canShowRoute = true;
                                messageUpdates.routeDirections = directionsLocationIds;
                            }
                            if (distanceResults?.length > 0) {
                                messageUpdates.distanceResults = distanceResults;
                            }
                            setChatHistory(prev => {
                                const history = [...prev];
                                const messageIndex = history.findIndex(m => m.id === responseId);
                                if (messageIndex >= 0) history[messageIndex] = { ...history[messageIndex], ...messageUpdates };
                                return history;
                            });
                        }

                        if (searchResultIds?.length > 0) {
                            fetchLocationsAndUpdateMessage(searchResultIds, responseId, signal).then(locations => {
                                if (!signal.aborted) onSearchResults?.(locations);
                            });
                        } else {
                            onSearchResults?.([]);
                        }
                    }
                    setCurrentThought('');
                }
            });
        } catch (error) {
            if (signal.aborted) return;
            setChatHistory(prev => [
                ...prev,
                {
                    id: crypto.randomUUID(),
                    text: 'Sorry, I encountered an error processing your request.',
                    type: 'server',
                    locations: []
                }
            ]);
            setCurrentThought('');
        } finally {
            if (sending.current === signal) sending.current = null;
        }
    }, [visit, store, isVisible, sessionStatus, startAction, isLoading, generateResponse, apiKey, userPosition, currentVenueName, venueList, locationShareConsent, usageConsentAccepted, onSearchResults, fetchLocationsAndUpdateMessage, setChatHistory, t]);

    // Send pending message after consent is decided
    useEffect(() => {
        if (pendingMessage && locationShareConsent !== null) {
            const messageToSend = pendingMessage;
            setPendingMessage(null);
            handleSendMessage(messageToSend);
        }
    }, [locationShareConsent, pendingMessage, handleSendMessage]);

    // Automatically send initial message when chat opens with a message from search
    // This is used to send the initial message from the search field when the chat window opens
    useEffect(() => {
        if (isVisible && !isLoading && usageConsentAccepted) {
            const initialMessage = getInitialMessage();

            if (initialMessage && initialMessage.trim()) {
                clearInitialMessage();
                handleSendMessage(initialMessage);
            }
        }
    }, [isVisible, isLoading, usageConsentAccepted, getInitialMessage, clearInitialMessage, handleSendMessage]);

    // Manage animation state for mobile: defer the animation class application so the off-screen state is painted first
    useEffect(() => {
        if (!isDesktop) {
            if (isVisible) {
                setIsAnimated(true);
            } else {
                setIsAnimated(false);
            }
        }
    }, [isVisible, isDesktop]);

    /**
     * Get the layout classes for the ChatWindow component based on current state
     *
     * @returns {string} Space-separated class names
     *
     * Desktop: Returns 'chat-window desktop'
     * Mobile without keyboard: Returns 'chat-window mobile' (with 'chat-window--visible' when animated)
     * Mobile with keyboard: Returns 'chat-window mobile chat-window--keyboard-visible' (with 'chat-window--visible' when animated)
     */
    function getChatWindowLayout() {
        const baseClass = 'chat-window';

        const consentBackdropClass = !usageConsentAccepted ? ' chat-window--consent' : '';

        // Desktop layout - no keyboard handling needed
        if (isDesktop) {
            return `${baseClass} desktop${consentBackdropClass}`;
        }

        // Mobile layout with keyboard visible - adds modifier class for positioning
        if (isMobileKeyboardVisible) {
            return `${baseClass} mobile chat-window--keyboard-visible${consentBackdropClass}${isAnimated ? ' chat-window--visible' : ''}`;
        }

        // Mobile layout without keyboard - default position at bottom with animation
        return `${baseClass} mobile${consentBackdropClass}${isAnimated ? ' chat-window--visible' : ''}`;
    }

    /**
     * Get inline styles for the ChatWindow component based on current state
     * 
     * @returns {Object} Style object with CSS custom properties
     *
     * Always includes: '--chat-window-primary-color'
     * Mobile with keyboard: Also includes '--keyboard-height'
     */
    function getChatWindowStyles() {
        const baseStyles = {
            '--chat-window-primary-color': primaryColor
        };

        // Add keyboard height for mobile when keyboard is visible
        if (!isDesktop && isMobileKeyboardVisible) {
            return {
                ...baseStyles,
                '--keyboard-height': `${keyboardHeight}px`
            };
        }

        return baseStyles;
    }

    // Only show the chat window if it's visible
    if (!isVisible) return null;

    return (
        <div ref={chatWindowRef} className={getChatWindowLayout()} style={getChatWindowStyles()}>
            <ChatInput
                onSendMessage={handleSendMessage}
                isLoading={isLoading}
                onClose={() => {
                    cancelRequest?.();
                    onClose();
                }}
                disabled={!usageConsentAccepted}
                inputDisabled={sessionStatus === 'exhausted' || sessionStatus === 'unavailable'}
                primaryColor={primaryColor}
            />
            {!usageConsentAccepted ? (
                <UsageConsentOverlay onAccept={handleDisclaimerAccept} onDecline={handleDisclaimerDecline} />
            ) : (
                <>
                    {shouldShowConsentPopup && (
                        <LocationConsentPopup
                            onAccept={handleConsentAccept}
                            onDecline={handleConsentDecline}
                        />
                    )}
                    {sessionStatus !== 'active' && sessionStatus !== 'unavailable' && (
                        <div className={`chat-window__token-warning chat-window__token-warning--${sessionStatus}`} role="alert" aria-live="polite">
                            <span>{{
                                exhausted: t('Session limit reached'),
                                critical: t('Session limit almost reached')
                            }[sessionStatus] ?? t('Session limit approaching')}</span>
                            <button onClick={resetSession}>{t('Start new session')}</button>
                        </div>
                    )}
                    <ChatMessages
                        chatHistory={chatHistory.filter(message => message.type !== 'server' || message.text)} // Filter out empty server messages
                        isLoading={isLoading}
                        primaryColor={primaryColor}
                        onShowRoute={onShowRoute ? directions => {
                            if (isLoading || sending.current || store.get(chatHistoryState) !== chatHistory) return;
                            onShowRoute(directions, startAction());
                        } : undefined}
                        currentThought={currentThought}
                    />
                </>
            )}
            <p className="chat-window__disclaimer">
                {t('AI disclaimer')}
            </p>
        </div>
    );
}

Conversation.propTypes = {
    isVisible: PropTypes.bool.isRequired,
    onClose: PropTypes.func.isRequired,
    onSearchResults: PropTypes.func,
    onShowRoute: PropTypes.func
};

export default ChatWindow;
