import mapsIndoorsInstanceState from '../../atoms/mapsIndoorsInstanceState';
import ChatListItemLocation from './ChatListItemLocation/ChatListItemLocation';
import { randomUUID } from 'node:crypto';
import { TextDecoder, TextEncoder } from 'node:util';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import userLocationShareState from '../../atoms/userLocationShareState';
import filteredLocationsState from '../../atoms/filteredLocationsState';
import chatHistoryState from '../../atoms/chatHistoryState';
import isMapReadyState from '../../atoms/isMapReadyState';
import timeoutState from '../../atoms/timoutState';
import { useInactive } from '../../hooks/useInactive';
import apiKeyState from '../../atoms/apiKeyState';
import userPositionState from '../../atoms/userPositionState';
import { initialChatMessageState } from '../../hooks/useInitialChatMessage';
import { GeminiProvider } from '../../providers/GeminiProvider';
import ChatWindow from './ChatWindow';
import { useChatDirections } from '../../hooks/useChat';
import directionsServiceState from '../../atoms/directionsServiceState';
import directionsResponseState from '../../atoms/directionsResponseState';

jest.mock('../../providers/chatConfig', () => ({ API_BASE_URL: 'https://chat.test', DEBUG: false }));
let mockDesktop = true;
afterEach(() => { mockDesktop = true; });
jest.mock('../../hooks/useIsDesktop', () => ({ useIsDesktop: () => mockDesktop }));
jest.mock('react-markdown', () => () => null);
jest.mock('remark-gfm', () => () => {});
jest.mock('../../assets/walk.svg?react', () => () => null, { virtual: true });
jest.mock('../../assets/directions-arrow.svg?react', () => () => null, { virtual: true });
jest.mock('../../assets/chat-mode-icon.svg?react', () => () => null, { virtual: true });
jest.mock('../../assets/close.svg?react', () => () => null, { virtual: true });
jest.mock('../../assets/send.svg?react', () => () => null, { virtual: true });
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: key => key }) }));

const question = 'Where is the exit?';
const coords = { latitude: 51.5, longitude: -0.12 };

beforeAll(() => {
    crypto.randomUUID = randomUUID;
    global.TextDecoder = TextDecoder;
    global.ResizeObserver = jest.fn(() => ({ observe: jest.fn(), disconnect: jest.fn() }));
    HTMLElement.prototype.scrollTo = jest.fn();
});

function mockStream(text) {
    const value = new TextEncoder().encode(text);
    const read = jest.fn().mockResolvedValueOnce({ value, done: false }).mockResolvedValue({ done: true });
    global.fetch = jest.fn(async () => ({ ok: true, body: { getReader: () => ({ cancel: async () => {}, releaseLock: jest.fn(), read }) } }));
}

test.each([
    ['typed', 'accept'], ['typed', 'decline'],
    ['prefilled', 'accept'], ['prefilled', 'decline']
])('%s question waits for location choice: %s', async (source, choice) => {
    sessionStorage.setItem('chatUsageConsentAccepted', 'true');
    const store = createStore();
    store.set(apiKeyState, 'test-key');
    store.set(userPositionState, { coords, floorIndex: 0 });
    store.set(initialChatMessageState, source === 'prefilled' ? question : '');
    mockStream('data: [DONE]\n\n');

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

test.each([true, false])('applies pending directions only on completion (complete = %s)', async complete => {
    sessionStorage.setItem('chatUsageConsentAccepted', 'true');
    const store = createStore();
    store.set(apiKeyState, 'test-key');
    const onSearchResults = jest.fn();
    const directions = { originLocationId: 'a', destinationLocationId: 'b' };
    const chunk = { text: 'partial', functionResponse: { key: 'directions', value: directions } };
    mockStream('data: ' + JSON.stringify(chunk) + '\n\n' + (complete ? 'data: [DONE]\n\n' : ''));
    render(<Provider store={store}><GeminiProvider enabled>
        <ChatWindow isVisible onClose={jest.fn()} onSearchResults={onSearchResults} />
    </GeminiProvider></Provider>);

    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: question } });
    await act(async () => fireEvent.keyDown(input, { key: 'Enter' }));

    const message = store.get(chatHistoryState).at(-1);
    if (complete) {
        expect(message).toMatchObject({ text: 'partial', canShowRoute: true, routeDirections: directions });
        expect(onSearchResults).toHaveBeenCalledWith([]);
        return;
    }
    expect(message).toMatchObject({ error: true, directionsLocationIds: null, locations: [] });
    expect(message.text).not.toContain('partial');
    expect(message.canShowRoute).toBeUndefined();
    expect(onSearchResults).not.toHaveBeenCalled();
});

