import { useEffect, useState } from 'react';
import getLocationPoint from '../helpers/GetLocationPoint';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import directionsResponseState from '../atoms/directionsResponseState';
import directionsLoadingState from '../atoms/directionsLoadingState';
import hasFoundRouteState from '../atoms/hasFoundRouteState';
import shuttleBusOnState from '../atoms/shuttleBusOnState';
import maxBoundsState from '../atoms/maxBoundsState';
import { isPointInsideMaxBounds, isRouteInsideMaxBounds } from '../helpers/GetMaxBounds';

/*
 * Hook to handle when both origin location and destination location are selected,
 * and have geometry, call the MapsIndoors SDK to get information about the route.
 */
// Several mounted views call this hook. Only an in-flight request may clear the spinner,
// otherwise a view without a route sets loading back to false in the same turn.
let directionsRequestsInFlight = 0;

const useDirectionsInfo = (originLocation, destinationLocation, directionsService, travelMode, accessibilityOn) => {
    const [totalDistance, setTotalDistance] = useState()
    const [totalTime, setTotalTime] = useState();
    const [hasFoundRoute, setHasFoundRoute] = useAtom(hasFoundRouteState);
    const setDirectionsResponse = useSetAtom(directionsResponseState);
    const setDirectionsLoading = useSetAtom(directionsLoadingState);
    const [areDirectionsReady, setAreDirectionReady] = useState();
    const shuttleBusOn = useAtomValue(shuttleBusOnState);
    const maxBounds = useAtomValue(maxBoundsState);

    useEffect(() => {
        setAreDirectionReady(false);
        let isActive = true; // This flag will help us ignore outdated responses
        if (originLocation?.geometry && destinationLocation?.geometry && directionsService) {
            const origin = getLocationPoint(originLocation);
            const destination = getLocationPoint(destinationLocation);
            if (![origin, destination].every(({ lng, lat }) => isPointInsideMaxBounds([lng, lat], maxBounds))) {
                setHasFoundRoute(false);
                return;
            }

            directionsRequestsInFlight += 1;
            setDirectionsLoading(true);
            Promise.resolve(directionsService.getRoute({
                origin,
                destination,
                travelMode: travelMode,
                avoidStairs: accessibilityOn,
                excludeHighwayTypes: shuttleBusOn ? [] : ['busway']
            })).then(directionsResult => {
                if (!isActive) return;

                if (directionsResult?.legs && isRouteInsideMaxBounds(directionsResult, maxBounds)) {
                    // Calculate total distance and time
                    const totalDistance = directionsResult.legs.reduce((accumulator, current) => accumulator + current.distance.value, 0);
                    const totalTime = directionsResult.legs.reduce((accumulator, current) => accumulator + current.duration.value, 0);

                    setTotalDistance(totalDistance);
                    setTotalTime(totalTime);

                    setDirectionsResponse({
                        originLocation,
                        destinationLocation,
                        totalDistance,
                        totalTime,
                        directionsResult
                    });
                    setHasFoundRoute(true);
                    setAreDirectionReady(true);
                } else {
                    setHasFoundRoute(false);
                }
            }, () => {
                if (!isActive) return;
                setHasFoundRoute(false);
            }).finally(() => {
                directionsRequestsInFlight = Math.max(0, directionsRequestsInFlight - 1);
                if (directionsRequestsInFlight === 0) {
                    setDirectionsLoading(false);
                }
            });
        }

        return () => {
            isActive = false;
        }
    }, [originLocation, destinationLocation, directionsService, accessibilityOn, travelMode, shuttleBusOn, maxBounds, setDirectionsLoading]);

    return [totalDistance, totalTime, hasFoundRoute, areDirectionsReady];
}

export default useDirectionsInfo;
