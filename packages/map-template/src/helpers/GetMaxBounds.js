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

/**
 * True when the Location's anchor point is inside the [west, south, east, north] bounds, or when there are no bounds.
 * Results without an anchor (Google or Mapbox places) count as outside.
 *
 * @param {object} location
 * @param {number[]} [bounds]
 * @returns {boolean}
 */
export function isInsideMaxBounds(location, bounds) {
    return isPointInsideMaxBounds(location?.properties?.anchor?.coordinates, bounds);
}

export function isPointInsideMaxBounds(coordinates, bounds) {
    if (!bounds) return true;

    const [lng, lat] = coordinates ?? [];
    const [west, south, east, north] = bounds;
    return Number.isFinite(lng) && Number.isFinite(lat)
        && lng >= west && lng <= east && lat >= south && lat <= north;
}

export function isRouteInsideMaxBounds(route, bounds) {
    if (!bounds) return true;

    const isLineInside = coordinates => coordinates?.length > 0
        && coordinates.every(point => isPointInsideMaxBounds(point, bounds));

    return route.legs.length > 0 && route.legs.every(leg =>
        (!leg.geometry || isLineInside(leg.geometry.coordinates))
        && leg.steps?.length > 0
        && leg.steps.every(step => isLineInside(step.geometry?.coordinates)));
}
