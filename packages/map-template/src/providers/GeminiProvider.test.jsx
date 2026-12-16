import { TextDecoder, TextEncoder } from 'node:util';
import { renderHook, act } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import apiKeyState from '../atoms/apiKeyState';

// API_BASE_URL is read when the module loads, so set it before requiring the provider
process.env.VITE_CHAT_API_URL = 'http://chat.test';
const { GeminiProvider, useGemini } = require('./GeminiProvider');

const GENERIC_ERROR = 'I\'m sorry, I encountered an error processing your request. Please try again later.';

const ok = (body = {}) => ({ ok: true, status: 200, json: async () => body });
const fail = (status, body) => ({ ok: false, status, json: async () => body ?? Promise.reject(new Error('no JSON body')) });

function storeWithKey(apiKey) {
    const store = createStore();
    store.set(apiKeyState, apiKey);
    return store;
}

function renderGemini(store = storeWithKey('api-key')) {
    return renderHook(() => useGemini(), {
        wrapper: ({ children }) => <Provider store={store}><GeminiProvider enabled>{children}</GeminiProvider></Provider>
    });
}

// Responds by endpoint: /start, /stream, /message
function mockFetch(responses) {
    global.fetch = jest.fn(async (url) => responses[url.split('/api/chat/')[1].split('/')[0]] ?? ok());
}

async function ask(result, { streaming, apiKey = 'api-key' }) {
    const onComplete = jest.fn();
    const onUpdate = jest.fn();
    let response;
    await act(async () => {
        response = await result.current.generateResponse(apiKey, 'Where is the cafe?', {
            onComplete,
            ...(streaming && { onUpdate })
        });
    });
    return { response, onComplete, onUpdate };
}

beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    global.TextDecoder = TextDecoder;
    // jsdom has no crypto.randomUUID
    crypto.randomUUID ??= () => 'session-id';
});

afterEach(() => {
    jest.restoreAllMocks();
});

