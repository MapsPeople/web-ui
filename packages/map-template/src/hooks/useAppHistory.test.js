import { act, renderHook } from '@testing-library/react';
import { useAppHistory } from './useAppHistory';

test('a new visit rejects earlier and untagged history entries', () => {
    const { result } = renderHook(useAppHistory);
    const [push, , , , views, reset] = result.current;
    act(() => reset(true));
    act(() => push(views.CHAT));
    expect(result.current[2]).toBe(views.SEARCH);
    act(() => result.current[0](views.LOCATION_DETAILS, { id: 'previous' }));
    const previous = history.state;
    expect(previous.payload).toBeUndefined();
    const restore = state => act(() => window.dispatchEvent(new PopStateEvent('popstate', { state })));
    restore(previous);
    expect(result.current[3]).toEqual({ id: 'previous' });
    act(() => result.current[5](true));
    expect(history.state).toBeNull();
    for (const entry of [previous, { value: views.CHAT, payload: { id: 'foreign' } }]) {
        restore(entry);
        expect(result.current[2]).toBe(views.SEARCH);
        expect(result.current[3]).toBeUndefined();
    }
});

test('Back restores a location during the same visit', async () => {
    const { result } = renderHook(useAppHistory);
    const [, back, , , views] = result.current;
    act(() => result.current[0](views.LOCATION_DETAILS, { id: 'current' }));
    expect(history.state).toEqual({ entryId: expect.any(String) });
    act(() => result.current[0](views.SEARCH));
    await act(async () => {
        const popped = new Promise(resolve => window.addEventListener('popstate', resolve, { once: true }));
        back();
        await popped;
    });
    expect(result.current[2]).toBe(views.LOCATION_DETAILS);
    expect(result.current[3]).toEqual({ id: 'current' });
});