function send(text) {
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: text } });
    fireEvent.keyDown(input, { key: 'Enter' });
}

const expired = {
    ok: false, status: 404, headers: { get: () => 'application/json' },
    json: async () => ({ error: 'Session not found' })
};

test.each([
    [true, false, 'success'], [false, false, 'success'], [true, true, 'success'], [false, true, 'success'],
    [true, false, 'failure'], [false, false, 'failure'], [true, false, 'cancel'], [false, false, 'cancel']
])('marks the new conversation and retains local turns (desktop = %s, shared = %s, result = %s)', async (desktop, kiosk, outcome) => {
    mockDesktop = desktop;
    sessionStorage.setItem('chatUsageConsentAccepted', 'true');
    const store = createStore();
    store.set(apiKeyState, 'test-key');
    const completed = [
        { id: 'previous', type: 'user', text: 'previous question' },
        { id: 'answer', type: 'server', text: 'previous answer' }
    ];
    store.set(chatHistoryState, completed);
    mockStream('data: {"text":"answer"}\n\ndata: [DONE]\n\n');
    let finish;
    fetch.mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce(expired);
    if (outcome === 'cancel') fetch.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    else fetch.mockResolvedValueOnce(outcome === 'success' ? { ok: true } : { ok: false, json: async () => ({}) });
    const view = open => <Provider store={store}><GeminiProvider enabled kiosk={kiosk}>
        {open && <ChatWindow isVisible onClose={jest.fn()} />}
    </GeminiProvider></Provider>;
    const { rerender } = render(view(true));
    if (kiosk) fireEvent.click(screen.getByRole('button', { name: 'Usage consent accept' }));
    await act(async () => send(question));
    expect(fetch).toHaveBeenCalledTimes(outcome === 'success' ? 4 : 3);
    const boundary = screen.getByText('Session expired');
    expect(boundary).toHaveAttribute('role', 'status');
    expect(boundary.nextElementSibling).toHaveTextContent(question);
    rerender(view(false));
    rerender(view(true));
    if (finish) await act(async () => finish({ ok: true }));
    const history = store.get(chatHistoryState);
    expect(history.slice(0, 2)).toEqual(completed);
    expect(history[2]).toMatchObject({ text: question, startsSession: true });
    if (outcome === 'failure') expect(history[3]).toMatchObject({ error: true, text: 'Session restart failed' });
    if (outcome === 'cancel') expect(history).toHaveLength(3);
    if (outcome === 'success') expect(history[3].text).toBe('answer');
    await act(async () => send('another question'));
    rerender(view(false));
    rerender(view(true));
    expect(store.get(chatHistoryState).slice(0, history.length)).toEqual(history);
    expect(screen.getByText('Session expired').nextElementSibling).toHaveTextContent(question);
    const messages = fetch.mock.calls.filter(([url]) => url.endsWith('/stream')).map(([, request]) => JSON.parse(request.body).message);
    expect(messages).toEqual(outcome === 'success' ? [question, question, 'another question'] : [question, 'another question']);
});

function renderKiosk() {
    const store = createStore();
    const resetRef = { current: null };
    store.set(apiKeyState, 'test-key');
    const view = open => <Provider store={store}><GeminiProvider enabled kiosk resetRef={resetRef}>
        {open && <ChatWindow isVisible onClose={jest.fn()} />}
    </GeminiProvider></Provider>;
    const { rerender } = render(view(true));
    return { store, reset: () => resetRef.current(), show: open => rerender(view(open)) };
}

