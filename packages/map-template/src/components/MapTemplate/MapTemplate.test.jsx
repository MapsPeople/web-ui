import { randomUUID } from 'node:crypto';
import { TextDecoder, TextEncoder } from 'node:util';
import Search from '../Search/Search';
import mapsIndoorsInstanceState from '../../atoms/mapsIndoorsInstanceState';
import searchResultsState from '../../atoms/searchResultsState';
import ChatWindow from '../ChatWindow/ChatWindow';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import chatHistoryState from '../../atoms/chatHistoryState';
import userPositionState from '../../atoms/userPositionState';
import userLocationShareState from '../../atoms/userLocationShareState';
import currentLocationState from '../../atoms/currentLocationState';
import directionsResponseState from '../../atoms/directionsResponseState';
import filteredLocationsState from '../../atoms/filteredLocationsState';
import isMapReadyState from '../../atoms/isMapReadyState';
import languageState from '../../atoms/languageState';
import MapTemplate from './MapTemplate';
import MapsIndoorsMap from '../MapsIndoorsMap/MapsIndoorsMap';
import { initialChatMessageState } from '../../hooks/useInitialChatMessage';

jest.mock('@mapsindoors/components/dist/components/index.js', () => ({ defineCustomElements: jest.fn() }));
jest.mock('../../providers/chatConfig', () => ({ API_BASE_URL: 'https://chat.test' }));
jest.mock('../../i18n/initialize', () => jest.fn());
jest.mock('../SplashScreen/SplashScreenContainer', () => () => null);
jest.mock('../WebComponentWrappers/Notification/Notification', () => () => null);
jest.mock('../VenueSelector/VenueSelector', () => () => null);
jest.mock('../LegendDialog/LegendDialog', () => () => null);
jest.mock('../QRCodeDialog/QRCodeDialog', () => () => null);
jest.mock('../ChatButton/ChatButton', () => () => null);
jest.mock('../RoleSelector/RoleSelector', () => () => null);
let mockDesktop;
let mockPanel;
const mockWrapper = jest.fn(() => null);
jest.mock('../../hooks/useIsDesktop', () => ({ useIsDesktop: () => mockDesktop }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: key => key }) }));
jest.mock('../ChatWindow/ChatMessages/ChatMessages', () => () => null);
jest.mock('../../assets/chat-mode-icon.svg?react', () => () => null, { virtual: true });
jest.mock('../../assets/close.svg?react', () => () => null, { virtual: true });
jest.mock('../../assets/send.svg?react', () => () => null, { virtual: true });
jest.mock('../../assets/legend.svg?react', () => () => null, { virtual: true });
jest.mock('../../assets/ask-with-ai-icon.svg?react', () => () => null, { virtual: true });
jest.mock('../../assets/directions-arrow.svg?react', () => () => null, { virtual: true });
jest.mock('../Search/Categories/Categories', () => () => null);
jest.mock('../WebComponentWrappers/Search/Search', () => require('react').forwardRef(() => null));
let mockSearch;
function mockPanelView(props) {
    mockPanel = props;
    if (mockSearch) return <Search categories={[]} isOpen />;
    return props.currentAppView === props.appViews.CHAT ? <ChatWindow isVisible onClose={jest.fn()} /> : null;
}
jest.mock('../Sidebar/Sidebar', () => mockPanelView);
jest.mock('../BottomSheet/BottomSheet', () => mockPanelView);
let mockStore;
let mockSession;
jest.mock('../MapWrapper/MapWrapper', () => {
    const { useStore } = require('jotai');
    const { useGemini } = require('../../providers/GeminiProvider');
    return function Wrapper(props) {
        mockStore = useStore();
        mockSession = useGemini();
        return mockWrapper(props);
    };
});

const previous = { id: 'previous', properties: { venueId: 'home' } };
const results = [{ ...previous, distance: 23 }];

