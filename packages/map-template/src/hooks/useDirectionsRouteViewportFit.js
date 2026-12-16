import { useAtomValue } from 'jotai';
import mapsIndoorsInstanceState from '../atoms/mapsIndoorsInstanceState';
import kioskLocationState from '../atoms/kioskLocationState';
import getDesktopPaddingLeft from '../helpers/GetDesktopPaddingLeft';
import getDesktopPaddingBottom from '../helpers/GetDesktopPaddingBottom';
import getMobilePaddingBottom from '../helpers/GetMobilePaddingBottom';
import { useIsDesktop } from './useIsDesktop';

/**
 * Returns an async function that fits the map viewport to a directions result.
 * Padding is computed dynamically based on viewport size, desktop/mobile breakpoint,
 * and whether a kiosk location is active. The function is a no-op when the
 * MapsIndoors instance is unavailable or the result contains no routable geometry.
 *
 * @returns {(directionsResult: object) => Promise<void>} Async function that accepts
 *   a MapsIndoors directions result and calls `mapsIndoorsInstance.goTo` to fit all
 *   route step geometries into view.
 */
export function useDirectionsRouteViewportFit() {
    const mapsIndoorsInstance = useAtomValue(mapsIndoorsInstanceState);
    const kioskLocation = useAtomValue(kioskLocationState);
    const isDesktop = useIsDesktop();

    return async (directionsResult, signal) => {
        if (!mapsIndoorsInstance?.goTo || !directionsResult?.legs) return;

        const features = directionsResult.legs.flatMap(leg =>
            (leg.steps ?? []).filter(step => step.geometry).map(step => ({
                type: 'Feature',
                geometry: step.geometry,
                properties: {}
            }))
        );
        if (features.length === 0) return;

        const padding = Math.min(window.innerHeight, window.innerWidth) * 0.06;
        const [bottomPadding, leftPadding] = await Promise.all([
            isDesktop ? (kioskLocation ? getDesktopPaddingBottom() : padding) : getMobilePaddingBottom(),
            isDesktop ? (kioskLocation ? padding : getDesktopPaddingLeft()) : padding
        ]);

        if (signal?.aborted) return;
        mapsIndoorsInstance.goTo(
            { type: 'FeatureCollection', features },
            {
                maxZoom: 22,
                padding: { top: padding, bottom: bottomPadding, left: leftPadding, right: padding }
            }
        );
    };
}
