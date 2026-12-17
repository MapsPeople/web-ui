import { useCallback } from 'react';
import { useSetAtom, useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';
import filteredLocationsState from '../atoms/filteredLocationsState';
import directionsServiceState from '../atoms/directionsServiceState';
import directionsResponseState from '../atoms/directionsResponseState';
import hasFoundRouteState from '../atoms/hasFoundRouteState';
import travelModeState from '../atoms/travelModeState';
import accessibilityOnState from '../atoms/accessibilityOnState';
import shuttleBusOnState from '../atoms/shuttleBusOnState';
import mapsIndoorsInstanceState from '../atoms/mapsIndoorsInstanceState';
import currentVenueNameState from '../atoms/currentVenueNameState';
import kioskLocationState from '../atoms/kioskLocationState';
import maxBoundsState from '../atoms/maxBoundsState';
import notificationMessageState from '../atoms/notificationMessageState';
import getLocationPoint from '../helpers/GetLocationPoint';
import { isPointInsideMaxBounds, isRouteInsideMaxBounds } from '../helpers/GetMaxBounds';
import getDesktopPaddingLeft from '../helpers/GetDesktopPaddingLeft';
import getDesktopPaddingBottom from '../helpers/GetDesktopPaddingBottom';
import fitMapBoundsToLocations from '../helpers/FitMapBoundsToLocations';
import { useChatAction } from './useChatAction';
import { useIsDesktop } from './useIsDesktop';
import { useDirectionsRouteViewportFit } from './useDirectionsRouteViewportFit';

// Returns bottom padding for map bounds: kiosk uses dynamic value, desktop sidebar needs none, mobile needs space for bottom sheet
async function getBottomPadding(isDesktop, kioskLocation) {
    if (isDesktop) {
        if (kioskLocation) return await getDesktopPaddingBottom();
        return 0;
    }
    return 200;
}

// Returns left padding for map bounds: desktop sidebar needs space, kiosk and mobile need none
async function getLeftPadding(isDesktop, kioskLocation) {
    if (isDesktop) {
        if (kioskLocation) return 0;
        return await getDesktopPaddingLeft();
    }
    return 0;
}

/**
 * Hook to handle chat search results by setting the provided Location objects
 * in filteredLocations state for highlighting on the map, and panning the map
 * to fit their bounds. ChatWindow fetches the locations once and forwards the
 * hydrated list here to avoid a second round-trip to LocationsService.
 *
 * @returns {function} handleChatLocations - Callback accepting an array of Location objects
 */
export const useChatLocations = () => {
    const setFilteredLocations = useSetAtom(filteredLocationsState);
    const mapsIndoorsInstance = useAtomValue(mapsIndoorsInstanceState);
    const currentVenueName = useAtomValue(currentVenueNameState);
    const kioskLocation = useAtomValue(kioskLocationState);
    const isDesktop = useIsDesktop();

    const startAction = useChatAction();
    const handleChatLocations = useCallback(async (locations) => {
        const signal = startAction();
        if (!locations || locations.length === 0) {
            setFilteredLocations([]);
            return;
        }

        try {
            setFilteredLocations(locations);

            if (mapsIndoorsInstance) {
                changeFloorIfNeeded(locations, mapsIndoorsInstance);

                const [bottomPadding, leftPadding] = await Promise.all([getBottomPadding(isDesktop, kioskLocation), getLeftPadding(isDesktop, kioskLocation)]);
                if (signal.aborted) return;
                await fitMapBoundsToLocations(locations, mapsIndoorsInstance, currentVenueName, bottomPadding, leftPadding);
            }
        } catch (error) {
            if (signal.aborted) return;
            console.error('useChatLocations: Error handling locations:', error);
            setFilteredLocations([]);
        }
    }, [startAction, setFilteredLocations, mapsIndoorsInstance, currentVenueName, isDesktop, kioskLocation]);

    return handleChatLocations;
};

/**
 * Changes the map floor if no locations are on the current floor.
 * If the current floor doesn't match any location's floor, changes to the floor that has the most locations.
 * 
 * @param {Array<Object>} validLocations - Array of Location objects
 * @param {object} mapsIndoorsInstance - MapsIndoors instance
 */
function changeFloorIfNeeded(validLocations, mapsIndoorsInstance) {
    const currentFloorIndex = mapsIndoorsInstance.getFloor();
    const locationFloorIndices = validLocations.map(location => location.properties.floor);

    // Check if any location is on the current floor
    const hasCurrentFloor = locationFloorIndices.some(floor => String(floor) === String(currentFloorIndex));

    // If no locations are on the current floor, change to the most common floor
    if (!hasCurrentFloor && locationFloorIndices.length > 0) {
        // Count how many locations are on each floor
        const floorCounts = {};
        for (const floor of locationFloorIndices) {
            const floorString = String(floor);
            floorCounts[floorString] = (floorCounts[floorString] || 0) + 1;
        }

        // Find which floor has the most locations
        let mostCommonFloor = null;
        let maxLocationsPerFloor = 0;
        for (const [floor, count] of Object.entries(floorCounts)) {
            if (count > maxLocationsPerFloor) {
                maxLocationsPerFloor = count;
                mostCommonFloor = floor;
            }
        }

        if (mostCommonFloor !== null) {
            mapsIndoorsInstance.setFloor(mostCommonFloor);
        }
    }
}

/**
 * Determines the type of origin based on the provided value.
 * Coordinates are formatted as "lat,lng,floor" (e.g., "32.3604447,-97.7427429,0") - only numbers, commas, dots, and minus signs
 * Location IDs are alphanumeric strings (e.g., "c30bfe0600434a44b6cd6a5a") - contain letters
 *
 * @param {string} origin - Either a location ID string or a comma-separated coordinate string
 * @returns {'coordinates'|'locationId'} The type of origin
 */
function getOriginType(origin) {
    return /[a-zA-Z]/.test(origin) ? 'locationId' : 'coordinates';
}

/**
 * Hook to handle chat directions by fetching Location objects from IDs,
 * calculating the route, and navigating to DIRECTIONS view.
 *
 * @param {function} pushAppView - Function to navigate to a different app view
 * @param {object} appViews - Object containing app view constants (must have DIRECTIONS property)
 * @returns {function} handleChatShowRoute - Callback function to handle showing route
 */
export const useChatDirections = (pushAppView, appViews) => {
    const { t } = useTranslation();
    const directionsService = useAtomValue(directionsServiceState);
    const setDirectionsResponse = useSetAtom(directionsResponseState);
    const setHasFoundRoute = useSetAtom(hasFoundRouteState);
    const setNotificationMessage = useSetAtom(notificationMessageState);
    const travelMode = useAtomValue(travelModeState);
    const accessibilityOn = useAtomValue(accessibilityOnState);
    const shuttleBusOn = useAtomValue(shuttleBusOnState);
    const maxBounds = useAtomValue(maxBoundsState);
    const fitDirectionsRouteToViewport = useDirectionsRouteViewportFit();

    const startAction = useChatAction();
    const handleChatShowRoute = useCallback(async (directionIds, owner) => {
        const signal = startAction();
        if (!directionIds || !directionIds.originLocationId || !directionIds.destinationLocationId) {
            return;
        }

        if (!directionsService) {
            console.error('useChatDirections: Directions service not available');
            return;
        }

        const notifyNoRoute = () => setNotificationMessage({ text: t('No route found'), type: 'error', sticky: false });

        try {
            const originType = getOriginType(directionIds.originLocationId);
            let originLocation = null;
            let originPoint;

            const destinationPromise = window.mapsindoors.services.LocationsService.getLocation(directionIds.destinationLocationId);

            // Origin can be either:
            // - 'coordinates': A comma-separated string "lat,lng,floor" (e.g., "32.3604447,-97.7427429,0")
            // - 'locationId': An alphanumeric location ID (e.g., "c30bfe0600434a44b6cd6a5a")
            switch (originType) {
                case 'coordinates': {
                    const parts = directionIds.originLocationId.split(',');
                    originPoint = {
                        lat: parseFloat(parts[0]),
                        lng: parseFloat(parts[1]),
                        ...(parts[2] && { floor: parseInt(parts[2], 10) })
                    };
                    break;
                }
                case 'locationId': {
                    originLocation = await window.mapsindoors.services.LocationsService.getLocation(directionIds.originLocationId);
                    if (!originLocation?.geometry) {
                        console.error('useChatDirections: Failed to fetch origin location or missing geometry');
                        return;
                    }
                    originPoint = getLocationPoint(originLocation);
                    break;
                }
                default:
                    console.error('useChatDirections: Invalid origin type');
                    return;
            }

            // Fetch destination location
            const destinationLocation = await destinationPromise;

            if (signal.aborted || owner?.aborted) return;
            if (!destinationLocation?.geometry) {
                console.error('useChatDirections: Failed to fetch destination location or missing geometry');
                return;
            }

            const destinationPoint = getLocationPoint(destinationLocation);
            if (![originPoint, destinationPoint].every(({ lng, lat }) => isPointInsideMaxBounds([lng, lat], maxBounds))) {
                notifyNoRoute();
                return;
            }

            const excludeHighwayTypes = Array.isArray(directionIds.excludeHighwayTypes)
                ? directionIds.excludeHighwayTypes
                : [];
            const directionsResult = await directionsService.getRoute({
                origin: originPoint,
                destination: destinationPoint,
                travelMode: travelMode,
                avoidStairs: directionIds.avoidStairs ?? accessibilityOn,
                excludeHighwayTypes: shuttleBusOn ? excludeHighwayTypes : [...excludeHighwayTypes, 'busway']
            });

            if (signal.aborted || owner?.aborted) return;
            if (!directionsResult?.legs?.length) {
                notifyNoRoute();
                return;
            }
            if (!isRouteInsideMaxBounds(directionsResult, maxBounds)) {
                notifyNoRoute();
                return;
            }

            const totalDistance = directionsResult.legs.reduce((accumulator, current) => accumulator + current.distance.value, 0);
            const totalTime = directionsResult.legs.reduce((accumulator, current) => accumulator + current.duration.value, 0);
            setDirectionsResponse({ originLocation, destinationLocation, totalDistance, totalTime, directionsResult });
            setHasFoundRoute(true);

            pushAppView(appViews.DIRECTIONS);
            await fitDirectionsRouteToViewport(directionsResult, signal);
        } catch (error) {
            console.error('useChatDirections: Error fetching locations or calculating route:', error);
        }
    }, [startAction, directionsService, travelMode, accessibilityOn, shuttleBusOn, maxBounds, setDirectionsResponse, setHasFoundRoute, setNotificationMessage, t, pushAppView, appViews, fitDirectionsRouteToViewport]);

    return handleChatShowRoute;
};