async function setup(desktop, kiosk, timeout = kiosk ? 5 : undefined) {
    mockDesktop = desktop;
    const store = createStore();
    await act(async () => {
        render(<Provider store={store}>
            <MapTemplate apiKey="key" gmApiKey="map" timeout={timeout} kioskOriginLocationId={kiosk ? 'origin' : undefined} />
        </Provider>);
    });
    act(() => {
        mockWrapper.mock.calls.at(-1)[0].onMapPositionInvestigating();
        store.set(isMapReadyState, true);
        store.set(userPositionState, { coords: { latitude: 10, longitude: 20 } });
        store.set(chatHistoryState, [{ text: 'completed', distanceResults: results }]);
        store.set(userLocationShareState, 'granted');
        store.set(filteredLocationsState, results);
        store.set(currentLocationState, previous);
    });
    return store;
}

beforeEach(() => {
    jest.useFakeTimers();
    global.TextDecoder = TextDecoder;
    crypto.randomUUID = randomUUID;
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ response: 'answer' }) }));
    window.mapsindoors = {
        MapsIndoors: { setLanguage: jest.fn(), setMapsIndoorsApiKey: jest.fn(), setUserRoles: jest.fn() },
        services: {
            AppConfigService: { getConfig: async () => ({ appSettings: { enableChat: 'true' } }) },
            VenuesService: { getVenueList: async () => [] },
            SolutionsService: { getSolution: async () => ({}), getUserRoles: async () => [] },
            LocationsService: { getLocation: jest.fn(async id => ({ id, properties: { venueId: 'home', fields: {} } })) }
        }
    };
});
afterEach(() => {
    jest.useRealTimers();
    delete window.mapsindoors;
    mockSearch = false;
    mockWrapper.mockClear();
});

test.each([true, false])('timeout and input in one batch discard saved directions filters (desktop = %s)', async desktop => {
    const store = await setup(desktop, true);
    const views = mockPanel.appViews;
    act(() => {
        store.set(directionsResponseState, { destinationLocation: previous });
        mockPanel.pushAppView(views.DIRECTIONS);
    });
    expect(store.get(filteredLocationsState)).toEqual([]);
    const old = history.state;
    await act(async () => {
        jest.advanceTimersByTime(5000);
        window.dispatchEvent(new MouseEvent('mousedown'));
        window.dispatchEvent(new PopStateEvent('popstate', { state: old }));
    });
    expect(mockPanel.currentAppView).toBe(views.SEARCH);
    expect(store.get(directionsResponseState)).toBeNull();
    expect(store.get(currentLocationState)).toBeNull();
    expect(store.get(filteredLocationsState)).toEqual([]);
    act(() => mockPanel.pushAppView(views.CHAT));
    expect(store.get(chatHistoryState)).toEqual([]);
    expect(store.get(filteredLocationsState)).toEqual([]);
    expect(store.get(userLocationShareState)).toBeNull();
    expect(store.get(userPositionState)).toBeNull();
});

test.each([true, false])('page hide invalidates old history and delayed translations (desktop = %s)', async desktop => {
    const store = await setup(desktop, true);
    const views = mockPanel.appViews;
    act(() => mockPanel.pushAppView(views.LOCATION_DETAILS, previous));
    const old = history.state;
    let finish;
    window.mapsindoors.services.LocationsService.getLocation.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    act(() => store.set(languageState, 'da'));
    expect(window.mapsindoors.services.LocationsService.getLocation).toHaveBeenLastCalledWith('previous');
    act(() => {
        window.dispatchEvent(new Event('pagehide'));
        window.dispatchEvent(new Event('pageshow'));
        window.dispatchEvent(new PopStateEvent('popstate', { state: old }));
    });
    await act(async () => finish(previous));
    expect(mockPanel.currentAppView).toBe(views.SEARCH);
    expect(store.get(currentLocationState)).toBeNull();
    expect(store.get(chatHistoryState)).toEqual([]);
    expect(store.get(userLocationShareState)).toBeNull();
    expect(store.get(filteredLocationsState)).toEqual([]);
});

