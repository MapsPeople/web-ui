import { fireEvent, render, renderHook, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { useInitialChatMessage } from '../../hooks/useInitialChatMessage';
import initI18n from '../../i18n/initialize';
import Search from './Search';

jest.mock('../../providers/GeminiProvider', () => ({ useGemini: () => ({ enabled: true }) }));
jest.mock('../../hooks/useIsDesktop', () => ({ useIsDesktop: () => true }));
jest.mock('../../hooks/useIsKioskContext', () => ({ useIsKioskContext: () => false }));
jest.mock('../../helpers/GetDesktopPaddingLeft', () => () => 0);
jest.mock('../../helpers/GetDesktopPaddingBottom', () => () => 0);
jest.mock('../../assets/legend.svg?react', () => () => null, { virtual: true });
jest.mock('../../assets/ask-with-ai-icon.svg?react', () => () => null, { virtual: true });
jest.mock('./Categories/Categories', () => () => null);
jest.mock('../WebComponentWrappers/ListItemLocation/ListItemLocation', () => () => null);
jest.mock('../WebComponentWrappers/Keyboard/Keyboard', () => () => null);
jest.mock('../WebComponentWrappers/Search/Search', () => {
    const React = require('react');
    const { useSetAtom } = require('jotai');
    const searchInputState = require('../../atoms/searchInputState').default;

    const PropTypes = require('prop-types');

    const MockSearchField = React.forwardRef(function MockSearchField({ inputFocused, changed, cleared }, ref) {
        const inputRef = React.useRef(null);
        const setSearchInput = useSetAtom(searchInputState);

        React.useEffect(() => {
            setSearchInput(inputRef.current);
        }, [setSearchInput]);

        React.useImperativeHandle(ref, () => ({
            getValue: () => inputRef.current?.value ?? '',
            clear: () => {
                if (inputRef.current) inputRef.current.value = '';
                cleared?.();
            },
            triggerSearch: jest.fn(),
            setDisplayText: jest.fn(),
            focusInput: jest.fn(),
            getInputField: () => inputRef.current
        }));

        return (
            <input
                ref={inputRef}
                aria-label="Search input"
                onFocus={() => inputFocused?.()}
                onChange={() => changed?.()}
            />
        );
    });

    MockSearchField.propTypes = {
        inputFocused: PropTypes.func,
        changed: PropTypes.func,
        cleared: PropTypes.func
    };

    return MockSearchField;
});

const atLimit = '😀'.repeat(500);
const tooLong = atLimit + 'a';
const tooLongMessage = 'Shorten your message to 1000 characters or fewer and try again.';

beforeAll(() => {
    initI18n('en');
});

beforeEach(() => {
    renderHook(useInitialChatMessage).result.current.clearInitialMessage();
});

function renderSearch(onOpenChat = jest.fn()) {
    const store = createStore();
    render(
        <Provider store={store}>
            <Search categories={[]} isOpen onOpenChat={onOpenChat} />
        </Provider>
    );
    const input = screen.getByLabelText('Search input');
    fireEvent.focus(input);
    return { input, onOpenChat };
}

test.each(['button', 'enter'])('keeps oversized search text and shows an inline error on %s submit', method => {
    const { input, onOpenChat } = renderSearch();
    fireEvent.change(input, { target: { value: tooLong } });

    if (method === 'button') {
        fireEvent.click(screen.getByRole('button', { name: 'Ask with AI' }));
    } else {
        fireEvent.keyDown(input, { key: 'Enter' });
    }

    expect(screen.getByRole('alert')).toHaveTextContent(tooLongMessage);
    expect(input.value).toBe(tooLong);
    expect(onOpenChat).not.toHaveBeenCalled();
    expect(renderHook(useInitialChatMessage).result.current.getInitialMessage()).toBe('');

    fireEvent.change(input, { target: { value: atLimit } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    if (method === 'button') {
        fireEvent.click(screen.getByRole('button', { name: 'Ask with AI' }));
    } else {
        fireEvent.keyDown(input, { key: 'Enter' });
    }

    expect(onOpenChat).toHaveBeenCalledTimes(1);
    expect(input.value).toBe('');
    expect(renderHook(useInitialChatMessage).result.current.getInitialMessage()).toBe(atLimit);
});