describe('GeminiProvider when the chat server answers ASK_UNAVAILABLE (monthly cap reached)', () => {
    it.each([
        ['/start', { start: fail(503, { error: 'ASK_UNAVAILABLE' }) }, true],
        ['/stream', { stream: fail(503, { error: 'ASK_UNAVAILABLE' }) }, true],
        ['/message', { message: fail(503, { error: 'ASK_UNAVAILABLE' }) }, false]
    ])('from %s answers with the unavailable message and marks Ask unavailable', async (_endpoint, responses, streaming) => {
        mockFetch(responses);
        const { result } = renderGemini();

        const { response, onComplete } = await ask(result, { streaming });

        expect(response).toBe('ASK_UNAVAILABLE_MESSAGE');
        expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ response: 'ASK_UNAVAILABLE_MESSAGE' }));
        expect(result.current.sessionStatus).toBe('unavailable');
        expect(result.current.enabled).toBe(false);
    });

    it('stays unavailable after the session is reset', async () => {
        mockFetch({ start: fail(503, { error: 'ASK_UNAVAILABLE' }) });
        const { result } = renderGemini();
        await ask(result, { streaming: true });

        await act(async () => {
            await result.current.resetSession();
        });

        expect(result.current.sessionStatus).toBe('unavailable');
        expect(result.current.enabled).toBe(false);
    });

    it('stays unavailable when a later request starts a new session', async () => {
        mockFetch({ start: fail(503, { error: 'ASK_UNAVAILABLE' }) });
        const { result } = renderGemini();
        await ask(result, { streaming: true });

        // /start now succeeds, so ensureSession starts a session; only the stream answers
        mockFetch({ stream: fail(500, { error: 'Failed to stream message' }) });
        await ask(result, { streaming: true });

        expect(result.current.sessionStatus).toBe('unavailable');
        expect(result.current.enabled).toBe(false);
    });

    it('makes Ask available again when the API key changes', async () => {
        const store = storeWithKey('capped-solution-key');
        mockFetch({ start: fail(503, { error: 'ASK_UNAVAILABLE' }) });
        const { result } = renderGemini(store);
        await ask(result, { streaming: true, apiKey: 'capped-solution-key' });
        expect(result.current.enabled).toBe(false);

        act(() => {
            store.set(apiKeyState, 'other-solution-key');
        });

        expect(result.current.sessionStatus).toBe('active');
        expect(result.current.enabled).toBe(true);
    });

    it('marks Ask unavailable when a request is sent with a new API key before the provider re-renders', async () => {
        const store = storeWithKey('old-solution-key');
        let answerStart;
        mockFetch({ start: new Promise(resolve => { answerStart = resolve; }) });
        const { result } = renderGemini(store);

        // Like a prefilled chat that sends from a child effect in the same render as the key change
        let pending;
        act(() => {
            store.set(apiKeyState, 'capped-solution-key');
            pending = result.current.generateResponse('capped-solution-key', 'Where is the cafe?', { onUpdate: jest.fn() });
        });
        await act(async () => {
            answerStart(fail(503, { error: 'ASK_UNAVAILABLE' }));
            await pending;
        });

        expect(result.current.sessionStatus).toBe('unavailable');
        expect(result.current.enabled).toBe(false);
    });

    it('keeps Ask available when a request for the previous API key answers after the key changes', async () => {
        const store = storeWithKey('capped-solution-key');
        let answerStream;
        mockFetch({ stream: new Promise(resolve => { answerStream = resolve; }) });
        const { result } = renderGemini(store);

        let pending;
        act(() => {
            pending = result.current.generateResponse('capped-solution-key', 'Where is the cafe?', { onUpdate: jest.fn() });
        });
        await act(async () => {
            store.set(apiKeyState, 'other-solution-key');
        });
        await act(async () => {
            answerStream(fail(503, { error: 'ASK_UNAVAILABLE' }));
            await pending;
        });

        expect(await pending).toBe('ASK_UNAVAILABLE_MESSAGE');
        expect(result.current.sessionStatus).toBe('active');
        expect(result.current.enabled).toBe(true);
    });
});

describe('GeminiProvider other errors', () => {
    it.each([
        ['a 503 with another code', fail(503, { error: 'MCP server unavailable' })],
        ['a 503 without a JSON body', fail(503)]
    ])('answers %s with the generic error and keeps Ask available', async (_case, streamResponse) => {
        mockFetch({ stream: streamResponse });
        const { result } = renderGemini();

        const { response } = await ask(result, { streaming: true });

        expect(response).toBe(GENERIC_ERROR);
        expect(result.current.sessionStatus).toBe('active');
        expect(result.current.enabled).toBe(true);
    });

    it('still answers the session token limit with the session limit message', async () => {
        mockFetch({ message: fail(429, { error: 'SESSION_TOKEN_LIMIT_EXCEEDED' }) });
        const { result } = renderGemini();

        const { response, onComplete } = await ask(result, { streaming: false });

        expect(response).toBe('SESSION_LIMIT_MESSAGE');
        expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ response: 'SESSION_LIMIT_MESSAGE' }));
        expect(result.current.sessionStatus).toBe('exhausted');
        expect(result.current.enabled).toBe(true);

        await act(async () => {
            await result.current.resetSession();
        });
        expect(result.current.sessionStatus).toBe('active');
    });
});

function streamResponse(text, failure) {
    const bytes = new TextEncoder().encode(text);
    let offset = 0;
    async function read() {
        if (offset < bytes.length) return { value: Uint8Array.of(bytes[offset++]), done: false };
        if (failure) throw failure;
        return { done: true };
    }
    return { ok: true, body: { getReader: () => ({ read }) } };
}

const action = 'data: {"functionResponse":{"key":"single_location","value":"a"}}\r\n\r\n';
const partial = 'data: {"text":"café"}\r\n\r\n' + action;
const done = 'data: [DONE]\r\n\r\n';

