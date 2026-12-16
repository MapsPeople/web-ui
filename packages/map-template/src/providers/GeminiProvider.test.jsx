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

        expect(await pending).toBe('');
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
    return { ok: true, body: { getReader: () => ({ cancel: async () => {}, releaseLock: jest.fn(), read }) } };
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

const missing = { ...fail(404, { error: 'Session not found' }), headers: { get: () => 'application/json; charset=utf-8' } };

it.each(['stream', 'message'])('retries the same %s turn once after confirmed expiry', async endpoint => {
    jest.spyOn(crypto, 'randomUUID').mockReturnValueOnce('old').mockReturnValueOnce('new');
    const streaming = endpoint === 'stream';
    const success = streaming ? streamResponse(partial + done) : ok({ response: 'café' });
    global.fetch = jest.fn().mockResolvedValueOnce(ok()).mockResolvedValueOnce(missing)
        .mockResolvedValueOnce(ok()).mockResolvedValueOnce(success).mockResolvedValue(ok());
    const { result } = renderGemini();
    const onExpired = jest.fn();
    const onComplete = jest.fn();
    const onUpdate = jest.fn();
    const extra = { venue: { name: 'main' } };
    await act(async () => {
        expect(await result.current.generateResponse('api-key', 'question', {
            onExpired, onComplete, onUpdate: streaming ? onUpdate : undefined, extra
        })).toBe('café');
    });
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledTimes(1);
    if (streaming) {
        expect(onUpdate).toHaveBeenCalledTimes(1);
        expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ searchResultIds: ['a'] }));
    }
    expect(fetch.mock.calls.map(([url]) => url.split('/').pop())).toEqual(['start', endpoint, 'start', endpoint]);
    expect(fetch.mock.calls.map(([, request]) => JSON.parse(request.body))).toEqual([
        { apiKey: 'api-key', sessionId: 'old' }, { message: 'question', extra, sessionId: 'old' },
        { apiKey: 'api-key', sessionId: 'new' }, { message: 'question', extra, sessionId: 'new' }
    ]);
});

it.each([
    fail(404), fail(404, { error: 'Not found' }), { ...missing, redirected: true },
    { ...missing, headers: { get: () => 'text/plain' } },
    { ...missing, json: async () => ({ error: 'Session not found', detail: 'other' }) },
    { ...missing, status: 500 }
])('does not replay an ambiguous rejection %#', async message => {
    mockFetch({ message });
    const { result } = renderGemini();
    const { response, onComplete } = await ask(result, {});
    expect(response).toBe(GENERIC_ERROR);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(2);
});

it.each([
    [missing, 4, 'SESSION_RESTART_FAILED', 'active'],
    [fail(500), 3, 'SESSION_RESTART_FAILED', 'active'],
    [fail(503, { error: 'ASK_UNAVAILABLE' }), 3, 'ASK_UNAVAILABLE_MESSAGE', 'unavailable'],
    [fail(429, { error: 'SESSION_TOKEN_LIMIT_EXCEEDED' }), 3, 'SESSION_LIMIT_MESSAGE', 'exhausted']
])('stops after recovery fails %#', async (failure, count, expected, status) => {
    global.fetch = jest.fn().mockResolvedValueOnce(ok()).mockResolvedValueOnce(missing);
    if (count === 4) fetch.mockResolvedValueOnce(ok());
    fetch.mockResolvedValue(failure);
    const { result } = renderGemini();
    const { response, onComplete } = await ask(result, {});
    expect(response).toBe(expected);
    expect(result.current.sessionStatus).toBe(status);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(count);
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
        answer(missing);
        await pending;
    });
    await ask(result, { apiKey });
    expect(crypto.randomUUID).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetch.mock.calls.at(-1)[1].body).sessionId).toBe('new');
});