test.each([true, false])('resets sharing, consent and pending text with the panel open = %s', async open => {
    sessionStorage.setItem('chatUsageConsentAccepted', 'true');
    mockStream('data: [DONE]\n\n');
    const { store, reset, show } = renderKiosk();
    expect(sessionStorage.getItem('chatUsageConsentAccepted')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Usage consent accept' }));
    act(() => store.set(userPositionState, { coords }));
    send('previous');
    expect(screen.getByRole('button', { name: 'Location consent accept' })).toBeVisible();
    if (!open) show(false);
    act(() => {
        store.set(chatHistoryState, [{ id: 'previous', type: 'user', text: 'previous' }]);
        store.set(initialChatMessageState, 'previous');
        store.set(filteredLocationsState, [{ id: 'previous' }]);
        store.set(userLocationShareState, 'granted');
        reset();
    });
    if (!open) show(true);
    expect(store.get(initialChatMessageState)).toBe('');
    expect(store.get(chatHistoryState)).toEqual([]);
    expect(store.get(filteredLocationsState)).toEqual([]);
    expect(store.get(userLocationShareState)).toBeNull();
    expect(store.get(userPositionState)).toBeNull();
    expect(screen.getByRole('textbox')).toHaveValue('');
    fireEvent.click(screen.getByRole('button', { name: 'Usage consent accept' }));
    expect(fetch).not.toHaveBeenCalled();
    await act(async () => send('next'));
    expect(JSON.parse(fetch.mock.calls[1][1].body).message).toBe('next');
    expect(JSON.parse(fetch.mock.calls[1][1].body).extra).toEqual({});
});

test('closing the panel while checking expiry cancels the retry', async () => {
    let finish;
    const body = new Promise(resolve => { finish = resolve; });
    mockStream('data: [DONE]\n\n');
    fetch.mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ...expired, json: () => body });
    const { show } = renderKiosk();
    fireEvent.click(screen.getByRole('button', { name: 'Usage consent accept' }));
    await act(async () => send(question));
    show(false);
    expect(fetch.mock.calls[1][1].signal.aborted).toBe(true);
    await act(async () => finish({ error: 'Session not found' }));
    show(true);
    expect(fetch).toHaveBeenCalledTimes(2);
});

test('discarding a visit invalidates pending location results', async () => {
    let finish;
    const location = new Promise(resolve => { finish = resolve; });
    window.mapsindoors = { services: { LocationsService: { getLocation: jest.fn(() => location) } } };
    const onSearchResults = jest.fn();
    const store = createStore();
    store.set(apiKeyState, 'test-key');
    const resetRef = { current: null };
    mockStream('data: {"functionResponse":{"key":"single_location","value":"a"}}\n\ndata: [DONE]\n\n');
    render(<Provider store={store}><GeminiProvider enabled kiosk resetRef={resetRef}>
        <ChatWindow isVisible onClose={jest.fn()} onSearchResults={onSearchResults} />
    </GeminiProvider></Provider>);
    fireEvent.click(screen.getByRole('button', { name: 'Usage consent accept' }));
    await act(async () => send(question));
    expect(window.mapsindoors.services.LocationsService.getLocation).toHaveBeenCalledTimes(1);
    act(() => resetRef.current());
    await act(async () => finish({ id: 'a' }));
    expect(store.get(chatHistoryState)).toEqual([]);
    expect(onSearchResults).not.toHaveBeenCalled();
    delete window.mapsindoors;
});

test('inactivity clears a draft and detaches the visit before a late rejection', async () => {
    jest.useFakeTimers();
    try {
        let finish;
        mockStream('data: [DONE]\n\n');
        fetch.mockResolvedValueOnce({ ok: true }).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
        const { store, reset } = renderKiosk();
        store.set(isMapReadyState, true);
        store.set(timeoutState, 5);
        renderHook(() => useInactive(reset), { wrapper: ({ children }) => <Provider store={store}>{children}</Provider> });
        fireEvent.click(screen.getByRole('button', { name: 'Usage consent accept' }));
        await act(async () => send('first'));
        const firstId = JSON.parse(fetch.mock.calls[1][1].body).sessionId;
        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'draft' } });
        act(() => jest.advanceTimersByTime(5000));
        expect(fetch.mock.calls[1][1].signal.aborted).toBe(true);
        expect(screen.getByRole('textbox')).toHaveValue('');
        expect(store.get(chatHistoryState)).toEqual([]);
        fireEvent.click(screen.getByRole('button', { name: 'Usage consent accept' }));
        await act(async () => send('next'));
        await act(async () => finish(expired));
        const turns = fetch.mock.calls.filter(([url]) => url.endsWith('/stream')).map(([, request]) => JSON.parse(request.body));
        expect(turns.map(turn => turn.message)).toEqual(['first', 'next']);
        expect(turns[1].sessionId).not.toBe(firstId);
        expect(store.get(chatHistoryState).map(message => message.text)).toEqual(['next', '']);
    } finally {
        jest.useRealTimers();
    }
});