test.each([true, false])('personal navigation without a timeout retains state (desktop = %s)', async desktop => {
    const store = await setup(desktop, false);
    const views = mockPanel.appViews;
    act(() => mockPanel.pushAppView(views.LOCATION_DETAILS, previous));
    const old = history.state;
    act(() => mockPanel.pushAppView(views.CHAT));
    await act(async () => jest.advanceTimersByTime(5000));
    expect(mockPanel.currentAppView).toBe(views.CHAT);
    act(() => {
        window.dispatchEvent(new Event('pagehide'));
        window.dispatchEvent(new Event('pageshow'));
        window.dispatchEvent(new PopStateEvent('popstate', { state: old }));
    });
    expect(mockPanel.currentAppView).toBe(views.LOCATION_DETAILS);
    expect(store.get(currentLocationState)).toEqual(previous);
    expect(store.get(userPositionState)).toBeTruthy();
    expect(store.get(userLocationShareState)).toBe('granted');
    expect(store.get(chatHistoryState)[0].text).toBe('completed');
    expect(store.get(filteredLocationsState)).toEqual(results);
});

test.each([true, false])('an explicit personal timeout resets only map and UI after five seconds (desktop = %s)', async desktop => {
    const store = await setup(desktop, false, 5);
    const views = mockPanel.appViews;
    act(() => mockPanel.pushAppView(views.SEARCH));
    act(() => mockPanel.pushAppView(views.LOCATION_DETAILS, previous));
    const details = window.history.state;
    const history = store.get(chatHistoryState);
    sessionStorage.setItem('chatUsageConsentAccepted', 'true');
    await act(async () => mockSession.generateResponse('key', 'first'));
    act(() => mockPanel.pushAppView(views.CHAT));
    await act(async () => jest.advanceTimersByTime(4999));
    expect(mockPanel.currentAppView).toBe(views.CHAT);
    expect(store.get(currentLocationState)).toBe(previous);
    expect(mockWrapper.mock.calls.at(-1)[0].resetCount).toBe(0);
    await act(async () => jest.advanceTimersByTime(1));
    expect(mockPanel.currentAppView).toBe(views.SEARCH);
    expect(mockWrapper.mock.calls.at(-1)[0].resetCount).toBe(1);
    expect(store.get(currentLocationState)).toBeNull();
    expect(store.get(filteredLocationsState)).toEqual([]);
    expect(store.get(userLocationShareState)).toBe('granted');
    expect(store.get(chatHistoryState)).toBe(history);
    expect(sessionStorage.getItem('chatUsageConsentAccepted')).toBe('true');
    act(() => window.dispatchEvent(new PopStateEvent('popstate', { state: details })));
    expect(mockPanel.currentAppView).toBe(views.LOCATION_DETAILS);
    expect(store.get(currentLocationState)).toEqual(previous);
    await act(async () => mockSession.generateResponse('key', 'next'));
    const requests = fetch.mock.calls.map(([, request]) => JSON.parse(request.body));
    expect(requests.map(body => body.message)).toEqual([undefined, 'first', 'next']);
    expect(requests[2].sessionId).toBe(requests[1].sessionId);
});

test.each([true, false])('changing mode replaces the store and aborts old work, resizing keeps it (initial shared = %s)', async kiosk => {
    mockDesktop = true;
    const view = shared => <MapsIndoorsMap apiKey="key" gmApiKey="map" kioskOriginLocationId={shared ? 'origin' : undefined} />;
    let rerender;
    await act(async () => { ({ rerender } = render(view(kiosk))); });
    const first = mockStore;
    act(() => {
        first.set(chatHistoryState, [{ text: 'previous' }]);
        first.set(initialChatMessageState, 'pending');
        first.set(userPositionState, { coords: { latitude: 10, longitude: 20 } });
        first.set(userLocationShareState, 'granted');
        first.set(currentLocationState, previous);
        if (kiosk) mockSession.setKioskConsent(true);
        else sessionStorage.setItem('chatUsageConsentAccepted', 'true');
    });
    let finish;
    fetch.mockResolvedValueOnce({ ok: true }).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const onComplete = jest.fn();
    let pending;
    await act(async () => { pending = mockSession.generateResponse('key', 'first', { onComplete }); });
    mockDesktop = false;
    await act(async () => rerender(view(kiosk)));
    expect(mockStore).toBe(first);
    expect(mockStore.get(chatHistoryState)[0].text).toBe('previous');
    expect(fetch.mock.calls[1][1].signal.aborted).toBe(false);

    await act(async () => rerender(view(!kiosk)));
    expect(mockStore).not.toBe(first);
    expect(fetch.mock.calls[1][1].signal.aborted).toBe(true);
    await act(async () => {
        finish({ ok: false, status: 404, headers: { get: () => 'application/json' }, json: async () => ({ error: 'Session not found' }) });
        await pending;
    });
    expect(onComplete).not.toHaveBeenCalled();
    expect(mockStore.get(chatHistoryState)).toEqual([]);
    expect(mockStore.get(initialChatMessageState)).toBe('');
    expect(mockStore.get(userPositionState)).toBeNull();
    expect(mockStore.get(userLocationShareState)).toBeNull();
    expect(mockStore.get(currentLocationState)).toBeNull();
    expect(mockSession.kioskConsent).toBe(false);
    expect(sessionStorage.getItem('chatUsageConsentAccepted')).toBeNull();
    await act(async () => mockSession.generateResponse('key', 'next'));
    const turns = fetch.mock.calls.filter(([url]) => url.endsWith('/message')).map(([, request]) => JSON.parse(request.body));
    expect(turns.map(turn => turn.message)).toEqual(['first', 'next']);
    expect(turns[1].sessionId).not.toBe(turns[0].sessionId);
    expect(turns[1].extra).toEqual({});
});