it('keeps the replacement session when the old DELETE finishes late', async () => {
    jest.spyOn(crypto, 'randomUUID').mockReturnValueOnce('old').mockReturnValueOnce('new');
    let finishDelete;
    const pending = new Promise(resolve => { finishDelete = resolve; });
    mockFetch({ end: pending, message: ok({ response: 'ok' }) });
    const { result } = renderGemini();
    await ask(result, {});
    act(() => { result.current.resetSession(); });
    expect(fetch.mock.calls.at(-1)[0]).toMatch(/end\/old$/);
    await ask(result, {});
    await act(async () => { finishDelete(ok()); await pending; });
    await ask(result, {});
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

it.each(['reset', 'key change', 'unmount', 'navigation'])('cancels a delayed restart on %s', async reason => {
    jest.spyOn(crypto, 'randomUUID').mockReturnValueOnce('expired').mockReturnValueOnce('replacement');
    const store = storeWithKey('api-key');
    let finish;
    global.fetch = jest.fn().mockResolvedValueOnce(ok()).mockResolvedValueOnce(missing)
        .mockReturnValueOnce(new Promise(resolve => { finish = resolve; })).mockResolvedValue(ok());
    const { result, unmount } = renderGemini(store);
    const onComplete = jest.fn();
    let pending;
    await act(async () => {
        pending = result.current.generateResponse('api-key', 'first', { onComplete });
    });
    expect(fetch).toHaveBeenCalledTimes(3);
    act(() => {
        if (reason === 'reset') result.current.resetSession();
        if (reason === 'key change') store.set(apiKeyState, 'other');
        if (reason === 'unmount') unmount();
        if (reason === 'navigation') result.current.cancelRequest();
    });
    expect(fetch.mock.calls[2][1].signal.aborted).toBe(true);
    await act(async () => {
        finish(ok());
        await pending;
    });
    expect(onComplete).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledTimes(4);
    expect(fetch.mock.calls.at(-1)).toEqual([expect.stringMatching(/end\/replacement$/), { method: 'DELETE' }]);
});

it.each(['stream', 'message'])('ignores late %s data and keeps the next request loading during cleanup', async endpoint => {
    let finishOld;
    let finishNew;
    const late = new Promise(resolve => { finishOld = resolve; });
    const next = new Promise(resolve => { finishNew = resolve; });
    const old = endpoint === 'stream' ? { ok: true, body: { getReader: () => ({ cancel: async () => {}, releaseLock: jest.fn(), read: () => late }) } } : { ok: true, json: () => late };
    global.fetch = jest.fn().mockResolvedValueOnce(ok()).mockResolvedValueOnce(old)
        .mockReturnValueOnce(new Promise(() => {})).mockResolvedValueOnce(ok()).mockReturnValueOnce(next).mockResolvedValue(ok());
    const { result } = renderGemini();
    const onComplete = jest.fn();
    const onUpdate = jest.fn();
    let first;
    let second;
    await act(async () => {
        first = result.current.generateResponse('api-key', 'first', { onComplete, onUpdate: endpoint === 'stream' ? onUpdate : undefined });
    });
    await act(async () => {
        result.current.resetSession();
        second = result.current.generateResponse('api-key', 'second');
        await result.current.generateResponse('api-key', 'second');
    });
    expect(fetch).toHaveBeenCalledTimes(5);
    expect(fetch.mock.calls[1][1].signal.aborted).toBe(true);
    await act(async () => {
        finishOld(endpoint === 'stream' ? { value: new TextEncoder().encode(partial + done), done: false } :
            { response: 'old', warning: 'SESSION_TOKEN_LIMIT_CRITICAL' });
        await first;
    });
    expect(result.current.isLoading).toBe(true);
    expect(result.current.sessionStatus).toBe('active');
    expect(onComplete).not.toHaveBeenCalled();
    expect(onUpdate).not.toHaveBeenCalled();
    await act(async () => {
        finishNew(ok({ response: 'next' }));
        expect(await second).toBe('next');
    });
    expect(result.current.isLoading).toBe(false);
});

it('does not replay a transport failure', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce(ok()).mockRejectedValueOnce(new Error('offline')).mockResolvedValue(ok());
    const { result } = renderGemini();
    const { response, onComplete } = await ask(result, {});
    expect(response).toBe(GENERIC_ERROR);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(2);
});
