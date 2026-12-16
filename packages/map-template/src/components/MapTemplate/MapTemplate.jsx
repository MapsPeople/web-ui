import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useState } from 'react';
import { useAtom, useAtomValue, useSetAtom, useStore } from 'jotai';
import { defineCustomElements } from '@mapsindoors/components/dist/components/index.js';
import i18n from 'i18next';
import initI18n from '../../i18n/initialize.js';
import './MapTemplate.scss';
import { mapClickActions } from '../../constants/mapClickActions.js';
import { mapTypes } from '../../constants/mapTypes';
import MapWrapper from '../MapWrapper/MapWrapper';
import SplashScreenContainer from '../SplashScreen/SplashScreenContainer';
import VenueSelector from '../VenueSelector/VenueSelector';
import BottomSheet from '../BottomSheet/BottomSheet';
import apiKeyState from '../../atoms/apiKeyState';
import gmApiKeyState from '../../atoms/gmApiKeyState';
import isMapReadyState from '../../atoms/isMapReadyState.js';
import currentLocationState from '../../atoms/currentLocationState';
import tileStyleState from '../../atoms/tileStyleState';
import categoriesState from '../../atoms/categoriesState';
import venuesInSolutionState from '../../atoms/venuesInSolutionState';
import venueListState from '../../atoms/venueListState';
import solutionState from '../../atoms/solutionState.js';
import { useAppHistory } from '../../hooks/useAppHistory';
import { useReset } from '../../hooks/useReset.js';
import Sidebar from '../Sidebar/Sidebar';
import useLocationForWayfinding from '../../hooks/useLocationForWayfinding';
import locationIdState from '../../atoms/locationIdState';
import mapboxAccessTokenState from '../../atoms/mapboxAccessTokenState';
import filteredLocationsState from '../../atoms/filteredLocationsState';
import filteredLocationsByExternalIDState from '../../atoms/filteredLocationsByExternalIDState';
import mapResetState from '../../atoms/mapResetState';
import kioskOriginLocationIdState from '../../atoms/kioskOriginLocationIdState.js';
import startZoomLevelState from '../../atoms/startZoomLevelState';
import floorState from '../../atoms/floorState';
import directionsFromState from '../../atoms/directionsFromState';
import primaryColorState from '../../atoms/primaryColorState';
import logoState from '../../atoms/logoState';
import gmMapIdState from '../../atoms/gmMapIdState';
import bearingState from '../../atoms/bearingState';
import pitchState from '../../atoms/pitchState';
import mapsIndoorsInstanceState from '../../atoms/mapsIndoorsInstanceState';
import languageState from '../../atoms/languageState.js';
import Notification from '../WebComponentWrappers/Notification/Notification.jsx';
import kioskLocationState from '../../atoms/kioskLocationState';
import timeoutState from '../../atoms/timoutState.js';
import { useInactive } from '../../hooks/useInactive.js';
import qrCodeLinkState from '../../atoms/qrCodeLinkState.js';
import QRCodeDialog from '../QRCodeDialog/QRCodeDialog';
import supportsUrlParametersState from '../../atoms/supportsUrlParametersState';
import useKeyboardState from '../../atoms/useKeyboardState';
import { useIsDesktop } from '../../hooks/useIsDesktop.js';
import miTransitionLevelState from '../../atoms/miTransitionLevelState.js';
import selectedCategoryState from '../../atoms/selectedCategoryState.js';
import LegendDialog from '../LegendDialog/LegendDialog.jsx';
import isLegendDialogVisibleState from '../../atoms/isLegendDialogVisibleState.js';
import searchAllVenuesState from '../../atoms/searchAllVenues.js';
import maxBoundsState from '../../atoms/maxBoundsState.js';
import mapTypeState from '../../atoms/mapTypeState';
import categoryState from '../../atoms/categoryState.js';
import hideNonMatchesState from '../../atoms/hideNonMatchesState.js';
import appConfigState from '../../atoms/appConfigState.js';
import { useCurrentVenue } from '../../hooks/useCurrentVenue.js';
import { useSyncToLocationContext } from '../../hooks/useSyncToLocationContext.js';
import showExternalIDsState from '../../atoms/showExternalIDsState.js'
import showRoadNamesState from '../../atoms/showRoadNamesState.js';
import searchExternalLocationsState from '../../atoms/searchExternalLocationsState.js';
import wayfindingLocationState from '../../atoms/wayfindingLocation.js';
import wayfindingOriginHighlightLocationState from '../../atoms/wayfindingOriginHighlightLocationState.js';
import isNullOrUndefined from '../../helpers/isNullOrUndefined.js';
import getMaxBounds, { isInsideMaxBounds } from '../../helpers/GetMaxBounds.js';
import centerState from '../../atoms/centerState.js';
import PropTypes from 'prop-types';
import { ZoomLevelValues } from '../../constants/zoomLevelValues.js';
import { useOnRouteFinished } from '../../hooks/useOnRouteFinished.js';
import notificationMessageState from '../../atoms/notificationMessageState.js';
import { GeminiProvider } from '../../providers/GeminiProvider';
import ChatButton from '../ChatButton/ChatButton';
import RoleSelector from '../RoleSelector/RoleSelector';
import { useIsKioskContext } from '../../hooks/useIsKioskContext.js';
import { useKioskReload } from '../../hooks/useKioskReload.js';
import { useMapsPeopleLogoLink } from '../../hooks/useMapsPeopleLogoLink.js';
import { syncAnalyticsViewVariant } from '../../helpers/syncAnalyticsViewVariant.js';

// Define the Custom Elements from our components package.
defineCustomElements();