test('Back cannot restore a location after switching to shared mode and back', async () => {
    jest.useRealTimers();
    mockDesktop = true;
    const view = shared => <MapsIndoorsMap apiKey="key" gmApiKey="map" kioskOriginLocationId={shared ? 'origin' : undefined} />;
    let rerender;
    await act(async () => { ({ rerender } = render(view(false))); });
    act(() => mockWrapper.mock.calls.at(-1)[0].onMapPositionInvestigating());
    const views = mockPanel.appViews;
    act(() => mockPanel.pushAppView(views.LOCATION_DETAILS, previous));
    const entry = history.state;
    act(() => mockPanel.pushAppView(views.SEARCH));
    await act(async () => rerender(view(true)));
    act(() => mockWrapper.mock.calls.at(-1)[0].onMapPositionInvestigating());
    act(() => window.dispatchEvent(new Event('pagehide')));
    act(() => mockPanel.pushAppView(views.SEARCH));
    await act(async () => rerender(view(false)));
    act(() => mockWrapper.mock.calls.at(-1)[0].onMapPositionInvestigating());
    act(() => mockPanel.pushAppView(views.SEARCH));
    await act(async () => {
        const popped = new Promise(resolve => window.addEventListener('popstate', resolve, { once: true }));
        history.go(-3);
        await popped;
    });
    expect(history.state).toEqual(entry);
    expect(mockPanel.currentAppView).toBe(views.SEARCH);
    expect(mockStore.get(currentLocationState)).toBeNull();
    expect(entry.payload).toBeUndefined();
});

