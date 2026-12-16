import { randomUUID } from 'node:crypto';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import chatHistoryState from '../../atoms/chatHistoryState';
import apiKeyState from '../../atoms/apiKeyState';
import { initialChatMessageState } from '../../hooks/useInitialChatMessage';
import initI18n from '../../i18n/initialize';
import { GeminiProvider, useGemini } from '../../providers/GeminiProvider';
import ChatWindow from './ChatWindow';

jest.mock('../../providers/chatConfig', () => ({ API_BASE_URL: 'https://chat.test', DEBUG: false }));
jest.mock('../../hooks/useIsDesktop', () => ({ useIsDesktop: () => true }));
jest.mock('./ChatMessages/ChatMessages', () => () => null);
jest.mock('../../assets/chat-mode-icon.svg?react', () => () => null, { virtual: true });
jest.mock('../../assets/close.svg?react', () => () => null, { virtual: true });
jest.mock('../../assets/send.svg?react', () => () => null, { virtual: true });

const atLimit = '😀'.repeat(500);
const tooLongMessage = 'Forkort din besked til højst 1000 tegn, og prøv igen.';

beforeAll(() => {
    crypto.randomUUID = randomUUID;
    initI18n('da');
});

beforeEach(() => {
    sessionStorage.setItem('chatUsageConsentAccepted', 'true');
    global.fetch = jest.fn().mockResolvedValue({ ok: true });
});

function renderChat(initial = '') {
    const store = createStore();
    store.set(apiKeyState, 'test-key');
    store.set(initialChatMessageState, initial);
    render(<Provider store={store}><GeminiProvider enabled><ChatWindow isVisible onClose={jest.fn()} /></GeminiProvider></Provider>);
    return store;
}

test('the textarea counts UTF-16 units and describes the last 100 characters', () => {
    renderChat();
    const input = screen.getByRole('textbox');
    expect(input.maxLength).toBe(1000);
    for (const [value, description] of [
        ['a'.repeat(899), ''],
        ['😀'.repeat(450), '900 af 1000 tegn'],
        [atLimit, '1000 af 1000 tegn'],
        ['', '']
    ]) {
        fireEvent.change(input, { target: { value } });
        expect(input).toHaveAccessibleDescription(description);
        expect(screen.getByRole('status')).toHaveTextContent(description);
    }
});

test('rejects an oversized search question before sending or recording any part of it', () => {
    const store = renderChat(atLimit + 'a');
    expect(store.get(initialChatMessageState)).toBe('');
    expect(fetch).not.toHaveBeenCalled();
    expect(store.get(chatHistoryState)).toEqual([
        expect.objectContaining({ type: 'server', error: true, text: tooLongMessage })
    ]);
});

function rejectNextMessage(status) {
    fetch.mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({
        ok: false, status, json: async () => ({ error: 'MESSAGE_TOO_LONG', maxLength: 1000 })
    });
}

test.each([400, 413])('sends an exact-limit search question in full and localizes the HTTP %i stream error', async status => {
    rejectNextMessage(status);
    const store = renderChat(atLimit);
    await waitFor(() => expect(store.get(chatHistoryState).at(-1)?.text).toBe(tooLongMessage));
    const [url, request] = fetch.mock.calls[1];
    expect(url).toBe('https://chat.test/api/chat/stream');
    expect(JSON.parse(request.body).message).toBe(atLimit);
    expect(store.get(chatHistoryState)).toEqual([
        expect.objectContaining({ type: 'user', text: atLimit }),
        expect.objectContaining({ type: 'server', error: true, text: tooLongMessage })
    ]);
});

test('localizes a MESSAGE_TOO_LONG error from the non-streaming endpoint', async () => {
    rejectNextMessage(413);
    const store = createStore();
    store.set(apiKeyState, 'test-key');
    const { result } = renderHook(useGemini, {
        wrapper: ({ children }) => <Provider store={store}><GeminiProvider enabled>{children}</GeminiProvider></Provider>
    });
    await act(async () => {
        expect(await result.current.generateResponse('test-key', atLimit)).toBe(tooLongMessage);
    });
    expect(fetch.mock.calls[1][0]).toBe('https://chat.test/api/chat/message');
});
