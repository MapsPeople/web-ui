import { act, fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import currentLocationState from '../../atoms/currentLocationState';
import currentVenueNameState from '../../atoms/currentVenueNameState';
import mapResetState from '../../atoms/mapResetState';
import mapsIndoorsInstanceState from '../../atoms/mapsIndoorsInstanceState';
import searchResultsState from '../../atoms/searchResultsState';
import venueListState from '../../atoms/venueListState';
import { initialChatMessageState } from '../../hooks/useInitialChatMessage';
import initI18n from '../../i18n/initialize';
import Search from './Search';

jest.mock('../../providers/GeminiProvider', () => ({ useGemini: () => ({ enabled: true }) }));
let mockDesktop = true;
jest.mock('../../hooks/useIsDesktop', () => ({ useIsDesktop: () => mockDesktop }));
jest.mock('../../hooks/useIsKioskContext', () => ({ useIsKioskContext: () => false }));
jest.mock('../../helpers/GetDesktopPaddingLeft', () => () => 0);
jest.mock('../../helpers/GetDesktopPaddingBottom', () => () => 0);
jest.mock('../../assets/legend.svg?react', () => () => null, { virtual: true });
jest.mock('../../assets/ask-with-ai-icon.svg?react', () => () => null, { virtual: true });
jest.mock('./Categories/Categories', () => () => null);
jest.mock('../WebComponentWrappers/ListItemLocation/ListItemLocation', () => {
    const PropTypes = require('prop-types');
    function Result({ locationClicked }) {
        return <button onClick={locationClicked}>Select</button>;
    }
    Result.propTypes = { locationClicked: PropTypes.func };
    return Result;
});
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

function renderSearch(onOpenChat = jest.fn()) {
    const store = createStore();
    render(
        <Provider store={store}>
            <div className="mapsindoors-map"><Search categories={[]} isOpen onOpenChat={onOpenChat} /></div>
        </Provider>
    );
    const input = screen.getByLabelText('Search input');
    fireEvent.focus(input);
    return { input, onOpenChat, store };
}

test.each(['button', 'enter'])('keeps oversized search text and shows an inline error on %s submit', method => {
    const { input, onOpenChat, store } = renderSearch();
    fireEvent.change(input, { target: { value: tooLong } });

    if (method === 'button') {
        fireEvent.click(screen.getByRole('button', { name: 'Ask with AI' }));
    } else {
        fireEvent.keyDown(input, { key: 'Enter' });
    }

    expect(screen.getByRole('alert')).toHaveTextContent(tooLongMessage);
    expect(input.value).toBe(tooLong);
    expect(onOpenChat).not.toHaveBeenCalled();
    expect(store.get(initialChatMessageState)).toBe('');

    fireEvent.change(input, { target: { value: atLimit } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    if (method === 'button') {
        fireEvent.click(screen.getByRole('button', { name: 'Ask with AI' }));
    } else {
        fireEvent.keyDown(input, { key: 'Enter' });
    }

    expect(onOpenChat).toHaveBeenCalledTimes(1);
    expect(input.value).toBe('');
    expect(store.get(initialChatMessageState)).toBe(atLimit);
});

test.each([
    [true, 'venue'], [false, 'venue'], [true, 'idle'], [false, 'idle']
])('ignores a previous visit after a delayed lookup (desktop = %s, stage = %s)', async (desktop, stage) => {
    mockDesktop = desktop;
    const { store } = renderSearch();
    let finish;
    const getVenue = jest.fn(() => new Promise(resolve => { finish = resolve; }));
    window.mapsindoors = {
        MapsIndoors: { addVenuesToSync: jest.fn(), removeVenuesToSync: jest.fn() },
        services: { VenuesService: { getVenue } }
    };
    const callbacks = {};
    const once = (name, callback) => { callbacks[name] = callback; };
    const map = {
        on: jest.fn(), off: jest.fn(), once, setVenue: jest.fn(), getMapView: () => ({ once }),
        getFloor: () => 1, setFloor: jest.fn(), goTo: jest.fn()
    };
    const venue = { id: 'target', name: 'target' };
    act(() => {
        store.set(mapsIndoorsInstanceState, map);
        store.set(currentVenueNameState, 'home');
        store.set(venueListState, [venue]);
        store.set(searchResultsState, [{ id: 'old', properties: { venueId: venue.id, floor: 2 } }]);
    });
    fireEvent.click(screen.getByText('Select'));
    expect(getVenue).toHaveBeenCalledWith(venue.id);
    if (stage === 'idle') {
        await act(async () => finish(venue));
        callbacks.locations_changed();
        expect(callbacks.idle).toBeDefined();
    }
    act(() => {
        store.set(mapResetState, 1);
        store.set(currentVenueNameState, 'home');
    });
    await act(async () => {
        if (stage === 'venue') finish(venue);
        else callbacks.idle();
    });
    if (stage === 'venue') expect(map.setVenue).not.toHaveBeenCalled();
    expect(store.get(currentVenueNameState)).toBe('home');
    expect(store.get(currentLocationState)).toBeNull();
    expect(map.setFloor).not.toHaveBeenCalled();
    expect(map.goTo).not.toHaveBeenCalled();
    mockDesktop = true;
    delete window.mapsindoors;
});