test.each([
    ['expiry body', true], ['replacement start', true], ['partial answer', true],
    ['expiry body', false], ['replacement start', false], ['partial answer', false]
])('personal timeout cancels a simultaneous %s without replay (desktop = %s)', async (stage, desktop) => {
    sessionStorage.setItem('chatUsageConsentAccepted', 'true');
    const store = await setup(desktop, false, 5);
    const send = async message => {
        act(() => mockPanel.pushAppView(mockPanel.appViews.CHAT));
        const input = screen.getByRole('textbox');
        fireEvent.change(input, { target: { value: message } });
        await act(async () => fireEvent.keyDown(input, { key: 'Enter' }));
    };
    let finish;
    const delayed = new Promise(resolve => { finish = resolve; });
    const expired = { error: 'Session not found' };
    const chunk = text => ({ done: false, value: new TextEncoder().encode(text) });
    const read = jest.fn().mockResolvedValueOnce(chunk('data: {"text":"partial"}\n\n')).mockReturnValueOnce(delayed);
    fetch.mockResolvedValueOnce({ ok: true });
    if (stage === 'partial answer') {
        fetch.mockResolvedValueOnce({ ok: true, body: { getReader: () => ({ cancel: async () => {}, releaseLock: jest.fn(), read }) } });
    } else {
        fetch.mockResolvedValueOnce({
            ok: false, status: 404, headers: { get: () => 'application/json' },
            json: () => stage === 'expiry body' ? delayed : Promise.resolve(expired)
        });
        if (stage === 'replacement start') fetch.mockReturnValueOnce(delayed);
    }
    await send('first');
    const posts = () => fetch.mock.calls.filter(([, request]) => request.method === 'POST').map(([, request]) => JSON.parse(request.body));
    const before = posts();
    expect(before).toHaveLength(stage === 'replacement start' ? 3 : 2);
    if (stage === 'partial answer') expect(store.get(chatHistoryState).at(-1).text).toBe('partial');
    await act(async () => {
        jest.advanceTimersByTime(5000);
        if (stage === 'partial answer') finish(chunk('data: [DONE]\n\n'));
        else if (stage === 'expiry body') finish(expired);
        else finish({ ok: true });
        expect(fetch.mock.calls[1][1].signal.aborted).toBe(true);
    });
    expect(posts()).toEqual(before);
    expect(store.get(chatHistoryState).map(item => item.text)).toEqual(['completed', 'first']);
    expect(store.get(userLocationShareState)).toBe('granted');
    const next = jest.fn().mockResolvedValueOnce(chunk('data: {"text":"answer"}\n\ndata: [DONE]\n\n'));
    fetch.mockResolvedValue({ ok: true, body: { getReader: () => ({ cancel: async () => {}, releaseLock: jest.fn(), read: next }) } });
    await send('next');
    expect(posts().filter(body => body.message).map(body => body.message)).toEqual(['first', 'next']);
    if (stage !== 'replacement start') expect(posts().at(-1).sessionId).toBe(before[1].sessionId);
    expect(store.get(chatHistoryState).at(-1).text).toBe('answer');
});

test.each([
    ['timeout', true], ['pagehide', true], ['timeout', false], ['pagehide', false]
])('%s clears the hovered search result on the retained map (desktop = %s)', async (event, desktop) => {
    mockSearch = true;
    const store = await setup(desktop, true);
    const map = {
        on: jest.fn(), off: jest.fn(), getDisplayRule: () => ({}), setNonCollidingLocation: jest.fn(),
        hoverLocation: jest.fn(), unhoverLocation: jest.fn()
    };
    act(() => {
        store.set(mapsIndoorsInstanceState, map);
        store.set(searchResultsState, [previous, { ...previous, id: 'other' }]);
    });
    const result = document.querySelector('mi-list-item-location');
    fireEvent.mouseOver(result);
    expect(map.hoverLocation).toHaveBeenCalledWith(previous);
    act(() => store.set(searchResultsState, [previous]));
    expect(map.unhoverLocation).not.toHaveBeenCalled();
    await act(async () => {
        if (event === 'timeout') jest.advanceTimersByTime(5000);
        else window.dispatchEvent(new Event('pagehide'));
    });
    expect(result).not.toBeInTheDocument();
    expect(store.get(mapsIndoorsInstanceState)).toBe(map);
    expect(map.unhoverLocation).toHaveBeenCalledTimes(1);
    expect(map.unhoverLocation).toHaveBeenCalledWith(previous);
});

test('opening external IDs clears the empty Search override, including after Directions', async () => {
    const store = await setup(true, false);
    const views = mockPanel.appViews;
    act(() => store.set(filteredLocationsState, []));
    act(() => mockPanel.pushAppView(views.EXTERNALIDS));
    expect(store.get(filteredLocationsState)).toBeUndefined();
    act(() => mockPanel.pushAppView(views.DIRECTIONS));
    expect(store.get(filteredLocationsState)).toEqual([]);
    act(() => mockPanel.pushAppView(views.EXTERNALIDS));
    expect(store.get(filteredLocationsState)).toBeUndefined();
});

test.each([[undefined], [[]], [results]])('returning from Directions restores the prior filter %p', async filter => {
    const store = await setup(true, false);
    const views = mockPanel.appViews;
    act(() => store.set(filteredLocationsState, filter));
    act(() => mockPanel.pushAppView(views.DIRECTIONS));
    expect(store.get(filteredLocationsState)).toEqual([]);
    act(() => mockPanel.pushAppView(views.LOCATION_DETAILS, previous));
    expect(store.get(filteredLocationsState)).toEqual(filter);
});
