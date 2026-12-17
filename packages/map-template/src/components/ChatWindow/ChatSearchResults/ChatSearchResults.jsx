import { useMemo, useState } from 'react';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import './ChatSearchResults.scss';
import PropTypes from 'prop-types';
import ChatListItemLocation from '../ChatListItemLocation/ChatListItemLocation';
import currentLocationState from '../../../atoms/currentLocationState';
import mapsIndoorsInstanceState from '../../../atoms/mapsIndoorsInstanceState';
import isLocationClickedState from '../../../atoms/isLocationClickedState';
import currentVenueNameState from '../../../atoms/currentVenueNameState';
import { useIsDesktop } from '../../../hooks/useIsDesktop';

// Default number of locations to show before "show more" button
const DEFAULT_LOCATIONS_TO_SHOW = 3;

/**
 * ChatSearchResults component handles the display of location results within chat messages.
 * It provides the same functionality as SearchResults but is designed to be embedded
 * within chat message responses from the AI assistant.
 *
 * @param {Object} props
 * @param {Array} props.locations - Array of location objects to display.
 * @param {Array} [props.distanceResults] - get_distances entries ({ destinationId, origin, distance,
 *   duration, avoidStairs?, excludeHighwayTypes? }); matching locations render a route button when
 *   onShowRoute is set.
 * @param {Function} [props.onShowRoute] - Invoked on route-button click with the origin and destination IDs
 *   and the entry's avoidStairs and excludeHighwayTypes.
 */
const ChatSearchResults = ({ locations, distanceResults, onShowRoute, disabled }) => {
    const [isExpanded, setIsExpanded] = useState(false);

    // Jotai state for location handling
    const setCurrentLocation = useSetAtom(currentLocationState);
    const setIsLocationClicked = useSetAtom(isLocationClickedState);
    const [currentVenueName, setCurrentVenueName] = useAtom(currentVenueNameState);
    const mapsIndoorsInstance = useAtomValue(mapsIndoorsInstanceState);
    const isDesktop = useIsDesktop();

    // Declared before the early return so hook order stays consistent across renders.
    const distanceEntryByLocationId = useMemo(() => {
        if (!distanceResults?.length) return new Map();
        return new Map(distanceResults.map(entry => [entry.destinationId, entry]));
    }, [distanceResults]);

    // Don't render if no locations
    if (!locations || locations.length === 0) {
        return null;
    }

    const totalLocations = locations.length;
    const shouldShowToggle = totalLocations > DEFAULT_LOCATIONS_TO_SHOW;
    const locationsToShow = isExpanded ? locations : locations.slice(0, DEFAULT_LOCATIONS_TO_SHOW);

    /**
     * Handle location click - navigate to location on map
     * Similar to LocationHandler pattern
     */
    const handleLocationClick = (location) => {
        if (!mapsIndoorsInstance) return;

        setCurrentLocation(location);

        // Set the current venue to be the selected location venue
        if (location?.properties?.venueId?.toLowerCase() !== currentVenueName?.toLowerCase()) {
            setCurrentVenueName(location?.properties?.venueId);
            setIsLocationClicked(true);
        }

        const currentFloor = mapsIndoorsInstance.getFloor();
        const locationFloor = location?.properties?.floor;

        // Set the floor to the one that the location belongs to
        if (locationFloor !== currentFloor) {
            mapsIndoorsInstance.setFloor(locationFloor);
        }

        mapsIndoorsInstance.goTo(location, {
            maxZoom: 25,
            padding: { bottom: isDesktop ? 0 : 200, left: 0, top: 0, right: 0 }
        });
    };

    const handleToggle = () => {
        setIsExpanded(!isExpanded);
    };

    return (
        <div className="chat-search-results">
            <div className="chat-search-results__locations">
                {locationsToShow.map(location => {
                    const distanceEntry = distanceEntryByLocationId.get(location.id);
                    const canRoute = Boolean(distanceEntry && onShowRoute);
                    return (
                        <ChatListItemLocation
                            key={location.id}
                            disabled={disabled}
                            location={location}
                            locationClicked={() => handleLocationClick(location)}
                            durationSeconds={distanceEntry?.duration}
                            onRouteClick={canRoute ? () => onShowRoute({
                                originLocationId: distanceEntry.origin,
                                destinationLocationId: location.id,
                                avoidStairs: distanceEntry.avoidStairs,
                                excludeHighwayTypes: distanceEntry.excludeHighwayTypes
                            }) : undefined}
                        />
                    );
                })}
            </div>

            {shouldShowToggle && (
                <button
                    className="chat-search-results__toggle-button"
                    onClick={handleToggle}
                    type="button">
                    {isExpanded
                        ? `Collapse all ${totalLocations} locations found`
                        : `View all ${totalLocations} locations found`
                    }
                </button>
            )}
        </div>
    );
};

ChatSearchResults.displayName = 'ChatSearchResults';

ChatSearchResults.propTypes = {
    locations: PropTypes.array.isRequired,
    disabled: PropTypes.bool,
    distanceResults: PropTypes.array,
    onShowRoute: PropTypes.func
};

export default ChatSearchResults;
