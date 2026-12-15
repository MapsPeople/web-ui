import { fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import ChatSearchResults from './ChatSearchResults';

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: key => key }) }));
jest.mock('../../../hooks/useIsDesktop', () => ({ useIsDesktop: () => true }));
jest.mock('../../../assets/walk.svg?react', () => () => null, { virtual: true });
jest.mock('../../../assets/directions-arrow.svg?react', () => () => null, { virtual: true });

it('routes from a distance result with the routing options the chat used', () => {
    const onShowRoute = jest.fn();
    const location = { id: 'dest-1', properties: { name: 'Restroom' } };
    const distanceResults = [{
        destinationId: 'dest-1',
        origin: 'origin-1',
        distance: 40,
        duration: 30,
        avoidStairs: true,
        excludeHighwayTypes: ['steps', 'escalator', 'ladder']
    }];

    render(
        <Provider store={createStore()}>
            <ChatSearchResults locations={[location]} distanceResults={distanceResults} onShowRoute={onShowRoute} />
        </Provider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Get directions' }));

    expect(onShowRoute).toHaveBeenCalledWith({
        originLocationId: 'origin-1',
        destinationLocationId: 'dest-1',
        avoidStairs: true,
        excludeHighwayTypes: ['steps', 'escalator', 'ladder']
    });
});