it.each([
    ['a message', 'event: error\r\ndata: {"message":"private"}\r\n\r\n' + done],
    ['text and a message', 'event: error\ndata: {"text":"private","message":"private"}\n\n' + done],
    ['an error after the marker in the same frame', 'data: [DONE]\nevent: error\n\n'],
    ['an unterminated marker', 'data: [DONE]'],
    ['a missing blank line', 'data: [DONE]\r\n'],
    ['an incomplete text frame', 'data: {"text":"private"}\n'],
    ['an interrupted read', '', new Error('private')],
    ['an early end', '']
])('discards pending actions and completes once on failure with %s', async (_case, end, failure = null) => {
    mockFetch({ stream: streamResponse(partial + end, failure) });
    const { result } = renderGemini();
    const { response, onComplete, onUpdate } = await ask(result, { streaming: true });

    expect(response).toBe(GENERIC_ERROR);
    expect(onUpdate.mock.calls).toEqual([[{ text: 'café' }]]);
    expect(onComplete.mock.calls).toEqual([[{ response: GENERIC_ERROR, error: expect.any(Error) }]]);
    expect(result.current.isLoading).toBe(false);
    expect(console.error.mock.calls.flat().join(' ')).not.toContain('private');
});

it('preserves text, warnings and actions across single-byte reads', async () => {
    mockFetch({ stream: streamResponse(partial + 'data: {"warning":\ndata: "SESSION_TOKEN_LIMIT_CRITICAL"}\n\n' + done) });
    const { result } = renderGemini();
    const { response, onComplete, onUpdate } = await ask(result, { streaming: true });

    expect(response).toBe('café');
    expect(onUpdate.mock.calls).toEqual([[{ text: 'café' }]]);
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ searchResultIds: ['a'] }));
    expect(result.current.sessionStatus).toBe('critical');
});

it.each(['stream', 'message'])('starts a new session only on explicit retry after a %s 404', async endpoint => {
    jest.spyOn(crypto, 'randomUUID').mockReturnValueOnce('old').mockReturnValueOnce('new');
    const responses = { [endpoint]: fail(404, { error: 'Session not found' }) };
    mockFetch(responses);
    const { result } = renderGemini();
    const options = { streaming: endpoint === 'stream' };
    const { response, onComplete } = await ask(result, options);
    expect(response).toBe(GENERIC_ERROR);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(2);

    responses[endpoint] = options.streaming ? streamResponse(done) : ok({ response: '' });
    expect((await ask(result, options)).response).toBe('');
    expect(fetch.mock.calls.map(([, request]) => JSON.parse(request.body).sessionId)).toEqual(['old', 'old', 'new', 'new']);
});

it.each(['api-key', 'other-key'])('ignores a late 404 after replacing the session for %s', async apiKey => {
    jest.spyOn(crypto, 'randomUUID').mockReturnValueOnce('old').mockReturnValueOnce('new');
    const store = storeWithKey('api-key');
    let answer;
    mockFetch({ stream: new Promise(resolve => { answer = resolve; }), message: ok({ response: 'ok' }) });
    const { result } = renderGemini(store);
    let pending;
    await act(async () => {
        pending = result.current.generateResponse('api-key', 'first', { onUpdate: jest.fn() });
    });
    await act(async () => {
        if (apiKey === 'api-key') await result.current.resetSession();
        else store.set(apiKeyState, apiKey);
    });
    await ask(result, { apiKey });
    await act(async () => {
        answer(fail(404));
        await pending;
    });
    await ask(result, { apiKey });
    expect(crypto.randomUUID).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetch.mock.calls.at(-1)[1].body).sessionId).toBe('new');
});

it('retains the active session after a temporary failure', async () => {
    mockFetch({ stream: fail(503), message: ok({ response: 'ok' }) });
    const { result } = renderGemini();
    await ask(result, { streaming: true });
    expect((await ask(result, { streaming: false })).response).toBe('ok');
    expect(fetch).toHaveBeenCalledTimes(3);
});
