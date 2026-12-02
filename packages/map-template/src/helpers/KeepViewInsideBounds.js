import mapboxgl from 'mapbox-gl';

/**
 * Returns the camera closest to the requested one that keeps the whole screen inside the bounds.
 * Rotating, tilting and panning stop at the edge. Zooming out keeps the new zoom and gives up tilt first, then rotation.
 *
 * @param {object} requested - Camera as { center: [lng, lat], zoom, bearing, pitch }.
 * @param {object} [lastInside] - The last camera that was inside.
 * @param {function} isInside - Returns true when a camera keeps the whole screen inside the bounds.
 * @returns {object}
 */
export function getCameraInside(requested, lastInside, isInside) {
    if (isInside(requested)) return requested;

    if (lastInside && Math.abs(lastInside.zoom - requested.zoom) < 1e-9 && isInside(lastInside)) {
        return furthestInside(lastInside, requested, isInside);
    }

    const flat = { ...requested, pitch: 0 };
    if (isInside(flat)) return furthestInside(flat, requested, isInside);

    // A flat, north-up view always fits: Mapbox keeps that one inside maxBounds.
    return furthestInside({ ...flat, bearing: 0 }, flat, isInside);
}

/**
 * Binary search along the way from an inside camera to an outside camera for the last camera that is still inside.
 */
function furthestInside(from, to, isInside) {
    const bearingChange = ((to.bearing - from.bearing + 540) % 360) - 180;
    const at = t => ({
        center: [from.center[0] + (to.center[0] - from.center[0]) * t, from.center[1] + (to.center[1] - from.center[1]) * t],
        zoom: from.zoom + (to.zoom - from.zoom) * t,
        bearing: from.bearing + bearingChange * t,
        pitch: from.pitch + (to.pitch - from.pitch) * t
    });

    let inside = 0;
    let outside = 1;
    for (let step = 0; step < 12; step++) {
        const t = (inside + outside) / 2;
        if (isInside(at(t))) inside = t;
        else outside = t;
    }

    return at(inside);
}

/**
 * Keeps every corner of the screen inside the bounds while the map rotates, tilts, pans or zooms.
 * Mapbox's maxBounds only does this for a flat, north-up view.
 *
 * @param {object} map - Mapbox map.
 * @param {number[]} bounds - [west, south, east, north].
 */
export default function keepViewInsideBounds(map, [west, south, east, north]) {
    // shortcut: uses Mapbox's internal transform to avoid interrupting animations; replace when a public camera constraint hook is available.
    if (typeof map?.transform?.clone !== 'function') return;

    const margin = 1e-7;
    const toCamera = transform => ({ center: [transform.center.lng, transform.center.lat], zoom: transform.zoom, bearing: transform.bearing, pitch: transform.pitch });
    const setCamera = (transform, camera) => {
        transform.zoom = camera.zoom;
        transform.center = mapboxgl.LngLat.convert(camera.center);
        transform.bearing = camera.bearing;
        transform.pitch = camera.pitch;
    };
    const isInside = camera => {
        const transform = map.transform.clone();
        setCamera(transform, camera);
        const { width, height } = transform;
        return [[0, 0], [width, 0], [width, height], [0, height]].every(([x, y]) => {
            const { lng, lat } = transform.pointLocation({ x, y });
            return lng >= west - margin && lng <= east + margin && lat >= south - margin && lat <= north + margin;
        });
    };

    let lastInside;
    const keepInside = () => {
        const requested = toCamera(map.transform);
        const camera = getCameraInside(requested, lastInside, isInside);
        if (camera !== requested) {
            setCamera(map.transform, camera);
            map.triggerRepaint();
        }
        lastInside = toCamera(map.transform);
    };

    map.on('move', keepInside);
    keepInside();
    return () => map.off('move', keepInside);
}
