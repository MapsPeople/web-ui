import { randomUUID } from 'node:crypto';
import { fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { initialChatMessageState } from '../../hooks/useInitialChatMessage';
import { useGemini } from '../../providers/GeminiProvider';
import ChatWindow from './ChatWindow';

jest.mock('../../providers/GeminiProvider', () => ({ useGemini: jest.fn() }));
jest.mock('../../hooks/useIsDesktop', () => ({ useIsDesktop: () => true }));
jest.mock('./ChatInput/ChatInput', () => () => null);
jest.mock('./ChatMessages/ChatMessages', () => () => null);
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: key => key }) }));

const question = 'Where is the exit?';
const generateResponse = jest.fn();
let store;
const openChat = onClose => render(<Provider store={store}><ChatWindow isVisible onClose={onClose} /></Provider>);

beforeAll(() => { crypto.randomUUID = randomUUID; });

beforeEach(() => {
    sessionStorage.clear();
    generateResponse.mockClear();
    useGemini.mockReturnValue({ generateResponse, isLoading: false, sessionStatus: 'active' });
    store = createStore();
    store.set(initialChatMessageState, question);
});

test('declining discards the question when chat is reopened', () => {
    const chat = openChat(() => chat.unmount());
    fireEvent.click(screen.getByRole('button', { name: 'Usage consent decline' }));
    openChat(jest.fn());
    fireEvent.click(screen.getByRole('button', { name: 'Usage consent accept' }));
    expect(generateResponse).not.toHaveBeenCalled();
});

test('accepting sends the question once', () => {
    openChat(jest.fn());
    expect(generateResponse).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Usage consent accept' }));
    expect(generateResponse).toHaveBeenCalledTimes(1);
    expect(generateResponse.mock.calls[0][1]).toBe(question);
});
