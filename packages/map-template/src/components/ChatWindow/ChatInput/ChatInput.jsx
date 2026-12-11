import { useId, useRef, useCallback, useEffect, useState } from 'react';
import i18n from 'i18next';
import ChatModeIcon from '../../../assets/chat-mode-icon.svg?react';
import CloseIcon from '../../../assets/close.svg?react';
import SendIcon from '../../../assets/send.svg?react';
import { useIsDesktop } from '../../../hooks/useIsDesktop';
import { MAX_MESSAGE_LENGTH } from '../../../constants/chat';
import PropTypes from 'prop-types';
import './ChatInput.scss';

function ChatInput({ onSendMessage, isLoading, onClose, disabled, inputDisabled, primaryColor }) {
    const inputRef = useRef(null);
    const [inputValue, setInputValue] = useState('');
    const counterId = useId();
    const showCounter = inputValue.length >= MAX_MESSAGE_LENGTH - 100;
    const isDesktop = useIsDesktop();

    // Auto-focus input on mount only on desktop and when not disabled
    useEffect(() => {
        if (inputRef.current && isDesktop && !disabled && !inputDisabled) {
            requestAnimationFrame(() => {
                inputRef.current?.focus();
            });
        }
    }, [isDesktop, disabled, inputDisabled]);

    // Handle sending message from input
    const handleSend = useCallback(() => {
        const messageText = inputValue.trim();
        if (!messageText || isLoading) return;

        setInputValue('');
        onSendMessage(messageText);

        // Blur input on mobile to dismiss keyboard after sending message
        if (!isDesktop && inputRef.current) {
            inputRef.current.blur();
        }
    }, [inputValue, isLoading, onSendMessage, isDesktop]);

    // Handle Enter key in input field
    const handleKeyDown = useCallback((event) => {
        // Check if IME composition is in progress
        // keyCode 229 indicates an IME (Input Method Editor) composition event,
        //We prevent Enter from submitting while the user is still composing characters.
        if (event.isComposing || event.nativeEvent?.isComposing || event.keyCode === 229) {
            return;
        }
        if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            handleSend();
        }
    }, [handleSend]);

    return (
        <div className="chat-input">
            <div className={`chat-input__wrapper${disabled || inputDisabled ? ' chat-input__wrapper--disabled' : ''}`}>
                <ChatModeIcon className="chat-input__icon" />
                <textarea
                    ref={inputRef}
                    value={inputValue}
                    maxLength={MAX_MESSAGE_LENGTH}
                    aria-describedby={showCounter ? counterId : undefined}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Ask or search about anything"
                    className="chat-input__textarea"
                    aria-label={i18n.t('Chat message')}
                    rows={1}
                    disabled={disabled || inputDisabled}
                />
                {!isDesktop && (
                    <button
                        type="button"
                        onClick={handleSend}
                        disabled={!inputValue.trim() || isLoading || disabled || inputDisabled}
                        className="chat-input__send-button"
                        style={{ backgroundColor: inputValue.trim() && !isLoading && !disabled && !inputDisabled ? primaryColor : undefined }}
                        aria-label={i18n.t('Send message')}
                    >
                        <SendIcon />
                    </button>
                )}
            </div>
            {/* Remove from tab order while usage consent overlay is visible to prevent accidental closes */}
            <button
                type="button"
                onClick={disabled ? undefined : onClose}
                className={`chat-input__close-button${disabled ? ' chat-input__close-button--disabled' : ''}`}
                aria-label={i18n.t('Close chat')}
                tabIndex={disabled ? -1 : 0}
            >
                <CloseIcon />
            </button>
            <small className="chat-input__counter" id={counterId} role="status">
                {showCounter && i18n.t('Chat character count', { used: inputValue.length, limit: MAX_MESSAGE_LENGTH })}
            </small>
        </div>
    );
}

ChatInput.propTypes = {
    onSendMessage: PropTypes.func.isRequired,
    isLoading: PropTypes.bool.isRequired,
    onClose: PropTypes.func.isRequired,
    disabled: PropTypes.bool,
    inputDisabled: PropTypes.bool,
    primaryColor: PropTypes.string
};

export default ChatInput;