test('consent stays in memory when storage is blocked', () => {
    const remove = jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('blocked'); });
    try {
        const { reset, show } = renderKiosk();
        fireEvent.click(screen.getByRole('button', { name: 'Usage consent accept' }));
        show(false);
        show(true);
        expect(screen.getByRole('textbox')).toBeEnabled();
        act(reset);
        expect(screen.getByRole('textbox')).toBeDisabled();
    } finally {
        remove.mockRestore();
    }
});

test.each([
    [true, 'close'], [false, 'close'], [true, 'back'], [false, 'back'],
    [true, 'pagehide'], [false, 'pagehide']
])('personal view (desktop = %s) drops only the unfinished answer on %s', async (desktop, event) => {
    mockDesktop = desktop;
    sessionStorage.setItem('chatUsageConsentAccepted', 'true');
    const store = createStore();
    store.set(apiKeyState, 'test-key');
    store.set(userLocationShareState, 'granted');
    const previous = { id: 'previous', type: 'server', text: 'completed' };
    store.set(chatHistoryState, [previous]);
    const onSearchResults = jest.fn();
    const view = open => <Provider store={store}><GeminiProvider enabled>
        {open && <ChatWindow isVisible onClose={() => rerender(view(false))} onSearchResults={onSearchResults} />}
    </GeminiProvider></Provider>;
    const { rerender, container } = render(view(true));
    let finish;
    const delayed = new Promise(resolve => { finish = resolve; });
    const data = text => ({ done: false, value: new TextEncoder().encode(text) });
    const read = jest.fn().mockResolvedValueOnce(data('data: {"text":"partial"}\n\n')).mockReturnValueOnce(delayed);
    mockStream('data: {"text":"next answer"}\n\ndata: [DONE]\n\n');
    fetch.mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: true, body: { getReader: () => ({ cancel: async () => {}, releaseLock: jest.fn(), read }) } });
    await act(async () => send('first'));
    expect(store.get(chatHistoryState).at(-1).text).toBe('partial');

    if (event === 'close') fireEvent.click(container.querySelector('.chat-input__close-button'));
    else {
        act(() => window.dispatchEvent(new Event(event === 'back' ? 'popstate' : 'pagehide')));
        if (event === 'back') rerender(view(false));
        else act(() => window.dispatchEvent(new Event('pageshow')));
    }
    expect(store.get(chatHistoryState)).toEqual([previous, expect.objectContaining({ text: 'first' })]);
    rerender(view(true));
    expect(store.get(userLocationShareState)).toBe('granted');
    expect(screen.getByRole('textbox')).toBeEnabled();
    await act(async () => send('second'));
    await act(async () => finish(data('data: {"text":"late","functionResponse":{"key":"single_location","value":"a"}}\n\ndata: [DONE]\n\n')));
    expect(store.get(chatHistoryState).map(message => message.text)).toEqual(['completed', 'first', 'second', 'next answer']);
    expect(onSearchResults.mock.calls).toEqual([[[]]]);
    const requests = fetch.mock.calls.map(([, request]) => JSON.parse(request.body));
    expect(requests.map(body => body.message)).toEqual([undefined, 'first', 'second']);
    expect(requests[2].sessionId).toBe(requests[1].sessionId);
    rerender(view(false));
    rerender(view(true));
    expect(store.get(chatHistoryState).at(-1).text).toBe('next answer');
});