MapTemplate.propTypes = {
    apiKey: PropTypes.string.isRequired,
    gmApiKey: PropTypes.string,
    mapboxAccessToken: PropTypes.string,
    venue: PropTypes.string,
    locationId: PropTypes.string,
    primaryColor: PropTypes.string,
    logo: PropTypes.string,
    appUserRoles: PropTypes.arrayOf(PropTypes.string),
    directionsFrom: PropTypes.string,
    directionsTo: PropTypes.string,
    externalIDs: PropTypes.arrayOf(PropTypes.string),
    tileStyle: PropTypes.string,
    startZoomLevel: PropTypes.number,
    floor: PropTypes.number,
    bearing: PropTypes.number,
    pitch: PropTypes.number,
    gmMapId: PropTypes.string,
    useMapProviderModule: PropTypes.bool,
    kioskOriginLocationId: PropTypes.string,
    language: PropTypes.string,
    timeout: PropTypes.number,
    useKeyboard: PropTypes.bool,
    miTransitionLevel: PropTypes.number,
    category: PropTypes.string,
    searchAllVenues: PropTypes.bool,
    hideNonMatches: PropTypes.bool,
    showExternalIDs: PropTypes.bool,
    showRoadNames: PropTypes.bool,
    searchExternalLocations: PropTypes.bool,
    supportsUrlParameters: PropTypes.bool,
    center: PropTypes.string,
    useAppTitle: PropTypes.bool,
    showMapMarkers: PropTypes.bool,
    mapboxMapStyle: PropTypes.string,
    devicePosition: PropTypes.object,
    enableKioskFullReload: PropTypes.bool,
    kioskReloadTime: PropTypes.number,
    maxBounds: PropTypes.string
};

/**
 *
 * @param {Object} props
 * @param {string} props.apiKey - MapsIndoors API key or solution alias.
 * @param {string} [props.gmApiKey] - Google Maps API key if you want to show a Google Maps map. Can also be set in the MapsIndoors App Config as "gmKey" under "appSettings".
 * @param {string} [props.mapboxAccessToken] - Mapbox Access Token if you want to show a Mapbox map. Can also be set in the MapsIndoors App Config "mapboxAccessToken" under "appSettings".
 * @param {string} [props.venue] - If you want the map to show a specific Venue, provide the Venue name here.
 * @param {string} [props.locationId] - If you want the map to show a specific Location, provide the Location ID here.
 * @param {string} [props.primaryColor] - If you want the splash screen to have a custom primary color, provide the value here.
 * @param {string} [props.logo] - If you want the splash screen to have a custom logo, provide the image path or address here.
 * @param {array} [props.appUserRoles] - If you want the map to behave differently for specific users, set one or more app user roles here.
 * @param {string} [props.directionsFrom] - If you want to show directions instantly, provide a MapsIndoors Location ID or the string "USER_POSITION" here to be used as the origin.
 * @param {string} [props.directionsTo] - If you want to show directions instantly, provide a MapsIndoors Location ID or the string "USER_POSITION" here to be used as the destination.
 * @param {array} [props.externalIDs] - Filter locations shown on the map based on the external IDs.
 * @param {string} [props.tileStyle] - Tile style name to change the interface of the map.
 * @param {number} [props.startZoomLevel] - The initial zoom level of the map.
 * @param {number} [props.floor] - The floor index to show when the map loads. Ignored if locationId, kioskOriginLocationId or directionsFrom is set.
 * @param {number} [props.bearing] - The bearing of the map as a number. Not recommended for Google Maps with 2D Models.
 * @param {number} [props.pitch] - The pitch of the map as a number. Not recommended for Google Maps with 2D Models.
 * @param {string} [props.gmMapId] - The Google Maps Map ID associated with a specific map style or feature.
 * @param {boolean} [props.useMapProviderModule] - Set to true if the Map Template should take MapsIndoors solution modules into consideration when determining what map type to use.
 * @param {string} [props.kioskOriginLocationId] - If running the Map Template as a kiosk (upcoming feature), provide the Location ID that represents the location of the kiosk.
 * @param {string} [props.language] - The language to show textual content in. Accepts full BCP-47 IETF language tags; the value is forwarded as-is to `window.mapsindoors.MapsIndoors.setLanguage`. Supported values: "en" (English), "da" (Danish), "de" (German), "fr" (French), "it" (Italian), "es" (Spanish), "nl" (Dutch), "zh-Hans" (Chinese Simplified), "zh-Hant" (Chinese Traditional). Legacy tags `zh`, `zh-CN`, `zh-TW` are accepted and normalized by the SDK to `zh-Hans` / `zh-Hant`. If the prop is not set, the language of the browser will be used (falling back to English when unsupported).
 * @param {boolean} [props.supportsUrlParameters] - Set to true if you want to support URL Parameters to configure the Map Template.
 * @param {boolean} [props.useKeyboard] - If running the Map Template as a kiosk, set this prop to true and it will prompt a keyboard.
 * @param {number} [props.timeout] - Optional inactivity timeout in seconds. Resets the map and UI in either layout and ends the visit on shared displays.
 * @param {number} [props.miTransitionLevel] - The zoom level on which to transition from Mapbox to MapsIndoors data. Default value is 17. This feature is only available for Mapbox.
 * @param {boolean} [props.searchAllVenues] - If you want to perform search across all venues in the solution.
 * @param {boolean} [props.hideNonMatches] - Determine whether the locations on the map should be filtered (only show the matched locations and hide the rest) or highlighted (show all locations and highlight the matched ones with a red dot by default). If set to true, the locations will be filtered.
 * @param {boolean} [props.showRoadNames] - A boolean parameter that dictates whether Mapbox road names should be shown. By default, Mapbox road names are hidden when MapsIndoors data is shown. It is dictated by `mi-transition-level` which default value is 17.
 * @param {boolean} [props.showExternalIDs] - Determine whether the location details on the map should have an external ID visible. The default value is set to false.
 * @param {boolean} [props.searchExternalLocations] - If you want to perform search for external locations in the Wayfinding mode. If set to true, Mapbox/Google places will be displayed depending on the Map Provider you are using. If set to false, the results returned will only be MapsIndoors results. The default is true.
 * @param {string} [props.center] - Specifies the coordinates where the map should load, represented as longitude and latitude values separated by a comma. If the specified coordinates intersect with a Venue, that Venue will be set as the current Venue.
 * @param {boolean} [props.useAppTitle] - Specifies if the Map Template should set the document title as defined in the App Config. The default value is set to false.
 * @param {boolean} [props.showMapMarkers] - Specifies if the Map Template should show the base map providers Map Markers. The default value is set to true.
 * @param {string} [props.mapboxMapStyle] - Specifies the Mapbox Map Style to use. The default value is set to "mapbox://styles/mapbox/standard".
 * @param {boolean} [props.enableKioskFullReload] - If true, the page will fully reload after a period of inactivity in kiosk mode. Can also be set in the MapsIndoors App Config as "enableKioskFullReload" under "appSettings".
 * @param {number} [props.kioskReloadTime] - Number of seconds of inactivity before a full page reload is triggered in kiosk mode. Defaults to 600 (10 minutes). Can also be set in the MapsIndoors App Config as "kioskReloadTime" under "appSettings".
 * @param {string} [props.maxBounds] - Keeps the map inside an area: the user can't pan or zoom out beyond it. Given as "west,south,east,north" (longitude, latitude, longitude, latitude). Also shows the map flat instead of as a globe. This feature is only available for Mapbox.
 */
