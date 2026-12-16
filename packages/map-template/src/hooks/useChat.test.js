import { act, renderHook } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import PropTypes from 'prop-types';
import directionsResponseState from '../atoms/directionsResponseState';
import directionsServiceState from '../atoms/directionsServiceState';
import maxBoundsState from '../atoms/maxBoundsState';
import notificationMessageState from '../atoms/notificationMessageState';
import { chatVisitState } from './useChatAction';
import { useChatDirections } from './useChat';

jest.mock('react-i18next', () => ({
    useTranslation: () => ({ t: key => key === 'No route found' ? 'No se encontró una ruta' : key })
}));

jest.mock('./useDirectionsRouteViewportFit', () => ({
    useDirectionsRouteViewportFit: () => jest.fn()
}));

const appViews = { DIRECTIONS: 'directions' };
const directionIds = { originLocationId: '20.5,10.5,0', destinationLocationId: 'destination' };

function setup(destination, coordinates) {
    const store = createStore();
    const directionsResult = {
        legs: [{
            distance: { value: 100 },
            duration: { value: 60 },
            steps: [{ geometry: { coordinates } }]
        }]
    };
    const getRoute = jest.fn().mockResolvedValue(directionsResult);
    const pushAppView = jest.fn();
    store.set(maxBoundsState, [10, 20, 11, 21]);
    store.set(directionsServiceState, { getRoute });
    window.mapsindoors = {
        services: {
            LocationsService: {
                getLocation: jest.fn().mockResolvedValue({
                    geometry: { type: 'Point', coordinates: destination },
                    properties: { floor: 0 }
                })
            }
        }
    };

    function Wrapper({ children }) {
        return <Provider store={store}>{children}</Provider>;
    }
    Wrapper.propTypes = { children: PropTypes.node };

    const { result } = renderHook(() => useChatDirections(pushAppView, appViews), { wrapper: Wrapper });
    return { showRoute: () => result.current(directionIds), store, getRoute, pushAppView };
}

afterEach(() => {
    delete window.mapsindoors;
});

describe('useChatDirections with maxBounds', () => {
    it('shows a localized notification and stays in chat when an endpoint is outside', async () => {
        const { showRoute, store, getRoute, pushAppView } = setup([12, 20.5]);
        await act(showRoute);

        expect(store.get(notificationMessageState)).toEqual({ text: 'No se encontró una ruta', type: 'error', sticky: false });
        expect(getRoute).not.toHaveBeenCalled();
        expect(pushAppView).not.toHaveBeenCalled();
    });

    it('shows the same notification when a returned route leaves the bounds', async () => {
        const { showRoute, store, getRoute, pushAppView } = setup([10.8, 20.5], [[10.5, 20.5], [11.2, 20.5], [10.8, 20.5]]);
        await act(showRoute);

        expect(getRoute).toHaveBeenCalledTimes(1);
        expect(store.get(notificationMessageState)).toEqual({ text: 'No se encontró una ruta', type: 'error', sticky: false });
        expect(pushAppView).not.toHaveBeenCalled();
    });

    it('opens directions when the whole route stays inside', async () => {
        const { showRoute, store, pushAppView } = setup([10.8, 20.5], [[10.5, 20.5], [10.8, 20.5]]);
        await act(showRoute);

        expect(store.get(notificationMessageState)).toBeNull();
        expect(store.get(directionsResponseState)).toMatchObject({ totalDistance: 100, totalTime: 60 });
        expect(pushAppView).toHaveBeenCalledWith(appViews.DIRECTIONS);
    });
});

it('ignores a pending route after the visit ends', async () => {
    const { showRoute, store, getRoute, pushAppView } = setup([10.8, 20.5]);
    let finish;
    getRoute.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const pending = showRoute();
    await Promise.resolve();
    expect(getRoute).toHaveBeenCalledTimes(1);
    store.set(chatVisitState, 1);
    finish({ legs: [] });
    await pending;
    expect(pushAppView).not.toHaveBeenCalled();
    expect(store.get(directionsResponseState)).toBeNull();
    expect(store.get(notificationMessageState)).toBeNull();
});