test.each([true, false])('a new send disables previous routes and invalidates a delayed route on expiry (desktop = %s)', async desktop => {
    mockDesktop = desktop;
    sessionStorage.setItem('chatUsageConsentAccepted', 'true');
    const store = createStore();
    store.set(apiKeyState, 'test-key');
    const routeDirections = { originLocationId: '20,10,0', destinationLocationId: 'a' };
    store.set(chatHistoryState, [{
        id: 'old', type: 'server', text: 'old', canShowRoute: true, routeDirections,
        locations: [{ id: 'a', properties: { name: 'Previous place' } }],
        distanceResults: [{ destinationId: 'a', origin: '20,10,0', duration: 60 }]
    }]);
    let finish;
    const getRoute = jest.fn(() => new Promise(resolve => { finish = resolve; }));
    store.set(directionsServiceState, { getRoute });
    window.mapsindoors = { services: { LocationsService: { getLocation: async () => ({
        geometry: { type: 'Point', coordinates: [10, 20] }, properties: { floor: 0 }
    }) } } };
    const push = jest.fn();
    const { result } = renderHook(() => useChatDirections(push, { DIRECTIONS: 'directions' }), {
        wrapper: ({ children }) => <Provider store={store}>{children}</Provider>
    });
    let rejectTurn;
    mockStream('data: {"text":"new"}\n\ndata: [DONE]\n\n');
    fetch.mockResolvedValueOnce({ ok: true }).mockReturnValueOnce(new Promise(resolve => { rejectTurn = resolve; }));
    render(<Provider store={store}><GeminiProvider enabled>
        <ChatWindow isVisible onClose={jest.fn()} onShowRoute={result.current} />
    </GeminiProvider></Provider>);
    await act(async () => fireEvent.click(screen.getByText('Show Route')));
    expect(getRoute).toHaveBeenCalledTimes(1);
    await act(async () => send(question));
    expect(screen.getByText('Show Route')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Get directions' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Previous place/ })).toBeDisabled();
    fireEvent.click(screen.getByText('Show Route'));
    expect(getRoute).toHaveBeenCalledTimes(1);
    await act(async () => rejectTurn(expired));
    expect(store.get(chatHistoryState).map(message => message.text)).toEqual(['old', question, 'new']);
    expect(screen.getByText('Show Route')).toBeDisabled();
    await act(async () => finish({ legs: [] }));
    expect(push).not.toHaveBeenCalled();
    expect(store.get(directionsResponseState)).toBeNull();
    delete window.mapsindoors;
});

test.each([true, false])('moving between modes requires new consent even when the store is reused (initial shared = %s)', async kiosk => {
    sessionStorage.setItem('chatUsageConsentAccepted', 'true');
    const store = createStore();
    store.set(apiKeyState, 'test-key');
    mockStream('data: [DONE]\n\n');
    const view = shared => <Provider store={store}><GeminiProvider enabled kiosk={shared}>
        <ChatWindow isVisible onClose={jest.fn()} />
    </GeminiProvider></Provider>;
    const { rerender } = render(view(kiosk));
    if (kiosk) fireEvent.click(screen.getByRole('button', { name: 'Usage consent accept' }));
    act(() => {
        store.set(userLocationShareState, 'granted');
        store.set(userPositionState, { coords });
        store.set(chatHistoryState, [{ id: 'previous', type: 'user', text: 'previous question' }]);
    });
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'draft' } });
    rerender(view(!kiosk));
    expect(screen.getByRole('textbox')).toBeDisabled();
    expect(screen.getByRole('textbox')).toHaveValue('');
    expect(store.get(chatHistoryState)).toEqual([]);
    expect(store.get(userLocationShareState)).toBeNull();
    expect(store.get(userPositionState)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Usage consent accept' }));
    await act(async () => send('new question'));
    expect(JSON.parse(fetch.mock.calls[1][1].body).extra).toEqual({});
});

test.each(['disable', 'unmount'])('clears an active highlight on %s without waiting for pointer movement', action => {
    const store = createStore();
    const map = { hoverLocation: jest.fn(), unhoverLocation: jest.fn() };
    store.set(mapsIndoorsInstanceState, map);
    const location = { id: 'a', properties: { name: 'Place' } };
    const view = disabled => <Provider store={store}><ChatListItemLocation location={location} disabled={disabled} /></Provider>;
    const { rerender, unmount } = render(view(false));
    fireEvent.mouseEnter(screen.getByRole('button').parentElement);
    expect(map.hoverLocation).toHaveBeenCalledWith(location);
    if (action === 'disable') {
        rerender(view(true));
        expect(map.unhoverLocation).toHaveBeenCalledTimes(1);
    }
    unmount();
    expect(map.unhoverLocation).toHaveBeenCalledTimes(1);
    expect(map.unhoverLocation).toHaveBeenCalledWith(location);
});
