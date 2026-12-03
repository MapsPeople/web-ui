import getMaxBounds, { isInsideMaxBounds, isRouteInsideMaxBounds } from './GetMaxBounds';

describe('getMaxBounds', () => {
    it('returns [west, south, east, north] for four valid numbers', () => {
        expect(getMaxBounds('-122.4194,37.7749,-122.4094,37.7849')).toEqual([-122.4194, 37.7749, -122.4094, 37.7849]);
        expect(getMaxBounds(' 10, 20 , 11,21 ')).toEqual([10, 20, 11, 21]);
    });

    it('returns undefined when the value is missing', () => {
        expect(getMaxBounds(undefined)).toBeUndefined();
        expect(getMaxBounds(null)).toBeUndefined();
        expect(getMaxBounds('')).toBeUndefined();
    });

    it('returns undefined unless there are exactly four numbers', () => {
        expect(getMaxBounds('10,20,11')).toBeUndefined();
        expect(getMaxBounds('10,20,11,21,22')).toBeUndefined();
        expect(getMaxBounds('10,,11,21')).toBeUndefined();
        expect(getMaxBounds('10,20,east,21')).toBeUndefined();
    });

    it('returns undefined when the corners are swapped or a latitude is out of range', () => {
        expect(getMaxBounds('11,20,10,21')).toBeUndefined();
        expect(getMaxBounds('10,21,11,20')).toBeUndefined();
        expect(getMaxBounds('10,-91,11,21')).toBeUndefined();
        expect(getMaxBounds('10,20,11,91')).toBeUndefined();
    });
});

describe('isRouteInsideMaxBounds', () => {
    const bounds = [10, 20, 11, 21];
    const route = coordinates => ({ legs: [{ steps: [{ geometry: { coordinates } }] }] });

    it('accepts a route along the boundary', () => {
        expect(isRouteInsideMaxBounds(route([[10, 20], [10.5, 20.5], [11, 21]]), bounds)).toBe(true);
    });

    it('rejects a route that detours outside even when both endpoints are inside', () => {
        expect(isRouteInsideMaxBounds(route([[10, 20], [10.5, 21.1], [11, 21]]), bounds)).toBe(false);
    });

    it('requires route geometry only when bounds are active', () => {
        expect(isRouteInsideMaxBounds(route([]), bounds)).toBe(false);
        expect(isRouteInsideMaxBounds(route([]))).toBe(true);
    });
});

describe('isInsideMaxBounds', () => {
    const bounds = [10, 20, 11, 21];
    const at = (lng, lat) => ({ properties: { anchor: { type: 'Point', coordinates: [lng, lat] } } });

    it('keeps everything when there are no bounds', () => {
        expect(isInsideMaxBounds(at(50, 50), undefined)).toBe(true);
    });

    it('checks the anchor point against the bounds, edges included', () => {
        expect(isInsideMaxBounds(at(10.5, 20.5), bounds)).toBe(true);
        expect(isInsideMaxBounds(at(10, 21), bounds)).toBe(true);
        expect(isInsideMaxBounds(at(11.1, 20.5), bounds)).toBe(false);
        expect(isInsideMaxBounds(at(10.5, 19.9), bounds)).toBe(false);
    });

    it('treats results without an anchor (Google or Mapbox places) as outside', () => {
        expect(isInsideMaxBounds({ properties: { type: 'google_places' } }, bounds)).toBe(false);
    });
});
