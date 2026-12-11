import { randomUUID } from 'node:crypto';
import { TextDecoder } from 'node:util';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import apiKeyState from '../../atoms/apiKeyState';
import userPositionState from '../../atoms/userPositionState';
import { useInitialChatMessage } from '../../hooks/useInitialChatMessage';
import { GeminiProvider } from '../../providers/GeminiProvider';
import ChatWindow from './ChatWindow';

jest.mock('../../providers/chatConfig', () => ({ API_BASE_URL: 'https://chat.test', DEBUG: false }));
jest.mock('../../hooks/useIsDesktop', () => ({ useIsDesktop: () => true }));
jest.mock('./ChatMessages/ChatMessages', () => () => null);
jest.mock('../../assets/chat-mode-icon.svg?react', () => () => null, { virtual: true });
jest.mock('../../assets/close.svg?react', () => () => null, { virtual: true });
jest.mock('../../assets/send.svg?react', () => () => null, { virtual: true });
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: key => key }) }));

const question = 'Where is the exit?';
const coords = { latitude: 51.5, longitude: -0.12 };

beforeAll(() => {
    crypto.randomUUID = randomUUID;
    global.TextDecoder = TextDecoder;
});

test.each([
    ['typed', 'accept'], ['typed', 'decline'],
    ['prefilled', 'accept'], ['prefilled', 'decline']
])('%s question waits for location choice: %s', async (source, choice) => {
    sessionStorage.setItem('chatUsageConsentAccepted', 'true');
    const store = createStore();
    store.set(apiKeyState, 'test-key');
    store.set(userPositionState, { coords, floorIndex: 0 });
    renderHook(useInitialChatMessage).result.current.setInitialMessage(source === 'prefilled' ? question : '');
    global.fetch = jest.fn(async () => ({
        ok: true,
        body: { getReader: () => ({ read: async () => ({ done: true }) }) }
    }));

    render(<Provider store={store}><GeminiProvider enabled><ChatWindow isVisible onClose={jest.fn()} /></GeminiProvider></Provider>);
    if (source === 'typed') {
        const input = screen.getByRole('textbox');
        fireEvent.change(input, { target: { value: question } });
        fireEvent.keyDown(input, { key: 'Enter' });
    }
    const button = screen.getByRole('button', { name: 'Location consent ' + choice });
    expect(fetch).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(button));

    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
        'https://chat.test/api/chat/start', 'https://chat.test/api/chat/stream'
    ]);
    const request = fetch.mock.calls[1][1];
    expect(request.method).toBe('POST');
    expect(JSON.parse(request.body)).toEqual({
        sessionId: expect.any(String),
        message: question,
        extra: choice === 'accept' ? {
            userPosition: { ...coords, floor: '0' },
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
        } : {}
    });
});
