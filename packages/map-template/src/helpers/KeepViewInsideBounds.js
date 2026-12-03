import mapboxgl from 'mapbox-gl';

/**
 * Returns the camera closest to the requested one that keeps the whole screen inside the bounds.
 * Rotating, tilting and panning stop at the edge. Zooming out keeps the new zoom and gives up tilt first, then rotation.
 *
 * @param {object} requested - Camera as { center: [lng, lat], zoom, bearing, pitch }.
 * @param {object} [lastInside] - The last camera that was inside.
 * @param {function} isInside - Returns true when a camera keeps the whole screen inside the bounds.
 * @param {function} fitFlatCamera - Adjusts a flat, north-up camera to fit the padded viewport.
 * @returns {object}
 */
export function getCameraInside(requested, lastInside, isInside, fitFlatCamera) {
    if (isInside(requested)) return requested;

    if (lastInside && Math.abs(lastInside.zoom - requested.zoom) < 1e-9 && isInside(lastInside)) {
        return furthestInside(lastInside, requested, isInside);
    }

    const flat = { ...requested, pitch: 0 };
    if (isInside(flat)) return furthestInside(flat, requested, isInside);

    const northUp = { ...flat, bearing: 0 };
    if (isInside(northUp)) return furthestInside(northUp, flat, isInside);

    const fitted = fitFlatCamera(northUp);
    return isInside(fitted) ? furthestInside(fitted, flat, isInside) : fitted;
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
 * Mapbox's native bounds can still leave part of a padded view outside.
 *
 * @param {object} map - Mapbox map.
 * @param {number[]} bounds - [west, south, east, north].
 */
export default function keepViewInsideBounds(map, [west, south, east, north]) {
    // shortcut: uses Mapbox's internal transform to avoid interrupting animations; replace when a public camera constraint hook is available.
    if (typeof map?.transform?.clone !== 'function') return;

    const margin = 1e-7;
    const projectedNorthWest = mapboxgl.MercatorCoordinate.fromLngLat([west, north]);
    const projectedSouthEast = mapboxgl.MercatorCoordinate.fromLngLat([east, south]);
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

    const fitFlatCamera = camera => {
        const { width, height, centerPoint, worldSize, zoom, maxZoom } = map.transform;
        // Mapbox clamps the unpadded center. Leave room for both that center and the padded view.
        const left = Math.max(centerPoint.x, width / 2);
        const right = Math.max(width - centerPoint.x, width / 2);
        const top = Math.max(centerPoint.y, height / 2);
        const bottom = Math.max(height - centerPoint.y, height / 2);
        const fittingWorldSize = Math.max(
            (left + right) / (projectedSouthEast.x - projectedNorthWest.x),
            (top + bottom) / (projectedSouthEast.y - projectedNorthWest.y)
        );
        const fittingZoom = Math.max(camera.zoom, zoom + Math.log2(fittingWorldSize / worldSize));
        if (fittingZoom > maxZoom) return camera;

        const fittedWorldSize = worldSize * 2 ** (fittingZoom - zoom);
        const center = mapboxgl.MercatorCoordinate.fromLngLat(camera.center);
        const x = Math.max(projectedNorthWest.x + left / fittedWorldSize, Math.min(center.x, projectedSouthEast.x - right / fittedWorldSize));
        const y = Math.max(projectedNorthWest.y + top / fittedWorldSize, Math.min(center.y, projectedSouthEast.y - bottom / fittedWorldSize));
        return { ...camera, zoom: fittingZoom, center: new mapboxgl.MercatorCoordinate(x, y).toLngLat().toArray() };
    };

    let lastInside;
    const keepInside = () => {
        const requested = toCamera(map.transform);
        const camera = getCameraInside(requested, lastInside, isInside, fitFlatCamera);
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
