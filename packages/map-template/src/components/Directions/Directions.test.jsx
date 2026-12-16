import { act, render } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import Directions from './Directions';
import mapResetState from '../../atoms/mapResetState';
import directionsResponseState from '../../atoms/directionsResponseState';
import mapsIndoorsInstanceState from '../../atoms/mapsIndoorsInstanceState';
import getMobilePaddingBottom from '../../helpers/GetMobilePaddingBottom';

jest.mock('../../hooks/useIsDesktop', () => ({ useIsDesktop: () => false }));
jest.mock('../../helpers/GetMobilePaddingBottom', () => jest.fn());
jest.mock('../RouteInstructions/RouteInstructions', () => () => null);
jest.mock('../WebComponentWrappers/RouteInstructionsStepHeader/RouteInstructionsStepHeader', () => () => null);
jest.mock('../Accessibility/Accessibility', () => () => null);
jest.mock('../ShuttleBus/ShuttleBus', () => () => null);
jest.mock('../../assets/arrow-right.svg?react', () => () => null, { virtual: true });
jest.mock('../../assets/arrow-left.svg?react', () => () => null, { virtual: true });
jest.mock('../../assets/qrcode.svg?react', () => () => null, { virtual: true });
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: key => key }) }));

function route(id) {
    return { directionsResult: { legs: [] }, destinationLocation: { id, properties: { name: id } } };
}

function setup() {
    const store = createStore();
    const map = { deselectLocation: jest.fn(), getDisplayRule: jest.fn() };
    store.set(mapsIndoorsInstanceState, map);
    store.set(directionsResponseState, route('first'));
    const view = render(<Provider store={store}><Directions isOpen /></Provider>);
    return { store, map, unmount: view.unmount };
}

afterEach(() => {
    delete window.mapsindoors;
    jest.resetAllMocks();
});

test.each(['unmount', 'reset'])('ignores pending layout after %s', async reason => {
    let finishPadding;
    getMobilePaddingBottom.mockReturnValue(new Promise(resolve => { finishPadding = resolve; }));
    const DirectionsRenderer = jest.fn(() => ({ setRoute: jest.fn().mockResolvedValue(), setStepIndex: jest.fn() }));
    window.mapsindoors = { directions: { DirectionsRenderer } };
    const { store, unmount } = setup();
    expect(getMobilePaddingBottom).toHaveBeenCalled();
    if (reason === 'unmount') unmount();
    else store.set(mapResetState, value => value + 1);
    await act(async () => finishPadding(20));
    expect(DirectionsRenderer).not.toHaveBeenCalled();
});

test('a late route completion cannot change the step or selection of a replacement route', async () => {
    getMobilePaddingBottom.mockResolvedValue(20);
    let finishRoute;
    const pending = new Promise(resolve => { finishRoute = resolve; });
    const first = { setRoute: jest.fn().mockReturnValueOnce(pending), setStepIndex: jest.fn() };
    const next = { setRoute: jest.fn().mockResolvedValue(), setStepIndex: jest.fn() };
    window.mapsindoors = { directions: { DirectionsRenderer: jest.fn().mockReturnValueOnce(first).mockReturnValueOnce(next) } };
    const { store, map } = setup();
    await act(async () => {});
    expect(first.setRoute).toHaveBeenCalledTimes(1);
    await act(async () => store.set(directionsResponseState, route('next')));
    expect(first.setRoute).toHaveBeenLastCalledWith(null);
    expect(next.setStepIndex).toHaveBeenCalledWith(0);
    await act(async () => finishRoute());
    expect(next.setStepIndex).toHaveBeenCalledTimes(1);
    expect(first.setStepIndex).not.toHaveBeenCalled();
    expect(map.deselectLocation).toHaveBeenCalledTimes(1);
});
