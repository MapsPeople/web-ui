import './Wayfinding.scss';
import { useRef, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import CloseIcon from '../../assets/close.svg?react';
import ClockIcon from '../../assets/clock.svg?react';
import WalkingIcon from '../../assets/walk.svg?react';
import SwitchIcon from '../../assets/switch.svg?react';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import userPositionState from '../../atoms/userPositionState';
import directionsServiceState from '../../atoms/directionsServiceState';
import currentLocationState from '../../atoms/currentLocationState';
import travelModeState from '../../atoms/travelModeState';
import mapTypeState from '../../atoms/mapTypeState';
import ListItemLocation from '../WebComponentWrappers/ListItemLocation/ListItemLocation';
import SearchField from '../WebComponentWrappers/Search/Search';
import { snapPoints } from '../../constants/snapPoints';
import generateMyPositionLocation from '../../helpers/MyPositionLocation';
import addGooglePlaceGeometry from './googlePlacesHandler';
import GooglePlaces from '../../assets/google-places.png';
import { mapTypes } from '../../constants/mapTypes';
import WalkIcon from '../../assets/walk.svg?react';
import DriveIcon from '../../assets/drive.svg?react';
import BikeIcon from '../../assets/bike.svg?react';
import CompassArrow from '../../assets/compass-arrow.svg?react';
import { travelModes } from '../../constants/travelModes';
import Dropdown from '../WebComponentWrappers/Dropdown/Dropdown';
import primaryColorState from '../../atoms/primaryColorState';
import addMapboxPlaceGeometry from './mapboxPlacesHandler';
import mapboxAccessTokenState from '../../atoms/mapboxAccessTokenState';
import distanceUnitSystemSelector from '../../selectors/distanceUnitSystemSelector';
import useDirectionsInfo from '../../hooks/useDirectionsInfo';
import hasFoundRouteState from '../../atoms/hasFoundRouteState';
import accessibilityOnState from '../../atoms/accessibilityOnState';
import directionsLoadingState from '../../atoms/directionsLoadingState';
import Accessibility from '../Accessibility/Accessibility';
import ShuttleBus from '../ShuttleBus/ShuttleBus';
import searchExternalLocationsState from '../../atoms/searchExternalLocationsState';
import PropTypes from 'prop-types';
import wayfindingLocationState from '../../atoms/wayfindingLocation';
import wayfindingOriginHighlightLocationState from '../../atoms/wayfindingOriginHighlightLocationState';
import appConfigState from '../../atoms/appConfigState';
import mapsIndoorsInstanceState from '../../atoms/mapsIndoorsInstanceState';
import ShareIcon from '../../assets/share.svg?react';
import apiKeyState from '../../atoms/apiKeyState';
import kioskLocationState from '../../atoms/kioskLocationState';
import supportsUrlParametersState from '../../atoms/supportsUrlParametersState';
import currentVenueNameState from '../../atoms/currentVenueNameState';
import initialVenueNameState from '../../atoms/initialVenueNameState';
import notificationMessageState from '../../atoms/notificationMessageState';
import useMediaQuery from '../../hooks/useMediaQuery';
import {
    buildRouteShareUrl,
    shareRouteResults,
    shareRouteWithFallback
} from './shareRouteHelpers';

const searchFieldIdentifiers = {
    TO: 'TO',
    FROM: 'FROM'
};

// The embedding context is fixed for the lifetime of this document; changing
// from framed to top-level requires navigation/reload, so no React state is needed.
const isEmbedded = (() => {
    try {
        return window.self !== window.top;
    } catch {
        return true;
    }
})();

const externalLocationIcon = 'data:image/svg+xml,%3Csvg width=\'10\' height=\'10\' viewBox=\'0 0 14 20\' fill=\'none\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cpath d=\'M7 0C3.13 0 0 3.13 0 7C0 12.25 7 20 7 20C7 20 14 12.25 14 7C14 3.13 10.87 0 7 0ZM7 9.5C5.62 9.5 4.5 8.38 4.5 7C4.5 5.62 5.62 4.5 7 4.5C8.38 4.5 9.5 5.62 9.5 7C9.5 8.38 8.38 9.5 7 9.5Z\' fill=\'black\' fill-opacity=\'0.88\'/%3E%3C/svg%3E%0A'

Wayfinding.propTypes = {
    onStartDirections: PropTypes.func.isRequired,
    onBack: PropTypes.func.isRequired,
    directionsToLocation: PropTypes.object,
    directionsFromLocation: PropTypes.object,
    onSetSize: PropTypes.func,
    isActive: PropTypes.bool
};

/**
 * Show the wayfinding view.
 *
 * @param {Object} props
 * @param {function} props.onStartDirections - Function that is run when the user navigates to the directions page.
 * @param {function} props.onBack - Function that is run when the user navigates to the previous page.
 * @param {object} props.directionsToLocation - Optional location to navigate to.
 * @param {object} [props.directionsFromLocation] - Optional location to navigate from. If omitted, the user has to choose in the search field.
 * @param {function} props.onSetSize - Callback that is fired when the component has loaded.
 * @param {boolean} [props.isActive] - If the component is currently active
 *
 * @returns
 */
function Wayfinding({ onStartDirections, onBack, directionsToLocation, directionsFromLocation, onSetSize, isActive }) {

    const { t } = useTranslation();

    const wayfindingRef = useRef();

    /** Referencing the accessibility details DOM element */
    const detailsRef = useRef();

    const toFieldRef = useRef();
    const fromFieldRef = useRef();
    const sharingInProgressRef = useRef(false);

    const directionsService = useAtomValue(directionsServiceState);
    const userPosition = useAtomValue(userPositionState);
    const currentLocation = useAtomValue(currentLocationState);
    const selectedMapType = useAtomValue(mapTypeState);
    const primaryColor = useAtomValue(primaryColorState);
    const [wayfindingLocation, setWayfindingLocation] = useAtom(wayfindingLocationState);
    const [wayfindingOriginHighlightLocation, setWayfindingOriginHighlightLocation] = useAtom(wayfindingOriginHighlightLocationState);

    const [activeSearchField, setActiveSearchField] = useState();
    const [isSharing, setIsSharing] = useState(false);

    /** Indicate if a route has been found */
    const setHasFoundRoute = useSetAtom(hasFoundRouteState);

    /** Indicate if search results have been found */
    const [hasSearchResults, setHasSearchResults] = useState(true);

    /** Indicate if the search has been triggered */
    const [searchTriggered, setSearchTriggered] = useState(false);

    /** Holds search results given from a search field */
    const [searchResults, setSearchResults] = useState([]);

    const [destinationLocation, setDestinationLocation] = useState();
    const [originLocation, setOriginLocation] = useState();

    const accessibilityOn = useAtomValue(accessibilityOnState);
    const directionsLoading = useAtomValue(directionsLoadingState);

    const [hasGooglePlaces, setHasGooglePlaces] = useState(false);

    const [travelMode, setTravelMode] = useAtom(travelModeState);

    /** Indicate if the option to choose My Position should be shown */
    const [showMyPositionOption, setShowMyPositionOption] = useState(false);

    const mapboxAccessToken = useAtomValue(mapboxAccessTokenState);

    const distanceUnitSystem = useAtomValue(distanceUnitSystemSelector);

    const [totalDistance, totalTime, hasFoundRoute, areDirectionsReady] = useDirectionsInfo(originLocation, destinationLocation, directionsService, travelMode, accessibilityOn)

    const searchExternalLocations = useAtomValue(searchExternalLocationsState);

    const appConfig = useAtomValue(appConfigState);
    const mapsIndoorsInstance = useAtomValue(mapsIndoorsInstanceState);
    const apiKey = useAtomValue(apiKeyState);
    const kioskLocation = useAtomValue(kioskLocationState);
    const supportsUrlParameters = useAtomValue(supportsUrlParametersState);
    const currentVenueName = useAtomValue(currentVenueNameState);
    const initialVenueName = useAtomValue(initialVenueNameState);
    const setNotificationMessage = useSetAtom(notificationMessageState);

    // API availability checks only. Framed embeds are gated separately because
    // browser Permissions Policy can still block share/copy at call time.
    const canShare = typeof navigator.share === 'function';
    const canCopy = typeof navigator.clipboard?.writeText === 'function';

    // Pointer-type heuristic for choosing between the native share sheet and
    // clipboard copy when both are available. Touch-primary devices (phones,
    // tablets) report `pointer: coarse` and benefit from the OS share sheet.
    // Desktops with mice/trackpads report `pointer: fine`; copy-to-clipboard
    // is the more idiomatic affordance there, even when `navigator.share`
    // exists (e.g. Chromium-based desktops like Vivaldi/Chrome/Edge).
    const prefersShareSheet = useMediaQuery('(pointer: coarse)');

    /**
     * Decorates location with data that is required for wayfinding to work.
     * Specifically, adds geometry to a google_places location.
     *
     * @param {object} location
     */
    function decorateLocation(location) {
        if (selectedMapType === mapTypes.Google && location.properties.type === 'google_places') {
            return addGooglePlaceGeometry(location);
        } else if (selectedMapType === mapTypes.Mapbox && location.properties.type === 'mapbox_places') {
            return addMapboxPlaceGeometry(location, mapboxAccessToken);
        } else {
            return Promise.resolve(location);
        }
    }

    /**
     * Click event handler function that sets the display text of the input field,
     * and clears out the results list.
     *
     * @param {object} location
     */
    function locationClickHandler(location) {
        if (activeSearchField === searchFieldIdentifiers.TO) {
            decorateLocation(location).then(decoratedLocation => {
                setDestinationLocation(decoratedLocation);
                toFieldRef.current?.setDisplayText(decoratedLocation.properties.name);
            }, () => setHasFoundRoute(false));
        } else if (activeSearchField === searchFieldIdentifiers.FROM) {
            decorateLocation(location).then(decoratedLocation => {
                setOriginLocation(decoratedLocation);
                fromFieldRef.current?.setDisplayText(decoratedLocation.properties.name);
            }, () => setHasFoundRoute(false));
        }
        setHasGooglePlaces(false);
        setSearchTriggered(false);
        setSearchResults([]);
        setShowMyPositionOption(false);
    }

    /**
     * Handle incoming search results from one of the search fields.
     *
     * @param {array} results
     * @param {string} searchFieldIdentifier
     */
    function searchResultsReceived(results, searchFieldIdentifier) {
        setActiveSearchField(searchFieldIdentifier);
        setHasFoundRoute(true);
        if (results.length === 0) {
            setHasSearchResults(false);
            setHasGooglePlaces(false);
            setSearchResults([]);
        } else {
            setHasSearchResults(true);
            setSearchResults(results);
            const resultsHaveGooglePlaces = results.filter(result => result.properties.type === 'google_places').length > 0;
            setHasGooglePlaces(resultsHaveGooglePlaces);
            setSize(snapPoints.MAX);
        }
    }

    /**
     * Communicate size change to parent component.
     * @param {number} size
     */
    function setSize(size) {
        if (typeof onSetSize === 'function') {
            onSetSize(size);
        }
    }

    /**
     * Set the user's current position as the selected field.
     *
     * This is done by having a GeoJSON Feature with geometry corresponding to
     * the user's position.
     */
    function selectMyPosition() {
        const myPositionLocation = generateMyPositionLocation(userPosition);

        if (activeSearchField === searchFieldIdentifiers.TO) {
            toFieldRef.current?.setDisplayText(myPositionLocation.properties.name);
            setDestinationLocation(myPositionLocation);
        } else if (activeSearchField === searchFieldIdentifiers.FROM) {
            fromFieldRef.current?.setDisplayText(myPositionLocation.properties.name);
            setOriginLocation(myPositionLocation);
        }
        setSearchResults([]);
        setHasFoundRoute(true);
        setHasSearchResults(true);
        setHasGooglePlaces(false);
        setSearchTriggered(false);
        setShowMyPositionOption(false);
    }

    /**
     * Check if any of the fields have the 'USER_POSITION' selected.
     * The 'USER_POSITION' option should only be available for one search field at a time.
     */
    function showMyPositionOptionButton(searchFieldIdentifier) {
        if (originLocation?.id === 'USER_POSITION' && searchFieldIdentifier === searchFieldIdentifiers.TO) {
            setShowMyPositionOption(false);
        } else if (destinationLocation?.id === 'USER_POSITION' && searchFieldIdentifier === searchFieldIdentifiers.FROM) {
            setShowMyPositionOption(false);
        } else {
            setShowMyPositionOption(true);
        }
    }

    /**
     * Handle the value change of the input field.
     */
    function onInputChanged(searchFieldIdentifier) {
        showMyPositionOptionButton(searchFieldIdentifier)
    }

    /**
     * Handle click events on the search field.
     *
     * @param {string} searchFieldIdentifier
     */
    function onSearchClicked(searchFieldIdentifier) {
        setActiveSearchField(searchFieldIdentifier);
        triggerSearch(searchFieldIdentifier);
        setHasFoundRoute(true);
        setHasGooglePlaces(false);
        showMyPositionOptionButton(searchFieldIdentifier);

        // Don't clear selection pins here - keep destination visible until route is created
    }

    /**
     * Handle cleared events on the search field.
     *
     * @param {string} searchFieldIdentifier
     */
    function onSearchCleared(searchFieldIdentifier) {
        setShowMyPositionOption(true);
        setActiveSearchField(searchFieldIdentifier);
        resetSearchField(searchFieldIdentifier);
        setSearchResults([]);
        setHasFoundRoute(true);
        setHasGooglePlaces(false);
        setHasSearchResults(true);
    }

    /**
     * Reset the active field's display text and location.
     *
     * @param {string} searchFieldIdentifier
     */
    function resetSearchField(searchFieldIdentifier) {
        if (searchFieldIdentifier === searchFieldIdentifiers.TO) {
            setDestinationLocation();
        } else if (searchFieldIdentifier === searchFieldIdentifiers.FROM) {
            setOriginLocation();
        }
    }

    /**
     * Programatically trigger the search.
     *
     * @param {string} searchFieldIdentifier
     */
    function triggerSearch(searchFieldIdentifier) {
        if (searchFieldIdentifier === searchFieldIdentifiers.TO) {
            setSearchResults([]);
            if (toFieldRef.current?.getValue()) {
                setSearchTriggered(true)
                toFieldRef.current?.triggerSearch();
            }
        } else if (searchFieldIdentifier === searchFieldIdentifiers.FROM) {
            setSearchResults([]);
            if (fromFieldRef.current?.getValue()) {
                setSearchTriggered(true)
                fromFieldRef.current?.triggerSearch();
            }
        }
    }

    /**
     * Click handler for switching the origin and destination fields.
     */
    function switchDirectionsHandler() {
        if (destinationLocation || originLocation) {
            if (originLocation) {
                toFieldRef.current?.setDisplayText(originLocation.properties.name);
            } else {
                toFieldRef.current?.clear();
            }
            if (destinationLocation) {
                fromFieldRef.current?.setDisplayText(destinationLocation.properties.name);
            } else {
                fromFieldRef.current?.clear();
            }
            setDestinationLocation(originLocation);
            setOriginLocation(destinationLocation);
        }
    }

    /**
     * Function that handles the closing of the Wayfinding page.
     * Reset the originLocation and the display text of the input field.
     */
    function closeWayfinding() {
        setOriginLocation();
        fromFieldRef.current?.setDisplayText('');

        // Clear selection when routing dialog closes (SDK recommendation)
        if (mapsIndoorsInstance) {
            mapsIndoorsInstance.deselectLocation();
        }

        onBack();
    }

    /**
     * Trigger route search (by resetting variables).
     */
    function triggerRouteSearch() {
        setSearchResults([]);
        setSearchTriggered(false);
        setHasGooglePlaces(false);
        setShowMyPositionOption(false);
    }

    function showCopiedMessage() {
        setNotificationMessage({ text: t('Link copied'), type: 'success', sticky: false });
    }

    function showShareFailedMessage() {
        setNotificationMessage({ text: t('Could not share route'), type: 'error', sticky: false });
    }

    /**
     * Share the current route. Routes to the native share sheet on touch
     * devices (`pointer: coarse`) and to clipboard copy on pointer-fine
     * devices like desktops, even when `navigator.share` is available. Native
     * share success and cancellation stay silent; native share failures fall
     * back to clipboard copy. Clipboard copy success shows a notification, and
     * terminal failures show an error notification.
     */
    async function shareRoute() {
        if (sharingInProgressRef.current) return;

        sharingInProgressRef.current = true;
        setIsSharing(true);

        try {
            const base = `${window.location.origin}${window.location.pathname.replace(/\/$/, '')}`;
            const url = buildRouteShareUrl({
                base,
                apiKey,
                originId: originLocation.id,
                destinationId: destinationLocation.id,
                venue: currentVenueName !== initialVenueName ? currentVenueName : undefined
            });

            const originName = originLocation.properties?.name ?? '';
            const destinationName = destinationLocation.properties?.name ?? '';
            const sharePayload = {
                title: t('Share route'),
                text: originName && destinationName ? `${originName} → ${destinationName}` : undefined,
                url,
            };

            const result = await shareRouteWithFallback({
                share: navigator.share?.bind(navigator),
                clipboard: navigator.clipboard,
                prefersShareSheet,
                sharePayload,
                copyUrl: url
            });

            if (result === shareRouteResults.COPIED) {
                showCopiedMessage();
            } else if (result === shareRouteResults.FAILED) {
                showShareFailedMessage();
            }
        } finally {
            sharingInProgressRef.current = false;
            setIsSharing(false);
        }
    }

    useEffect(() => {
        return () => {
            setSearchResults([]);
            setDestinationLocation();
            setOriginLocation();
        }
    }, []);

    /*
     * React on changes on the wayfindingLocation, meaning that the user has clicked on a MapsIndoors Location on the map.
     * This Location should now be used as the origin or destination location, depending on which search field is active.
     */
    useEffect(() => {
        if (!wayfindingLocation) return;

        if (activeSearchField === searchFieldIdentifiers.FROM) {
            // If the FROM field is active, set the wayfindingLocation as the originLocation.
            fromFieldRef.current?.setDisplayText(wayfindingLocation.properties.name);
            setOriginLocation(wayfindingLocation);
        } else if (activeSearchField === searchFieldIdentifiers.TO) {
            // If the TO field is active and empty, set the wayfindingLocation as the destinationLocation.
            toFieldRef.current?.setDisplayText(wayfindingLocation.properties.name);
            setDestinationLocation(wayfindingLocation);
        } else {
            return;
        }

        triggerRouteSearch();
        setWayfindingLocation(null); // will re-trigger another run with early exit but necessary in order to be able to re-click already clicked locations on the map
    }, [wayfindingLocation]);

    /**
     * The wayfinding-origin highlight tracks the QR-code POI from ?directionsFrom.
     * Clear it once the user picks (or clears) a different origin — the FROM field
     * is no longer pointing at the highlighted POI.
     *
     * The ref guards against the initial undefined state of `originLocation`: on
     * mount, `originLocation` is undefined while `wayfindingOriginHighlightLocation`
     * is already set by the URL. The auto-fill effect below populates `originLocation`
     * a tick later. Without the ref the clear would fire on the first render and wipe
     * the highlight before the pin renders.
     */
    const originMatchedHighlightRef = useRef(false);
    useEffect(() => {
        if (!wayfindingOriginHighlightLocation) {
            originMatchedHighlightRef.current = false;
            return;
        }
        if (originLocation?.id === wayfindingOriginHighlightLocation.id) {
            originMatchedHighlightRef.current = true;
        } else if (originMatchedHighlightRef.current) {
            setWayfindingOriginHighlightLocation(null);
        }
    }, [originLocation, wayfindingOriginHighlightLocation]);

    useEffect(() => {
        let originLocationWasSet = false;

        // In case both the from and to locations are the user's position, unset the directionsToLocation. We don't want the user to be able to navigate to and from the user's position.
        if (directionsFromLocation?.id === 'USER_POSITION' && directionsToLocation?.id === 'USER_POSITION') {
            directionsToLocation = undefined; // FIXME: Antipattern. Will be fixed by global state management.
        }

        // If there is a directionsToLocation and no currentLocation (otherwise the user had actively selected something else), use that as the "to" field.
        if (directionsToLocation?.properties && !currentLocation) {
            toFieldRef.current?.setDisplayText(directionsToLocation.properties.name);
            setDestinationLocation(directionsToLocation);
        }

        // If there is a directionsFromLocation, use that as the 'from' field (if it has not been overridden). Otherwise trigger focus on search field.
        if (directionsFromLocation?.properties) {
            if (!originLocation) {
                fromFieldRef.current?.setDisplayText(directionsFromLocation.properties.name);
                setOriginLocation(directionsFromLocation);
                originLocationWasSet = true;
            }
        } else {
            setActiveSearchField(searchFieldIdentifiers.FROM);
        }

        if (isActive && !fromFieldRef.current?.getValue()) {
            if (userPosition && !originLocation && directionsToLocation?.id !== 'USER_POSITION' && !originLocationWasSet) {
                // If the user's position is known and no origin location is set, use the position as Origin.

                const myPositionLocation = generateMyPositionLocation(userPosition);
                fromFieldRef.current?.setDisplayText(myPositionLocation.properties.name);
                setOriginLocation(myPositionLocation);
                setHasFoundRoute(true);
                setHasSearchResults(true);
                setSearchResults([]);
            }
        }
    }, [isActive, directionsToLocation, directionsFromLocation]);

    /*
     * React on changes on the selected map type.
     */
    useEffect(() => {
        if (selectedMapType === mapTypes.Mapbox) {
            setHasGooglePlaces(false);
            setSearchResults(searchResults.filter(result => result.properties.type !== 'google_places'));
        }
    }, [selectedMapType]);

    /*
     * When current location is set, make sure to set that as the destination.
     */
    useEffect(() => {
        if (currentLocation) {
            setDestinationLocation(currentLocation);
            toFieldRef.current?.setDisplayText(currentLocation.properties.name);
        }
    }, [currentLocation]);

    const showRouteDetails = !searchTriggered && !showMyPositionOption && !hasGooglePlaces && originLocation && destinationLocation;

    return (
        <div className="wayfinding" ref={wayfindingRef}>
            <div className="wayfinding__directions">
                <h2 className="wayfinding__title">{t('Directions')}</h2>
                <button className="wayfinding__close"
                    onClick={() => closeWayfinding()}
                    aria-label={t('Close')}>
                    <CloseIcon />
                </button>
                <fieldset className="wayfinding__locations">
                    <legend className="wayfinding__sr-only">{t('Route')}</legend>
                    <label className="wayfinding__label">
                        <span>{t('Choose departure')}</span>
                        <SearchField
                            ref={fromFieldRef}
                            mapsindoors={true}
                            google={selectedMapType === mapTypes.Google && searchExternalLocations}
                            mapbox={selectedMapType === mapTypes.Mapbox && searchExternalLocations}
                            placeholder={t('Choose departure')}
                            results={locations => searchResultsReceived(locations, searchFieldIdentifiers.FROM)}
                            clicked={() => onSearchClicked(searchFieldIdentifiers.FROM)}
                            cleared={() => onSearchCleared(searchFieldIdentifiers.FROM)}
                            changed={() => onInputChanged(searchFieldIdentifiers.FROM)}
                        />
                    </label>
                    <button onClick={() => switchDirectionsHandler()}
                        aria-label={t('Switch')}
                        className="wayfinding__switch">
                        <SwitchIcon />
                    </button>
                    <label className="wayfinding__label">
                        <span>{t('Choose destination')}</span>
                        <SearchField
                            ref={toFieldRef}
                            mapsindoors={true}
                            google={selectedMapType === mapTypes.Google && searchExternalLocations}
                            mapbox={selectedMapType === mapTypes.Mapbox && searchExternalLocations}
                            placeholder={t('Choose destination')}
                            results={locations => searchResultsReceived(locations, searchFieldIdentifiers.TO)}
                            clicked={() => onSearchClicked(searchFieldIdentifiers.TO)}
                            cleared={() => onSearchCleared(searchFieldIdentifiers.TO)}
                            changed={() => onInputChanged(searchFieldIdentifiers.TO)}
                        />
                    </label>
                </fieldset>
            </div>
            {!hasFoundRoute && !showRouteDetails && <p className="wayfinding__error" role="status" aria-live="polite">{t('No route found')}</p>}
            {!hasSearchResults && !showMyPositionOption && <p className="wayfinding__error" role="status" aria-live="polite">{t('Nothing was found')}</p>}
            {userPosition && showMyPositionOption && <button type="button" className="wayfinding__use-current-position" onClick={() => selectMyPosition()}>
                <CompassArrow />
                {t('My position')}
            </button>}
            {searchResults.length > 0 &&
                <div className="wayfinding__scrollable">
                    <div className="wayfinding__results">
                        <div role="list" className="wayfinding__results-list">
                            {searchResults.map(location =>
                                <ListItemLocation
                                    key={location.id}
                                    icon={(location.properties.type === 'google_places' || location.properties.type === 'mapbox_places') ? externalLocationIcon : undefined}
                                    location={location}
                                    locationClicked={e => locationClickHandler(e)}
                                    disableHover={true} />
                            )}
                        </div>
                        {hasGooglePlaces && <img className="wayfinding__google" alt="Powered by Google" src={GooglePlaces} />}
                    </div>
                </div>}
            {showRouteDetails && <div className={'wayfinding__details'} ref={detailsRef}>
                {directionsLoading &&
                    <div className="wayfinding__loading" role="status" aria-live="polite">
                        <mi-spinner></mi-spinner>
                        <span className="wayfinding__sr-only">{t('Updating route')}</span>
                    </div>
                }
                <div className="wayfinding__settings">
                    <div className="wayfinding__toggles">
                        <Accessibility />
                        {appConfig?.appSettings?.includeTransitSelection === 'true' && <ShuttleBus />}
                    </div>
                    <div className="wayfinding__travel">
                        {appConfig?.appSettings?.includeTravelModeSelection !== 'false' && <Dropdown selectionChanged={travelMode => setTravelMode(travelMode[0].value)}>
                            <mi-dropdown-item selected value={travelModes.WALKING}>
                                <WalkIcon></WalkIcon>
                                {t('Walk')}
                            </mi-dropdown-item>
                            <mi-dropdown-item value={travelModes.DRIVING}>
                                <DriveIcon></DriveIcon>
                                {t('Drive')}
                            </mi-dropdown-item>
                            <mi-dropdown-item value={travelModes.BICYCLING}>
                                <BikeIcon></BikeIcon>
                                {t('Bike')}
                            </mi-dropdown-item>
                        </Dropdown>}
                        {!isEmbedded
                            && !kioskLocation
                            && supportsUrlParameters
                            && (canShare || canCopy)
                            && appConfig?.appSettings?.enableWayfindingShareButton === 'true'
                            && (
                            <button
                                className="wayfinding__share"
                                onClick={() => shareRoute()}
                                disabled={isSharing}
                                aria-label={t('Share route')}
                            >
                                <ShareIcon />
                            </button>
                        )}
                    </div>
                </div>
                {hasFoundRoute ?
                <>
                <hr></hr>
                <div className="wayfinding__info" role="status" aria-live="polite" aria-atomic="true">
                    <div className="wayfinding__distance">
                        {travelMode === travelModes.WALKING && <WalkingIcon />}
                        {travelMode === travelModes.DRIVING && <DriveIcon />}
                        {travelMode === travelModes.BICYCLING && <BikeIcon />}
                        <div>{t('Distance')}:</div>
                        <div className="wayfinding__meters">{totalDistance && areDirectionsReady && <mi-distance unit={distanceUnitSystem} meters={totalDistance} />}</div>
                    </div>
                    <div className="wayfinding__time">
                        <ClockIcon />
                        <div>{t('Estimated time')}:</div>
                        <div className="wayfinding__minutes">{totalTime && areDirectionsReady && <mi-time translations={JSON.stringify({ days: t('d'), hours: t('h'), minutes: t('min') })} seconds={totalTime} />}</div>
                    </div>
                </div>
                <button className="wayfinding__button" style={{ background: primaryColor }} onClick={() => onStartDirections()} disabled={!areDirectionsReady}>
                    {t('Go!')}
                </button>
                </>
                : !directionsLoading && <p className="wayfinding__error" role="status" aria-live="polite">{t('No route found')}</p>}
            </div>}
        </div>
    )
}

export default Wayfinding;
