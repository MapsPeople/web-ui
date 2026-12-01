import getMaxBounds from './GetMaxBounds';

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
