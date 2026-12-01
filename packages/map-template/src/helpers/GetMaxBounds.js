/**
 * Parses a "west,south,east,north" string (longitudes and latitudes) into [west, south, east, north].
 * Returns undefined unless it is four numbers with west < east, south < north and latitudes within ±90.
 *
 * @param {string} [value]
 * @returns {number[]|undefined}
 */
export default function getMaxBounds(value) {
    const bounds = value?.split(',').map(part => part.trim() === '' ? NaN : Number(part));
    if (bounds?.length !== 4 || bounds.some(number => !Number.isFinite(number))) return;

    const [west, south, east, north] = bounds;
    if (west >= east || south >= north || south < -90 || north > 90) return;

    return bounds;
}
