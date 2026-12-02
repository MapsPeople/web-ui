import { atom } from 'jotai';

// [west, south, east, north] from the maxBounds prop, or undefined.
const maxBoundsState = atom();

export default maxBoundsState;