function MapTemplate({ apiKey, gmApiKey, mapboxAccessToken, venue, locationId, primaryColor, logo, appUserRoles, directionsFrom, directionsTo, externalIDs, tileStyle, startZoomLevel, floor, bearing, pitch, gmMapId, useMapProviderModule, kioskOriginLocationId, language, supportsUrlParameters, useKeyboard, timeout, miTransitionLevel, category, searchAllVenues, hideNonMatches, showRoadNames, showExternalIDs, searchExternalLocations, center, useAppTitle, showMapMarkers, mapboxMapStyle, devicePosition, enableKioskFullReload, kioskReloadTime, maxBounds }) {

    const [userSelectedLanguage, setUserSelectedLanguage] = useState(false);
    const [mapOptions, setMapOptions] = useState({ brandingColor: primaryColor });
    const setApiKey = useSetAtom(apiKeyState);
    const setGmApiKey = useSetAtom(gmApiKeyState);
    const setMapboxAccessToken = useSetAtom(mapboxAccessTokenState);
    const [isMapReady, setMapReady] = useAtom(isMapReadyState);
    const setVenuesInSolution = useSetAtom(venuesInSolutionState);
    const [venueList, setVenueList] = useAtom(venueListState);
    const [currentLocation, setCurrentLocation] = useAtom(currentLocationState);
    const categories = useAtomValue(categoriesState);
    const setLocationId = useSetAtom(locationIdState);
    const [color, setPrimaryColor] = useAtom(primaryColorState);
    const setLogo = useSetAtom(logoState);
    const setGmMapId = useSetAtom(gmMapIdState);
    const mapsIndoorsInstance = useAtomValue(mapsIndoorsInstanceState);
    const [currentLanguage, setCurrentLanguage] = useAtom(languageState);
    const setKioskLocation = useSetAtom(kioskLocationState);
    const setKioskOriginLocationId = useSetAtom(kioskOriginLocationIdState);
    const setTimeoutValue = useSetAtom(timeoutState);
    const resetChat = useRef();
    const mapReset = useAtomValue(mapResetState);
    const resetMapRef = useRef();
    const resetMap = useCallback(() => resetMapRef.current?.(), []);
    useInactive(resetMap);
    const [kioskFullReloadEnabled, setKioskFullReloadEnabled] = useState(false); // Resolved from enableKioskFullReload prop or appConfig.appSettings.enableKioskFullReload
    const [kioskFullReloadTime, setKioskFullReloadTime] = useState(undefined); // Resolved from kioskReloadTime prop or appConfig.appSettings.kioskReloadTime (seconds, default 600)
    useKioskReload(Boolean(kioskOriginLocationId) && kioskFullReloadEnabled, kioskFullReloadTime, resetMap); // Triggers window.location.reload() after inactivity in kiosk mode
    const setSupportsUrlParameters = useSetAtom(supportsUrlParametersState);
    const setUseKeyboard = useSetAtom(useKeyboardState);
    const setMiTransitionLevel = useSetAtom(miTransitionLevelState);
    const setSelectedCategory = useSetAtom(selectedCategoryState);
    const setSearchAllVenues = useSetAtom(searchAllVenuesState);
    const store = useStore();
    const setMaxBounds = useSetAtom(maxBoundsState);
    const mapType = useAtomValue(mapTypeState);
    const parsedMaxBounds = useMemo(() => getMaxBounds(maxBounds), [maxBounds]);
    const activeMaxBounds = mapType === mapTypes.Mapbox ? parsedMaxBounds : undefined;
    const setCategory = useSetAtom(categoryState);
    const setHideNonMatches = useSetAtom(hideNonMatchesState);
    const setshowExternalIDs = useSetAtom(showExternalIDsState);
    const setShowRoadNames = useSetAtom(showRoadNamesState);
    const setSearchExternalLocations = useSetAtom(searchExternalLocationsState);
    const setCenter = useSetAtom(centerState);
    const [viewModeSwitchVisible, setViewModeSwitchVisible] = useState();
    const mapClickActionRef = useRef();
    const setWayfindingLocation = useSetAtom(wayfindingLocationState);
    const [wayfindingOriginHighlightLocation, setWayfindingOriginHighlightLocation] = useAtom(wayfindingOriginHighlightLocationState);
    const qrCodeLink = useAtomValue(qrCodeLinkState);

    const [showVenueSelector, setShowVenueSelector] = useState(true);
    const [showPositionControl, setShowPositionControl] = useState(true);

    const directionsFromLocation = useLocationForWayfinding(directionsFrom);
    const directionsToLocation = useLocationForWayfinding(directionsTo);

    const [isMapPositionInvestigating, setIsMapPositionInvestigating] = useState(false);

    // The filtered locations by external id, if present.
    const setFilteredLocationsByExternalID = useSetAtom(filteredLocationsByExternalIDState);

    // The filtered locations that the user sets when selecting a category/location.
    const [filteredLocations, setFilteredLocations] = useAtom(filteredLocationsState);

    // A saved filter can itself be undefined when external IDs supply the highlights.
    const savedSearchFilter = useRef();

    const [appConfig, setAppConfig] = useAtom(appConfigState);
    const setSolution = useSetAtom(solutionState);

    const setTileStyle = useSetAtom(tileStyleState);
    const setStartZoomLevel = useSetAtom(startZoomLevelState);
    const setFloor = useSetAtom(floorState);
    const setDirectionsFrom = useSetAtom(directionsFromState);

    const setBearing = useSetAtom(bearingState);
    const setPitch = useSetAtom(pitchState);

    const isDesktop = useIsDesktop();
    const resetState = useReset();
    const [pushAppView, goBack, currentAppView, currentAppViewPayload, appStates, resetAppHistory] = useAppHistory();

    // Indicate if the MapsIndoors JavaScript SDK is available.
    const [mapsindoorsSDKAvailable, setMapsindoorsSDKAvailable] = useState(false);

    const showLegendDialog = useAtomValue(isLegendDialogVisibleState);

    // The reset count is used to add a new key to the sidebar or bottomsheet, forcing it to re-render from scratch when resetting the Map Template.
    const [resetCount, setResetCount] = useState(0);

    const [setCurrentVenueName, updateCategories] = useCurrentVenue();

    const finishRoute = useOnRouteFinished();
    const setErrorMessage = useSetAtom(notificationMessageState);

    const isKiosk = useIsKioskContext();
    useMapsPeopleLogoLink(!isKiosk, mapsIndoorsInstance);
    const disableRightClick = isKiosk && (appConfig?.appSettings?.disableRightClick === true || appConfig?.appSettings?.disableRightClick === 'true');

    /**
     * When ?directionsFrom resolves to a real Location AND there is no ?directionsTo
     * AND the value isn't the USER_POSITION magic string, expose it as the wayfinding
     * origin to highlight on initial load (zoom + selectLocation pin).
     */
    useEffect(() => {
        const eligible = directionsFromLocation
            && directionsFromLocation !== 'USER_POSITION_PENDING'
            && !directionsTo
            && directionsFrom !== 'USER_POSITION';
        setWayfindingOriginHighlightLocation(eligible ? directionsFromLocation : null);
    }, [directionsFromLocation, directionsTo, directionsFrom]);

    /**
     * Centre the SDK's Venue/Building/Floor on the directionsFrom origin so the map AND the floor
     * selector land on it — the origin may live in a non-default Venue/Building. 
     */
    useSyncToLocationContext(wayfindingOriginHighlightLocation, setCurrentVenueName);

    /**
     * Ensure that MapsIndoors Web SDK is available.
     *
     * @returns {Promise}
     */
    function initializeMapsIndoorsSDK() {
        return new Promise((resolve) => {
            if (window.mapsindoors !== undefined) {
                return resolve();
            }

            const miSdkApiTag = document.createElement('script');
            miSdkApiTag.setAttribute('type', 'text/javascript');
            // Keep the root index.html on the same version / integrity, and dev-shell/index.html on the same version
            // with the dev SDK's integrity (sdk/dev/<version>/sri-hash.txt). scripts/check-sdk-version.sh checks both.
            miSdkApiTag.setAttribute('src', 'https://app.mapsindoors.com/mapsindoors/js/sdk/4.63.0/mapsindoors-4.63.0.js.gz');
            miSdkApiTag.setAttribute('integrity', 'sha384-3hCndGc9NR0/7CFXt5LMdBHkj7E74dVw7Qy35LfFPL5yozzvEZZyno/2rRazxDnx');
            miSdkApiTag.setAttribute('crossorigin', 'anonymous');
            document.body.appendChild(miSdkApiTag);
            miSdkApiTag.onload = () => {
                resolve();
            }
        });
    }

    // On initial load, set currentLanguage from URL prop or appConfig if not already set by user.
    // This allows user selection to always take precedence after first interaction.
    // Note: On reload, language will revert to URL or appConfig unless user selects again.
    useEffect(() => {
        if (!currentLanguage) {
            if (language) {
                setCurrentLanguage(language);
            } else if (appConfig?.appSettings?.language) {
                setCurrentLanguage(appConfig.appSettings.language);
            }
        }
    }, [language, appConfig, currentLanguage, setCurrentLanguage]);

    // Stop pending map work when the host changes mode and replaces the store.
    useLayoutEffect(() => () => {
        resetMapRef.current = null;
        store.set(mapResetState, value => value + 1);
    }, [store]);

    // Reset in the event handler, even if input arrives in the same render batch.
    useLayoutEffect(() => {
        resetMapRef.current = () => {
            store.set(mapResetState, value => value + 1);
            savedSearchFilter.current = undefined;
            resetAppHistory(Boolean(kioskOriginLocationId));
            if (kioskOriginLocationId) resetChat.current?.();
            setFilteredLocations([]);
            resetState();
            setWayfindingLocation(null);
            setSelectedCategory(null);
            setResetCount(count => count + 1);
        };
    });

    /**
     * Wait for the MapsIndoors JS SDK to be initialized, then set the mapsindoorsSDKAvailable state to true.
     */
    useEffect(() => {
        initializeMapsIndoorsSDK().then(() => {
            // Set viewVariant before any SDK service calls so bootstrap analytics
            // (SDK_LOADED, MAPSINDOORS_INSTANTIATED, MAP_INSTANTIATED) are tagged correctly.
            syncAnalyticsViewVariant(kioskOriginLocationId, isDesktop);
            setMapsindoorsSDKAvailable(true);
        });
    }, []);

    /*
     * React on changes in the currentLanguage (from Jotai).
     * If it is undefined, try to use the browser language. It will fall back to English if the language is not supported.
     */
    useEffect(() => {
        if (mapsindoorsSDKAvailable) {
            // Sets language to use. Priority: currentLanguage -> language prop -> App Config -> browser's default language.
            const languageToUse = currentLanguage ?? language ?? appConfig?.appSettings?.language ?? navigator.language;

            // Set the language on the MapsIndoors SDK in order to get eg. Mapbox and Google directions in that language.
            window.mapsindoors.MapsIndoors.setLanguage(languageToUse);

            // Refetch categories, venues and the current location so their data renders in the new language.
            // `setLanguage` updates `config.language` synchronously so subsequent SDK requests pick up the new `lr`.
            if (categories.length > 0) {
                updateCategories();
            }

            if (venueList.length > 0) {
                window.mapsindoors.services.VenuesService.getVenueList().then(venueListResult => {
                    if (store.get(mapResetState) !== mapReset) return;
                    const augmented = venueListResult.map(venue => ({
                        ...venue,
                        image: appConfig.venueImages?.[venue.name.toLowerCase()]
                    }));
                    setVenueList(augmented);
                    // Clear full venue objects so they are re-fetched on demand in the new language
                    setVenuesInSolution([]);
                });
            }

            if (currentLocation) {
                window.mapsindoors.services.LocationsService.getLocation(currentLocation.id).then(location => {
                    if (store.get(mapResetState) === mapReset && store.get(currentLocationState)?.id === currentLocation.id) {
                        setCurrentLocation(location);
                    }
                });
            }

            // Ensure MapsIndoors uses the user's selected language if supported,
            // so all map content and UI are localized accordingly.
            if (!i18n.language || i18n.language !== languageToUse) {
                if (!i18n.isInitialized) {
                    initI18n(languageToUse);
                } else {
                    i18n.changeLanguage(languageToUse);
                }
            }
        }
    }, [currentLanguage, language, mapsindoorsSDKAvailable, appConfig]);

    /**
     * React on changes in the MapsIndoors API key by fetching the required data.
     */
    useEffect(() => {
        if (mapsindoorsSDKAvailable) {
            setApiKey(apiKey);

            setMapReady(false);
            window.mapsindoors.MapsIndoors.setMapsIndoorsApiKey(apiKey);

            Promise.all([
                // When center prop is defined, full venue objects are needed for geometry intersection in useMapBoundsDeterminer.
                // Otherwise fetch the lightweight list and load only the default venue's full object.
                center
                    ? window.mapsindoors.services.VenuesService.getVenues()
                    : window.mapsindoors.services.VenuesService.getVenueList(),
                window.mapsindoors.services.AppConfigService.getConfig().then(appConfigResult => {
                    setAppConfig(appConfigResult);
                    return appConfigResult;
                }),
                window.mapsindoors.services.SolutionsService.getSolution().then(solutionResult => {
                    setSolution(solutionResult);
                    return solutionResult;
                }),
                new Promise(resolve => setTimeout(resolve, 1000))
            ]).then(async ([venueData, appConfigResult]) => {
                if (center) {
                    // Full Venue[] path — augment with images and populate both atoms
                    venueData.forEach(venue => { venue.image = appConfigResult.venueImages?.[venue.name.toLowerCase()]; });
                    const lightList = venueData.map(venue => ({
                        id: venue.id,
                        name: venue.name,
                        displayName: venue.venueInfo?.name || venue.name,
                        image: venue.image
                    }));
                    setVenueList(lightList);
                    setVenuesInSolution(venueData);
                } else {
                    // Lightweight path — augment list with images, fetch only the default venue in full
                    const augmented = venueData.map(venue => ({
                        ...venue,
                        image: appConfigResult.venueImages?.[venue.name.toLowerCase()]
                    }));
                    setVenueList(augmented);

                    // Resolve default: venue prop → appConfig.appSettings.venue → first alphabetically
                    const defaultName = venue
                        ?? appConfigResult.appSettings?.venue
                        ?? [...augmented].sort((a, b) => a.name.localeCompare(b.name))[0]?.name;
                    const defaultItem = augmented.find(venue => venue.name.toLowerCase() === defaultName?.toLowerCase());

                    if (defaultItem) {
                        const defaultVenue = await window.mapsindoors.services.VenuesService.getVenue(defaultItem.id);
                        if (defaultVenue) {
                            defaultVenue.image = appConfigResult.venueImages?.[defaultVenue.name.toLowerCase()];
                            setVenuesInSolution([defaultVenue]);
                        }
                    }
                }
            });
            setMapReady(false);
        }
    }, [apiKey, mapsindoorsSDKAvailable]);

    /*
     * Set map provider access token / API key based on props and app config.
     */
    useEffect(() => {
        if (mapsindoorsSDKAvailable && appConfig) {
            if (
                isNullOrUndefined(mapboxAccessToken) &&
                isNullOrUndefined(gmApiKey) &&
                isNullOrUndefined(appConfig?.appSettings?.mapboxAccessToken) &&
                isNullOrUndefined(appConfig?.appSettings?.gmKey)
            ) {
                setErrorMessage({ text: 'Please provide a Mapbox Access Token or Google Maps API key to show a map.', type: 'error' });
            } else {
                setMapboxAccessToken(mapboxAccessToken || appConfig.appSettings?.mapboxAccessToken);
                setGmApiKey(gmApiKey || appConfig.appSettings?.gmKey);
            }
        }
    }, [gmApiKey, mapboxAccessToken, mapsindoorsSDKAvailable, appConfig]);

    /*
     * React on changes in the app user roles prop.
     */
    useEffect(() => {
        if (mapsindoorsSDKAvailable) {
            window.mapsindoors.services.SolutionsService.getUserRoles().then(userRoles => {
                const roles = userRoles.filter(role => appUserRoles?.includes(role.name));
                window.mapsindoors.MapsIndoors.setUserRoles(roles);
            });
        }
    }, [appUserRoles, mapsindoorsSDKAvailable]);

    /*
     * React on changes in the externalIDs prop.
     * Get the locations by external IDs, if present.
     */
    useEffect(() => {
        if (mapsindoorsSDKAvailable) {
            if (externalIDs) {
                window.mapsindoors.services.LocationsService.getLocationsByExternalId(externalIDs).then(locations => {
                    setFilteredLocationsByExternalID(locations);
                });
            } else {
                setFilteredLocationsByExternalID([]);
            }
        }
    }, [externalIDs, mapsindoorsSDKAvailable]);

    /*
     * React on changes to the locationId prop.
     * Set as current location and change the venue according to the venue that the location belongs to.
     */
    useEffect(() => {
        if (mapsindoorsSDKAvailable) {
            setLocationId(locationId);
            if (locationId) {
                window.mapsindoors.services.LocationsService.getLocation(locationId).then(location => {
                    if (location) {
                        setCurrentVenueName(location.properties.venueId);
                        setCurrentLocation(location);
                    }
                });
            }
        }
    }, [locationId, mapsindoorsSDKAvailable, resetCount]);

    /*
     * React to changes in the gmMapId prop.
     */
    useEffect(() => {
        if (mapsindoorsSDKAvailable) {
            setGmMapId(gmMapId);
        }
    }, [gmMapId, mapsindoorsSDKAvailable]);

    /*
     * React to changes in the currentAppView in order to set various global states.
     *
     * We need to use a ref for the map click action, as it is used in the locationClicked function,
     * which is caused by a MapsIndoors JS SDK event, which comes with the risk of reading stale state.
     */
    useEffect(() => {
        if (store.get(mapResetState) !== mapReset) return;
        switch (currentAppView) {
            case appStates.SEARCH:
            case appStates.EXTERNALIDS:
            case appStates.VENUE_SELECTOR:
                mapClickActionRef.current = mapClickActions.SetCurrentLocation;
                break;
            case appStates.LOCATION_DETAILS:
                if (currentAppViewPayload && !currentLocation) {
                    // If there is a history payload and the current location is not set, set it
                    setCurrentLocation(currentAppViewPayload);
                }
                mapClickActionRef.current = mapClickActions.SetCurrentLocation;
                break;
            case appStates.WAYFINDING:
                mapClickActionRef.current = mapClickActions.SetWayfindingLocation;
                break;
            case appStates.DIRECTIONS:
                mapClickActionRef.current = mapClickActions.None;
                break;
        }

        if (currentAppView === appStates.DIRECTIONS) {
            savedSearchFilter.current = { locations: filteredLocations };
            setFilteredLocations([]);
        } else if (currentAppView === appStates.EXTERNALIDS) {
            savedSearchFilter.current = undefined;
            setFilteredLocations(undefined);
        } else if (savedSearchFilter.current) {
            setFilteredLocations(savedSearchFilter.current.locations);
            savedSearchFilter.current = undefined;
        }
    }, [currentAppView]);

    /*
     * React on changes in the venue prop. If not defined, check if it is defined in app config.
     */
    useEffect(() => {
        setCurrentVenueName(venue ?? appConfig?.appSettings?.venue);
    }, [venue, appConfig]);

    /*
     * React on changes in the tile style prop.
     */
    useEffect(() => {
        setTileStyle(tileStyle);
    }, [tileStyle]);

    /*
     * React on changes in the primary color prop. If not defined, check if it is defined in app config. Otherwise set to default color.
     */
    useEffect(() => {
        const defaultPrimaryColor = '#003C3B'; // --brand-colors-dark-pine-100 from MIDT
        setPrimaryColor(primaryColor ?? appConfig?.appSettings?.primaryColor ?? defaultPrimaryColor);
    }, [primaryColor, appConfig]);

    /*
     * React on changes in the map options props (primary color, showRoadNames, miTransitionLevel, maxBounds).
     * This effect updates the mapOptions state accordingly.
     */
    useEffect(() => {
        setMapOptions({
            brandingColor: color,
            // Ensure showRoadNames and showMapMarkers are booleans, even if appConfig.appSettings.showRoadNames/showMapMarkers is a string
            showRoadNames:
                showRoadNames !== undefined
                    ? showRoadNames
                    : (typeof appConfig?.appSettings?.showRoadNames === 'string'
                        ? appConfig.appSettings.showRoadNames.toLowerCase() === 'true'
                        : appConfig?.appSettings?.showRoadNames),
            showMapMarkers:
                showMapMarkers !== undefined
                    ? showMapMarkers
                    : (typeof appConfig?.appSettings?.showMapMarkers === 'string'
                        ? appConfig.appSettings.showMapMarkers.toLowerCase() === 'true'
                        : appConfig?.appSettings?.showMapMarkers),
            miTransitionLevel: miTransitionLevel,
            // If ignoreViewportBounds is true, we would like to see the map at the minimum zoom level (World Map).
            minZoom: appConfig?.appSettings?.minZoom ?? ZoomLevelValues.minZoom,
            mapboxMapStyle: appConfig?.appSettings?.mapboxMapStyle || mapboxMapStyle,
            // Boolean from the App Config comes as a string. We need to return clean boolean value based on that.
            enableFullScreenButton:
                typeof appConfig?.appSettings?.enableFullScreenButton === 'string'
                    ? appConfig.appSettings.enableFullScreenButton.trim().toLowerCase() === 'true'
                    : !!appConfig?.appSettings?.enableFullScreenButton,
            ...(parsedMaxBounds && { maxBounds: parsedMaxBounds })
        })
    }, [primaryColor, showRoadNames, miTransitionLevel, color, showMapMarkers, appConfig, parsedMaxBounds]);

    useEffect(() => {
        setMaxBounds(activeMaxBounds);
    }, [activeMaxBounds, setMaxBounds]);

    useEffect(() => {
        if (maxBounds && !parsedMaxBounds) {
            console.warn(`maxBounds "${maxBounds}" is ignored. Use "west,south,east,north" with west < east and south < north.`);
        }
    }, [maxBounds, parsedMaxBounds]);

    /*
     * React on changes in the start zoom level prop. If not defined, check if it is defined in app config.
     */
    useEffect(() => {
        setStartZoomLevel(startZoomLevel ?? appConfig?.appSettings?.startZoomLevel);
    }, [startZoomLevel, appConfig]);

    /*
     * React on changes in the floor prop.
     */
    useEffect(() => {
        setFloor(floor);
    }, [floor]);

    /*
     * React on changes in the directionsFrom prop.
     */
    useEffect(() => {
        setDirectionsFrom(directionsFrom);
    }, [directionsFrom]);

    /*
     * React on changes in the pitch prop. If not defined, check if it is defined in app config.
     * If the pitch is not set, set it to 45 degrees if the view mode switch is visible.
     */
    useEffect(() => {
        const desiredPitch = pitch ?? appConfig?.appSettings?.pitch ?? null;

        if (!isNullOrUndefined(desiredPitch)) {
            setPitch(desiredPitch);
        } else if (viewModeSwitchVisible) {
            setPitch(45);
        }

    }, [pitch, viewModeSwitchVisible, appConfig]);

    /*
     * React on changes in the bearing prop. If not defined, check if it is defined in app config.
     */
    useEffect(() => {
        setBearing(bearing ?? appConfig?.appSettings?.bearing ?? null);
    }, [bearing, appConfig]);

    /*
     * React on changes in the logo prop. If not defined, check if it is defined in app config. Otherwise set to default logo.
     */
    useEffect(() => {
        const defaultLogo = 'https://app.mapsindoors.com/mapsindoors/gfx/mapspeople-logo/mapspeople-pin.svg';
        if (appConfig) {
            setLogo(logo ?? appConfig?.appSettings?.logo ?? defaultLogo);
        }
    }, [logo, appConfig]);

    /*
     * React on changes in the miTransitionLevel prop.
     */
    useEffect(() => {
        setMiTransitionLevel(miTransitionLevel);
    }, [miTransitionLevel]);

    /*
     * Sync analytics context with the active UI variant.
     * Uses kioskOriginLocationId (available immediately) instead of the async kiosk Location fetch.
     * useLayoutEffect runs before service/effect hooks that fire analytics on SDK init.
     */
    useLayoutEffect(() => {
        if (!mapsindoorsSDKAvailable) return;

        syncAnalyticsViewVariant(kioskOriginLocationId, isDesktop, mapsIndoorsInstance);
    }, [mapsindoorsSDKAvailable, kioskOriginLocationId, isDesktop, mapsIndoorsInstance]);

    /*
     * React on changes in the current location prop.
     * Apply location selection if the current location exists and is not the same as the kioskOriginLocationId.
     * Gated behind isMapReady so the first select happens after the initial viewState.update().
     * Do not wait for Mapbox `idle` — on a 3D floor that event is held until models finish loading,
     * which delayed the pin by several seconds and stacked stale listeners (two pins).
     */
    useEffect(() => {
        if (!isMapReady) return;

        const locationToSelect = currentLocation && currentLocation.id !== kioskOriginLocationId
            ? currentLocation
            : wayfindingOriginHighlightLocation;

        if (locationToSelect) {
            if (mapsIndoorsInstance?.selectLocation) {
                mapsIndoorsInstance.highlight?.([]);
                mapsIndoorsInstance.selectLocation(locationToSelect);
            }
        } else if (mapsIndoorsInstance?.deselectLocation) {
            mapsIndoorsInstance.deselectLocation();
        }
    }, [currentLocation, wayfindingOriginHighlightLocation, kioskOriginLocationId, mapsIndoorsInstance, isMapReady]);

    /**
     * React on changes to the app config.
     * If the removeMapboxExtrudedBuildings is true, set the extruded buildings visibility to false.
     */
    useEffect(() => {
        if (mapsIndoorsInstance && appConfig?.appSettings?.removeMapboxExtrudedBuildings === 'true') {
            mapsIndoorsInstance?.getMapView()?.setExtrudedBuildingsVisibility(false);
        }
    }, [mapsIndoorsInstance, appConfig]);

    /*
     * React on changes to the kioskOriginLocationId prop.
     */
    useEffect(() => {
        if (mapsindoorsSDKAvailable) {
            setKioskOriginLocationId(kioskOriginLocationId);
            if (kioskOriginLocationId) {
                window.mapsindoors.services.LocationsService.getLocation(kioskOriginLocationId).then(kioskLocation => {
                    setCurrentVenueName(kioskLocation.properties.venueId);
                    setKioskLocation(kioskLocation);
                    mapsIndoorsInstance?.setNonCollidingLocation(kioskLocation)
                })
            } else {
                setKioskLocation();
            }

            if (kioskOriginLocationId && isDesktop) {
                setShowVenueSelector(false);
                setShowPositionControl(false);
            } else {
                setShowVenueSelector(true);
                setShowPositionControl(true);
            }
        }
    }, [kioskOriginLocationId, mapsindoorsSDKAvailable, mapsIndoorsInstance]);

    /*
     * React on changes to the timeout prop
     */
    useEffect(() => {
        setTimeoutValue(timeout);
    }, [timeout]);

    /*
     * React on changes to the enableKioskFullReload prop or appConfig. URL parameter takes precedence over prop, which takes precedence over appConfig.
     */
    useEffect(() => {
        const resolvedKioskReloadValue = enableKioskFullReload !== undefined ? enableKioskFullReload : appConfig?.appSettings?.enableKioskFullReload;
        setKioskFullReloadEnabled(typeof resolvedKioskReloadValue === 'boolean' ? resolvedKioskReloadValue : typeof resolvedKioskReloadValue === 'string' ? resolvedKioskReloadValue.trim().toLowerCase() === 'true' : false);
    }, [enableKioskFullReload, appConfig]);

    /*
     * React on changes to the kioskReloadTime prop or appConfig. URL parameter takes precedence over prop, which takes precedence over appConfig.
     */
    useEffect(() => {
        const resolvedKioskReloadValue = kioskReloadTime !== undefined ? kioskReloadTime : appConfig?.appSettings?.kioskReloadTime;
        const parsed = typeof resolvedKioskReloadValue === 'number' ? resolvedKioskReloadValue : typeof resolvedKioskReloadValue === 'string' ? parseInt(resolvedKioskReloadValue, 10) : undefined;
        setKioskFullReloadTime(Number.isFinite(parsed) ? parsed : undefined);
    }, [kioskReloadTime, appConfig]);

    /*
     * React on changes in the supportsUrlParameters prop.
     */
    useEffect(() => {
        setSupportsUrlParameters(supportsUrlParameters);
    }, [supportsUrlParameters]);

    /*
     * React on changes to the useKeyboard prop.
     * Show keyboard only in a kiosk context.
     */
    useEffect(() => {
        if (useKeyboard && kioskOriginLocationId) {
            setUseKeyboard(useKeyboard);
        }
    }, [useKeyboard, kioskOriginLocationId]);

    /*
     * React on changes in the category prop.
     * Check if the category property matches with any of the existing categories.
     */
    useEffect(() => {
        if (mapsindoorsSDKAvailable && category && categories.find((matched) => matched[0] === category)) {
            setSelectedCategory(category);
        }
    }, [category, categories, mapsindoorsSDKAvailable]);

    /*
     * React on changes to the searchAllVenues prop.
     */
    useEffect(() => {
        setSearchAllVenues(searchAllVenues);
    }, [searchAllVenues]);

    /*
     * React on changes to the hideNonMatches prop.
     */
    useEffect(() => {
        setHideNonMatches(hideNonMatches);
    }, [hideNonMatches]);

    /*
     * React on changes to the showExternalIDs prop.
     */
    useEffect(() => {
        setshowExternalIDs(showExternalIDs);
    }, [showExternalIDs]);

    /*
     * React on changes to the showRoadNames prop.
     */
    useEffect(() => {
        setShowRoadNames(showRoadNames);
    }, [showRoadNames])

    /*
     * React on changes to the searchExternalLocations prop.
     */
    useEffect(() => {
        const externalLocationsConfig = appConfig?.appSettings?.searchExternalLocations;
        const showExternalLocations = externalLocationsConfig !== undefined ? externalLocationsConfig === 'true' : searchExternalLocations;
        setSearchExternalLocations(showExternalLocations);
    }, [searchExternalLocations, appConfig]);

    /*
     * React on changes to the center prop.
     */
    useEffect(() => {
        setCenter(center ?? appConfig?.appSettings?.center);
    }, [center, appConfig]);

    /*
     * Sets document title based on useAppTitle and appConfig values.
     */
    useEffect(() => {
        if (useAppTitle === true && !isNullOrUndefined(appConfig?.appSettings?.title)) {
            document.title = appConfig.appSettings.title;
        }
    }, [useAppTitle, appConfig])

    /*
     * In kiosk mode, optionally block the browser context menu to reduce the
     * chance of users navigating away from the application shell.
     */
    useEffect(() => {
        if (!disableRightClick) {
            return;
        }

        const preventContextMenu = (event) => {
            event.stopPropagation();
            event.preventDefault();
        };

        const preventSecondaryAction = (event) => {
            if (event.button === 2) {
                event.stopPropagation();
                event.preventDefault();
            }
        };

        document.addEventListener('contextmenu', preventContextMenu, true);
        document.addEventListener('mousedown', preventSecondaryAction, true);
        document.addEventListener('pointerdown', preventSecondaryAction, true);
        document.addEventListener('auxclick', preventSecondaryAction, true);

        return () => {
            document.removeEventListener('contextmenu', preventContextMenu, true);
            document.removeEventListener('mousedown', preventSecondaryAction, true);
            document.removeEventListener('pointerdown', preventSecondaryAction, true);
            document.removeEventListener('auxclick', preventSecondaryAction, true);
        };
    }, [disableRightClick]);

    /**
     * When map position is known while initializing the data,
     * set map to be ready.
     */
    function mapPositionKnown() {
        if (isMapReady === false) {
            setMapReady(true);
        }
    }

    /**
     * Handle the clicked location on the map.
     *
     * @param {object} location
     */
    function locationClicked(location) {
        if (!isInsideMaxBounds(location, store.get(maxBoundsState))) return;

        switch (mapClickActionRef.current) {
            case mapClickActions.SetCurrentLocation:
                // Do not set the current location if the clicked location is the same as the kioskOriginLocationId,
                // due to the logic of displaying directions right away when selecting a location on the map, when in kiosk mode.
                if (location.id !== kioskOriginLocationId) {
                    setCurrentLocation(location);
                }
                break;
            case mapClickActions.SetWayfindingLocation:
                setWayfindingLocation(location);
                break;
            case mapClickActions.None:
            default:
                // Intentionally left blank.
                break;
        }
    }

    /**
     * Function that handles the finishing of route.
     */
    function onRouteFinish() {
        finishRoute();
        resetAppHistory();
        setResetCount(curr => curr + 1); // will force a re-render of bottom sheet and sidebar.
        setSelectedCategory(null); // unselect category when route is finished
    }

    /*
     * React on changes in the category prop.
     * Check if the category property matches with any of the existing categories.
     * Indicate the existence of the category as a prop or query parameter by setting the "setCategory" to true.
     */
    useEffect(() => {
        if (mapsindoorsSDKAvailable && category && categories.find((matched) => matched[0] === category)) {
            setSelectedCategory(category);
            setCategory(category);
        }
    }, [category, categories, mapsindoorsSDKAvailable]);

    // On initial load, if a language prop is provided and user hasn't explicitly selected a language,
    // set the current language to the prop value. This allows the URL language to take effect
    // until the user makes a selection. Note: If the page is reloaded, the language will
    // revert to the URL-provided value unless the user selects a different language again.
    useEffect(() => {
        if (!userSelectedLanguage) {
            if (language && currentLanguage !== language) {
                setCurrentLanguage(language);
            } else if (!language && appConfig?.appSettings?.language && currentLanguage !== appConfig.appSettings.language) {
                setCurrentLanguage(appConfig.appSettings.language);
            }
        }
    }, [language, appConfig, currentLanguage, setCurrentLanguage, userSelectedLanguage]);

    return (
        <GeminiProvider kiosk={Boolean(kioskOriginLocationId)} resetRef={resetChat} onVisitEnd={resetMap} enabled={appConfig?.appSettings?.enableChat === 'true'}>
            <div className={`mapsindoors-map
            ${currentAppView === appStates.DIRECTIONS ? 'mapsindoors-map--hide-elements' : 'mapsindoors-map--show-elements'}
            ${(venueList.length > 1 && showVenueSelector) ? '' : 'mapsindoors-map--hide-venue-selector'}
            ${showPositionControl ? 'mapsindoors-map--show-my-position' : 'mapsindoors-map--hide-my-position'}
            ${isKiosk ? 'mapsindoors-map--kiosk' : ''}
            ${disableRightClick ? 'mapsindoors-map--disable-right-click' : ''}
            ${(currentAppView === appStates.CHAT && !isDesktop) ? 'mapsindoors-map--hide-map-controls' : ''}`}>
                <Notification />
                <SplashScreenContainer mapsindoorsSDKAvailable={mapsindoorsSDKAvailable} />
                {venueList.length > 1 && showVenueSelector && <VenueSelector
                    onOpen={() => pushAppView(appStates.VENUE_SELECTOR)}
                    onClose={() => goBack()}
                    active={currentAppView === appStates.VENUE_SELECTOR}
                />}
                {qrCodeLink && <QRCodeDialog />}
                {showLegendDialog && <LegendDialog />}
                <ChatButton
                    pushAppView={pushAppView}
                    currentAppView={currentAppView}
                    appViews={appStates}
                />
                {isMapPositionInvestigating &&
                    <Fragment key={resetCount}>
                        {isDesktop &&
                            <Sidebar
                                directionsFromLocation={directionsFromLocation}
                                directionsToLocation={directionsToLocation}
                                pushAppView={pushAppView}
                                currentAppView={currentAppView}
                                appViews={appStates}
                                onRouteFinished={() => onRouteFinish()}
                            />
                        }
                        {!isDesktop &&
                            <BottomSheet
                                directionsFromLocation={directionsFromLocation}
                                directionsToLocation={directionsToLocation}
                                pushAppView={pushAppView}
                                currentAppView={currentAppView}
                                appViews={appStates}
                                onRouteFinished={() => onRouteFinish()}
                            />
                        }
                    </Fragment>
                }
                <MapWrapper
                    useMapProviderModule={useMapProviderModule}
                    onMapPositionKnown={() => mapPositionKnown()}
                    onMapPositionInvestigating={() => setIsMapPositionInvestigating(true)}
                    onLocationClick={(location) => locationClicked(location)}
                    onViewModeSwitchKnown={visible => setViewModeSwitchVisible(visible)}
                    resetCount={resetCount}
                    mapOptions={mapOptions}
                    gmMapId={gmMapId}
                    isWayfindingOrDirections={currentAppView === appStates.WAYFINDING || currentAppView === appStates.DIRECTIONS}
                    currentLanguage={currentLanguage}
                    setLanguage={(languageToSet) => {
                        setCurrentLanguage(languageToSet);
                        setUserSelectedLanguage(true);
                    }}
                    devicePosition={devicePosition}
                />
                <RoleSelector
                    appUserRoles={appUserRoles}
                    onRoleChange={() => {
                        // Categories only list those found on Locations the active role can see.
                        if (categories.length > 0) {
                            updateCategories();
                        }
                    }}
                />
            </div>
        </GeminiProvider>
    );
}

export default MapTemplate;
