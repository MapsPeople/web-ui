import './Search.scss';
import { useCallback, useRef, useState, useEffect } from 'react';
import { useAtom, useAtomValue, useSetAtom, useStore } from 'jotai';
import appConfigState from '../../atoms/appConfigState';
import categoriesState from '../../atoms/categoriesState';
import currentVenueNameState from '../../atoms/currentVenueNameState';
import { MAX_MESSAGE_LENGTH } from '../../constants/chat';
import { useInitialChatMessage } from '../../hooks/useInitialChatMessage';
import { useGemini } from '../../providers/GeminiProvider';
import { snapPoints } from '../../constants/snapPoints';
import ListItemLocation from '../WebComponentWrappers/ListItemLocation/ListItemLocation';
import SearchField from '../WebComponentWrappers/Search/Search';
import filteredLocationsState from '../../atoms/filteredLocationsState';
import mapsIndoorsInstanceState from '../../atoms/mapsIndoorsInstanceState';
import currentLocationState from '../../atoms/currentLocationState';
import isLocationClickedState from '../../atoms/isLocationClickedState';
import getDesktopPaddingLeft from '../../helpers/GetDesktopPaddingLeft';
import languageState from '../../atoms/languageState';
import { useTranslation } from 'react-i18next';
import mapResetState from '../../atoms/mapResetState';
import kioskLocationState from '../../atoms/kioskLocationState';
import getDesktopPaddingBottom from '../../helpers/GetDesktopPaddingBottom';
import { createPortal } from 'react-dom';
import useKeyboardState from '../../atoms/useKeyboardState';
import Keyboard from '../WebComponentWrappers/Keyboard/Keyboard';
import searchInputState from '../../atoms/searchInputState';
import searchResultsState from '../../atoms/searchResultsState';
import selectedCategoryState from '../../atoms/selectedCategoryState';
import Categories from './Categories/Categories';
import { useIsKioskContext } from '../../hooks/useIsKioskContext';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import Legend from '../../assets/legend.svg?react';
import AskWithAiIcon from '../../assets/ask-with-ai-icon.svg?react';
import isLegendDialogVisibleState from '../../atoms/isLegendDialogVisibleState';
import legendSortedFieldsSelector from '../../selectors/legendSortedFieldsSelector';
import searchAllVenuesState from '../../atoms/searchAllVenues';
import isNullOrUndefined from '../../helpers/isNullOrUndefined';
import getResultsBatch, { RESULTS_BATCH_SIZE } from '../../helpers/getResultsBatch';
import venueListState from '../../atoms/venueListState';
import maxBoundsState from '../../atoms/maxBoundsState';
import { isInsideMaxBounds } from '../../helpers/GetMaxBounds';
import venuesInSolutionState from '../../atoms/venuesInSolutionState';
import initialVenueNameState from '../../atoms/initialVenueNameState';
import primaryColorState from '../../atoms/primaryColorState';
import mapTypeState from '../../atoms/mapTypeState';
import { mapTypes } from '../../constants/mapTypes';
import PropTypes from 'prop-types';

/**
 * Finds a venue in the venue list matching a location's venue property or venueId.
 * Checks both name and id to handle locations that carry either identifier.
 *
 * @param {Array} venueList
 * @param {object} location
 * @returns {object|undefined}
 */
function findVenueForLocation(venueList, location) {
    const venueNameOrId = location.properties.venue || location.properties.venueId;
    return venueList.find(venue =>
        venue.name.toLowerCase() === venueNameOrId?.toLowerCase() ||
        venue.id === venueNameOrId
    );
}

Search.propTypes = {
    categories: PropTypes.array,
    onSetSize: PropTypes.func,
    isOpen: PropTypes.bool,
    isSheetExpanded: PropTypes.bool,
    onOpenChat: PropTypes.func
};

/**
 * Show the search results.
 *
 * @param {Object} props
 * @param {[[string, number]]} props.categories - All the unique categories that users can filter through.
 * @param {function} props.onSetSize - Callback that is fired when the search field takes focus and when categories are clicked.
 * @param {boolean} props.isOpen - Boolean that describes if the search page is open or not.
 *
 * @returns
 */
function Search({ onSetSize, isOpen, isSheetExpanded, onOpenChat }) {
    const appConfig = useAtomValue(appConfigState);

    const { t } = useTranslation();

    const store = useStore();
    const visit = useAtomValue(mapResetState);
    const isCurrentVisit = useCallback(() => store.get(mapResetState) === visit, [store, visit]);
    const searchRef = useRef();
    const scrollButtonsRef = useRef();
    const searchResultsRef = useRef();
    const requestAnimationFrameId = useRef();

    /** Referencing the search field */
    const searchFieldRef = useRef();

    /** Referencing the keyboard element */
    const keyboardRef = useRef();

    const [revealedResults, setRevealedResults] = useState({ locations: [], count: 0, sortAlphabetically: false, fitMapBounds: false });
    const [searchResults, setSearchResults] = useAtom(searchResultsState);
    const categories = useAtomValue(categoriesState);
    const primaryColor = useAtomValue(primaryColorState);
    const useKeyboard = useAtomValue(useKeyboardState);

    /** Indicate if search results have been found */
    const [showNotFoundMessage, setShowNotFoundMessage] = useState(false);

    const [selectedCategory, setSelectedCategory] = useAtom(selectedCategoryState);

    const [hoveredLocation, setHoveredLocation] = useState();

    const mapsIndoorsInstance = useAtomValue(mapsIndoorsInstanceState);
    const mapType = useAtomValue(mapTypeState);
    const setFilteredLocations = useSetAtom(filteredLocationsState);

    const [currentLocation, setCurrentLocation] = useAtom(currentLocationState);

    const setIsLocationClicked = useSetAtom(isLocationClickedState);

    const setVenuesInSolution = useSetAtom(venuesInSolutionState);

    const [currentVenueName, setCurrentVenueName] = useAtom(currentVenueNameState);

    const currentLanguage = useAtomValue(languageState);

    const isDesktop = useIsDesktop();

    const kioskLocation = useAtomValue(kioskLocationState);

    const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

    const searchInput = useAtomValue(searchInputState);
    const { setInitialMessage, } = useInitialChatMessage();
    const { enabled: isAiChatEnabled } = useGemini();

    const isKioskContext = useIsKioskContext();

    const setShowLegendDialog = useSetAtom(isLegendDialogVisibleState);

    const [showLegendButton, setShowLegendButton] = useState(false);

    const legendSections = useAtomValue(legendSortedFieldsSelector);

    const searchAllVenues = useAtomValue(searchAllVenuesState);

    const venueList = useAtomValue(venueListState);

    const maxBounds = useAtomValue(maxBoundsState);

    const initialVenueName = useAtomValue(initialVenueNameState);

    const [isInputFieldInFocus, setIsInputFieldInFocus] = useState(false);

    const [showAskWithAiButton, setShowAskWithAiButton] = useState(false);
    const [showMessageTooLongError, setShowMessageTooLongError] = useState(false);

    const skipHighlightRef = useRef(false);

    const selectedCategoriesArray = useRef([]);

    const categoryLocationsRef = useRef([]);

    const requestedCategoryRef = useRef(null);

    const isNavigatingToLocationRef = useRef(false);

    const [childKeys, setChildKeys] = useState([]);

    const [areHorizontalCategoriesEnabled, setAreHorizontalCategoriesEnabled] = useState(false);

    /**
     * Handles go back function.
     */
    function handleBack() {
        // If selected categories tree has only parent category, then on back, we need to perform those clear functions.
        // Else, remove child category from selected categories tree array.
        if (selectedCategoriesArray.current.length === 0) {
            setSelectedCategory(null);
            setSearchResults([]);
            setFilteredLocations([]);
            setIsInputFieldInFocus(true);

            // If there's a search term and it's not just whitespace, re-trigger the search without category filter
            const searchValue = searchFieldRef.current?.getValue()?.trim();
            if (searchValue) {
                if (isCurrentVisit()) searchFieldRef.current?.triggerSearch();
            } else {
                // If it's empty or just whitespace, clear the search field
                if (searchFieldRef.current) {
                    skipHighlightRef.current = true;
                    searchFieldRef.current.clear();
                }
            }
            selectedCategoriesArray.current.pop();
        } else {
            selectedCategoriesArray.current.pop()
            setSelectedCategory(selectedCategoriesArray.current[0])
        }
    }

    /**
     *
     * Get the locations and filter through them based on categories selected.
     *
     * @param {string} category
     */
    function getFilteredLocations(category) {
        // Creates a selected categoriers tree, where first category in the array is parent and second one is child
        // Ensure category is unique before pushing to selectedCategories.current
        if (!selectedCategoriesArray.current.includes(category)) {
            selectedCategoriesArray.current.push(category);
        }

        // If child category is being selected, we need to clear parent categories results in order to load proper data that belongs to child category.
        if (selectedCategory) {
            setSelectedCategory([]);
            setSearchResults([]);
            setFilteredLocations([]);
        }
        setSelectedCategory(category)
        categoryLocationsRef.current = [];
        requestedCategoryRef.current = category;

        // Regarding the venue name: The venue parameter in the SDK's getLocations method is case sensitive.
        // So when the currentVenueName is set based on a Locations venue property, the casing may differ.
        // Thus we need to find the venue name from the list of venues.
        const matchedVenueName = currentVenueName
            ? venueList.find(venue => venue.name.toLowerCase() === currentVenueName.toLowerCase())?.name
            : undefined;

        if (!searchAllVenues && !matchedVenueName) {
            setSearchResults([]);
            setFilteredLocations([]);
            return;
        }

        window.mapsindoors.services.LocationsService.getLocations({
            categories: category,
            venue: searchAllVenues ? undefined : matchedVenueName,
        }).then(results => {
            results = results.filter(location => isInsideMaxBounds(location, maxBounds));
            if (requestedCategoryRef.current === category) {
                categoryLocationsRef.current = results;
            }
            onResults(results, true);
        });
    }

    /**
     * Communicate size change to parent component.
     *
     * @param {number} size
     */
    function setSize(size) {
        if (typeof onSetSize === 'function') {
            onSetSize(size);
        }
    }

    /**
     * Handle search results from the search field.
     *
     * @param {array} locations - An array of MapsIndoors Location objects.
     * @param {boolean} fitMapBounds - If the map bounds should be adjusted to fit the locations.
     */
    function onResults(locations, fitMapBounds = false) {
        if (!searchRef.current || !isCurrentVisit()) return;
        const sortAlphabetically = fitMapBounds;
        const displayResults = getResultsBatch(locations, RESULTS_BATCH_SIZE, sortAlphabetically);
        setRevealedResults({ locations, count: RESULTS_BATCH_SIZE, sortAlphabetically, fitMapBounds });
        const hadResults = searchResults.length > 0;
        if (!hadResults || displayResults.length === 0) {
            setSize(snapPoints.MAX);
        }

        setSearchResults(displayResults);
        setFilteredLocations(displayResults);
        setShowNotFoundMessage(displayResults.length === 0);

        if (locations && fitMapBounds) {
            fitMapBoundsToLocations(displayResults);
        }

        // Handles updates to scroll buttons when the category changes.
        // When a category changes, the scroll buttons need to have their enabled/disabled states updated.
        // Since some categories might load before the DOM element is fully rendered, we listen for the 'transitionend' event.
        // The 'transitionend' event is triggered when the DOM element changes its size, which can occur as a result of new categories being fetched.
        // Upon completion of the size transition, the 'updateScrollButtons' function is triggered to handle the updated state.
        if (isKioskContext) {
            searchRef.current?.addEventListener('transitionend', () => {
                scrollButtonsRef?.current?.updateScrollButtons();
            }, { once: true });
        }
    }

    /**
     * Reveal the next batch of search results in the list and on the map.
     */
    function showMoreResults() {
        const count = revealedResults.count + RESULTS_BATCH_SIZE;
        const displayResults = getResultsBatch(revealedResults.locations, count, revealedResults.sortAlphabetically);
        setRevealedResults({ ...revealedResults, count });
        setSearchResults(displayResults);
        setFilteredLocations(displayResults);

        if (revealedResults.fitMapBounds) {
            fitMapBoundsToLocations(displayResults);
        }

        if (isKioskContext) {
            requestAnimationFrame(() => scrollButtonsRef.current?.updateScrollButtons());
        }

        if (displayResults.length >= revealedResults.locations.length) {
            requestAnimationFrame(() => searchResultsRef.current?.focus());
        }
    }

    /**
     * Adjusts the map view to fit the bounds of the provided locations.
     * It will filter out Locations that are not on the current floor or not part of the current venue.
     * Optionally, it will also filter out Locations that are not part of the current building.
     *
     * @param {Array} locations - An array of Location objects to fit within the map bounds.
     * @param {boolean} restrictToCurrentBuilding - If only Locations in the current building should be included.
     */
    function fitMapBoundsToLocations(locations, restrictToCurrentBuilding = false) {
        if (!mapsIndoorsInstance.goTo) return; // Early exit to prevent crashes if using an older version of the MapsIndoors JS SDK. The goTo method was introduced in version 4.38.0.

        const currentFloorIndex = mapsIndoorsInstance.getFloor();

        // Create a GeoJSON FeatureCollection from the locations that can be used as input to the goTo method.
        const featureCollection = {
            type: 'FeatureCollection',
            features: locations
                // Filter out locations that are not on the current floor. If those were included, it could result in a wrong fit since they are not visible on the map anyway.
                .filter(location => parseInt(location.properties.floor, 10) === parseInt(currentFloorIndex, 10))

                // Filter out locations that are not part of the current venue. Including those when fitting to bounds could cause the map to zoom out too much.
                .filter(location => location.properties.venueId.toLowerCase() === currentVenueName.toLowerCase())

                // Filter out locations that are not part of the current building, when requested.
                .filter(location => !restrictToCurrentBuilding || location.properties.buildingId === mapsIndoorsInstance.getBuilding()?.id)

                // Map the locations to GeoJSON features.
                .map(location => ({
                    type: 'Feature',
                    geometry: location.geometry,
                    properties: location.properties
                }))
        };

        if (featureCollection.features.length > 0) {
            Promise.all([getBottomPadding(), getLeftPadding()]).then(([bottomPadding, leftPadding]) => {
                if (!searchRef.current || !isCurrentVisit()) return;
                mapsIndoorsInstance.goTo(featureCollection, {
                    maxZoom: 22,
                    padding: { bottom: bottomPadding, left: leftPadding, top: 0, right: 0 }
                });
            });
        }
    }

    /**
     * Handle search field value changes to control "Ask with AI" button visibility.
     */
    function handleSearchChanged() {
        if (searchFieldRef.current && isInputFieldInFocus) {
            const currentValue = searchFieldRef.current.getValue();
            const characterCount = currentValue ? currentValue.length : 0;
            setShowAskWithAiButton(characterCount > 2);
            if (!currentValue || currentValue.trim().length <= MAX_MESSAGE_LENGTH) {
                setShowMessageTooLongError(false);
            }
        } else {
            setShowAskWithAiButton(false);
            setShowMessageTooLongError(false);
        }
    }

    /**
     * Clear results list when search field is cleared.
     */
    function cleared() {
        setSearchResults([]);
        setShowNotFoundMessage(false);
        setShowAskWithAiButton(false);
        setShowMessageTooLongError(false);

        if (!skipHighlightRef.current) {
            mapsIndoorsInstance?.highlight?.([]);
        }
        skipHighlightRef.current = false;

        if (selectedCategory) {
            getFilteredLocations(selectedCategory);
        }

        setFilteredLocations([]);

        // If keyboard is not null or undefined, clear the input field
        if (!isNullOrUndefined(keyboardRef.current)) {
            keyboardRef.current.clearInputField();
        }
    }

    function searchInputFocused() {
        searchFieldRef.current.getInputField();
        setIsInputFieldInFocus(true);
        handleSearchChanged();
    }

    /**
     * When search field is clicked, maximize the sheet size and set focus on the from field,
     * and if the useKeyboard prop is present, show the onscreen keyboard.
     * But wait for any bottom sheet transition to end before doing that to avoid content jumping when virtual keyboard appears.
     */
    function searchFieldClicked() {
        searchFieldRef.current.getInputField();

        const sheet = searchRef.current.closest('.sheet');
        if (sheet) {
            sheet.addEventListener('transitionend', () => {
                searchFieldRef.current.focusInput();
                setIsInputFieldInFocus(true);
                handleSearchChanged();
            }, { once: true });
        } else {
            searchFieldRef.current.focusInput();
            setIsInputFieldInFocus(true);
            handleSearchChanged();
        }
    }

    /**
     * Handle hovering over location.
     *
     * @param {object} location
     */
    function onMouseEnter(location) {
        setHoveredLocation(location);
    }

    /**
     * Handle locations clicked on the map.
     *
     * @param {object} location
     */
    async function onLocationClicked(location) {
        if (!isCurrentVisit()) return;
        // Set the current venue to be the selected location venue.
        const matchedVenue = findVenueForLocation(venueList, location);

        // If the location belongs to a different venue, switch to it first.
        // Navigation is deferred until locations_changed fires, ensuring location data
        // for the new venue is ready before goTo is called.
        if (matchedVenue && matchedVenue.name.toLowerCase() !== currentVenueName?.toLowerCase()) {
            const currentVenueItem = venueList.find(venue => venue.name.toLowerCase() === currentVenueName?.toLowerCase());
            if (currentVenueItem) {
                window.mapsindoors.MapsIndoors.removeVenuesToSync(currentVenueItem.id);
            }
            window.mapsindoors.MapsIndoors.addVenuesToSync(matchedVenue.id);
            const fullVenue = await window.mapsindoors.services.VenuesService.getVenue(matchedVenue.id);
            if (!isCurrentVisit()) return;
            // Pre-populate venuesInSolution so useCurrentVenue finds it immediately and skips a redundant fetch.
            if (fullVenue) {
                setVenuesInSolution(existingVenues => existingVenues.some(existingVenue => existingVenue.id === fullVenue.id) ? existingVenues : [...existingVenues, fullVenue]);
                // Wait for location data to be ready, then for the map to settle before navigating.
                mapsIndoorsInstance.once('locations_changed', () => {
                    if (!isCurrentVisit()) return;
                    switch (mapType) {
                        case mapTypes.Mapbox:
                            // idle only fires on moveend — navigate immediately if already stationary.
                            if (mapsIndoorsInstance.getMap().isMoving()) {
                                mapsIndoorsInstance.getMapView().once('idle', () => navigateToLocation(location));
                            } else {
                                navigateToLocation(location);
                            }
                            break;
                        default:
                            // Google Maps fires idle regardless of movement.
                            mapsIndoorsInstance.getMapView().once('idle', () => navigateToLocation(location));
                            break;
                    }
                });
                mapsIndoorsInstance.setVenue(fullVenue);
            }
            setCurrentVenueName(matchedVenue.name);
            setIsLocationClicked(true);
            return;
        }

        navigateToLocation(location);
    }

    function navigateToLocation(location) {
        if (!isCurrentVisit()) return;
        const currentFloor = mapsIndoorsInstance.getFloor();
        const locationFloor = location.properties.floor;

        // Navigate to the location's floor, then set it as the current location once the map is idle.
        if (locationFloor !== currentFloor) {
            // Register listener before setFloor — floor_changed fires
            // synchronously inside setFloor(), so it would be missed otherwise.
            mapsIndoorsInstance.once('floor_changed', () => {
                if (!isCurrentVisit()) return;
                mapsIndoorsInstance.getMapView().once('idle', () => {
                    if (isCurrentVisit()) setCurrentLocation(location);
                });
            });
            isNavigatingToLocationRef.current = true;
            try {
                mapsIndoorsInstance.setFloor(locationFloor);
            } finally {
                isNavigatingToLocationRef.current = false;
            }
        } else {
            setCurrentLocation(location);
        }

        Promise.all([getBottomPadding(), getLeftPadding()]).then(([bottomPadding, leftPadding]) => {
            if (!isCurrentVisit()) return;
            mapsIndoorsInstance.goTo(location, {
                maxZoom: 22,
                padding: { bottom: bottomPadding, left: leftPadding, top: 0, right: 0 }
            });
        });
    }

    /**
     * Get bottom padding when selecting a location.
     * Calculate all cases depending on the kioskLocation id prop as well.
     */
    function getBottomPadding() {
        return new Promise((resolve) => {
            if (isDesktop) {
                if (kioskLocation) {
                    getDesktopPaddingBottom().then(padding => resolve(padding));
                } else {
                    resolve(0);
                }
            } else {
                resolve(200);
            }
        });
    }

    /**
     * Get left padding when selecting a location.
     * Calculate all cases depending on the kioskLocation id prop as well.
     */
    function getLeftPadding() {
        return new Promise((resolve) => {
            if (isDesktop) {
                if (kioskLocation) {
                    resolve(0);
                } else {
                    getDesktopPaddingLeft().then(padding => resolve(padding));
                }
            } else {
                resolve(0);
            }
        });
    }

    /**
     * Calculate the CSS for the container based on context.
     */
    function calculateContainerStyle() {
        if (searchResults.length > 0 && isDesktop) {
            const maxHeight = document.querySelector('.mapsindoors-map').clientHeight * 0.8 + 'px';
            return { display: 'flex', flexDirection: 'column', maxHeight, overflow: 'auto' };
        }
    }

    /**
     * Determines if categories should be shown under the search field in kiosk mode.
     *
     * @returns {boolean} True if in kiosk context and showCategoriesUnderSearch is enabled, otherwise false.
     */
    function shouldShowCategoriesUnderSearch() {
        // We determine wether to show categories horizontally or vertically based on the areHorizontalCategoriesEnabled setting.
        // Each layout has different styling and thus needs to be treated as separate options.
        return isKioskContext && areHorizontalCategoriesEnabled;
    }

    /*
     * Closes search when clicking outside the search component.
     */
    useEffect(() => {
        const IGNORE_CLOSE_ELEMENTS = ['.mi-floor-selector', '.view-mode-switch', '.mi-my-position', '.view-selector__toggle-button', '.building-list', '.mapboxgl-ctrl-bottom-right', '.gmnoprint', '.language-selector-portal', '.role-selector-portal'];

        const handleOutsideClick = (event) => {
            const searchEl = searchRef.current;
            const clickedInsideSearch = Boolean(
                searchEl
                && (searchEl.contains(event.target)
                    || (typeof event.composedPath === 'function' && event.composedPath().includes(searchEl)))
            );
            const clickedInsideIgnoreArea = IGNORE_CLOSE_ELEMENTS.some(selector =>
                event.target.closest(selector)
            );

            if (!clickedInsideSearch && !clickedInsideIgnoreArea) {
                setIsInputFieldInFocus(false);
                setShowAskWithAiButton(false);
                setSelectedCategory(null);
                setSearchResults([]);
                setFilteredLocations([]);
                selectedCategoriesArray.current = [];
            }
        };

        if (isOpen) {
            requestAnimationFrameId.current = requestAnimationFrame(() => {
                document.addEventListener('click', handleOutsideClick);
            });
        } else {
            document.removeEventListener('click', handleOutsideClick);
        }

        return () => {
            document.removeEventListener('click', handleOutsideClick);
            if (requestAnimationFrameId.current) {
                cancelAnimationFrame(requestAnimationFrameId.current);
            }
        }
    }, [isOpen]);

    /*
     * Sets currently hovered location.
     */
    useEffect(() => {
        return () => {
            setHoveredLocation();
        }
    }, []);

    /*
     * Reset search state when Search component opens to ensure it starts in default state.
     * This is particularly important when returning from directions/wayfinding.
     * Only reset if there's stale state (results or category tree) without a selected category
     */
    useEffect(() => {
        // Only reset if Search is open, no category selected, but stale data exists
        if (isOpen && !selectedCategory) {
            // Reset search results and filtered locations
            setSearchResults([]);
            setFilteredLocations([]);
            setShowNotFoundMessage(false);
            // Clear the category selection tree
            selectedCategoriesArray.current = [];
        }
    }, [isOpen, selectedCategory]);

    /*
     * React on changes in the venue prop.
     * Deselect category and clear results list.
     */
    useEffect(() => {
        if (selectedCategory && currentVenueName !== initialVenueName) {
            setSearchResults([]);
            setSelectedCategory(null);
        }
    }, [currentVenueName]);

    /*
     * React on changes in the app language. Any existing category search needs to update with translated Locations.
     */
    useEffect(() => {
        if (selectedCategory) {
            window.mapsindoors.services.LocationsService.once('update_completed', () => {
                if (isCurrentVisit()) searchFieldRef.current?.triggerSearch();
            });
        }
    }, [currentLanguage]);

    /*
     * Handle location hover.
     */
    useEffect(() => {
        mapsIndoorsInstance?.on('mouseenter', onMouseEnter);
        return () => {
            mapsIndoorsInstance?.off('mouseenter', onMouseEnter);
        }
    }, [mapsIndoorsInstance]);

    /*
     * Setup scroll buttons to scroll in search results list when in kiosk mode.
     */
    useEffect(() => {
        if (isOpen && isKioskContext && searchResults.length > 0) {
            const searchResultsElement = document.querySelector('.mapsindoors-map .search__results');
            scrollButtonsRef.current.scrollContainerElementRef = searchResultsElement;
        }
    }, [searchResults, isOpen]);

    /*
     * When useKeyboard parameter is present, add click event listener which determines when the keyboard should be shown or not.
     */
    useEffect(() => {
        if (useKeyboard) {
            const onClick = (event) => {
                // Use the closest() method to check if the element that has been clicked traverses the element and its parents
                // until it finds a node that matches the 'mi-keyboard' selector.
                // If the user clicks on the keyboard or the search fields, the keyboard should stay visible.
                if (event.target.closest('mi-keyboard') ||
                    event.target.tagName.toUpperCase() === 'MI-SEARCH' ||
                    event.target.tagName.toUpperCase() === 'INPUT') {
                    setIsKeyboardVisible(true)
                } else {
                    setIsKeyboardVisible(false);
                }
            };

            window.addEventListener('click', onClick, false);
            return () => {
                window.removeEventListener('click', onClick, false);
            };
        }
    }, [useKeyboard]);

    /*
     * React on changes in the selected category state.
     * If the selected category is present, get the filtered locations based on the selected category.
     */
    useEffect(() => {
        if (selectedCategory) {
            getFilteredLocations(selectedCategory);
        } else {
            categoryLocationsRef.current = [];
            requestedCategoryRef.current = null;
        }
    }, [selectedCategory]);

    /*
     * When the floor changes while a category is selected and no Location is open,
     * refit the map to the category Locations in the current building to keep the building from changing.
     */
    useEffect(() => {
        if (!isOpen || !mapsIndoorsInstance || !selectedCategory || currentLocation) return;

        const onFloorChanged = () => {
            if (isNavigatingToLocationRef.current) return;
            fitMapBoundsToLocations(categoryLocationsRef.current, true);
        };

        mapsIndoorsInstance.on('floor_changed', onFloorChanged);
        return () => {
            mapsIndoorsInstance.off('floor_changed', onFloorChanged);
        }
    }, [isOpen, mapsIndoorsInstance, selectedCategory, currentLocation, currentVenueName]);

    /*
     * Get the legend sections and determine
     * If the legend button should be shown.
     */
    useEffect(() => {
        if (kioskLocation) {
            setShowLegendButton(legendSections.length > 0);
        }
    }, [kioskLocation]);

    /**
     *
     */
    useEffect(() => {
        const childKeys = categories.find(([key]) => key === selectedCategory)?.[1]?.childKeys || [];
        setChildKeys(childKeys)
    }, [categories, selectedCategory]);

    /*
     * Get app config and determine if categories should be shown under the search field in kiosk mode.
     */
    useEffect(() => {
        setAreHorizontalCategoriesEnabled(appConfig?.appSettings?.areHorizontalCategoriesEnabled === true || appConfig?.appSettings?.areHorizontalCategoriesEnabled === 'true');
    }, [appConfig]);

    /**
     * Reset component state when search view is opened (returns from other views).
     * Since the component is never unmounted, we need to manually reset state.
     */
    useEffect(() => {
        if (isOpen) {
            // Reset local state to initial values
            setShowNotFoundMessage(false);
            setIsInputFieldInFocus(false);
            setShowAskWithAiButton(false);
            setShowMessageTooLongError(false);
            //setSearchDisabled(true);
            // Clear search results to show fresh state
            setSearchResults([]);
            // Clear search field if needed
            if (searchFieldRef.current) {
                skipHighlightRef.current = true;
                searchFieldRef.current.clear();
            }
        }
    }, [isOpen, setSearchResults]);

    const submitSearchToChat = useCallback((rawValue) => {
        if (!searchRef.current || !isCurrentVisit() || !onOpenChat) return;
        const searchValue = (rawValue || '').trim();
        if (!searchValue) return;
        if (searchValue.length > MAX_MESSAGE_LENGTH) {
            setShowMessageTooLongError(true);
            return;
        }
        setShowMessageTooLongError(false);
        setInitialMessage(searchValue);
        if (searchFieldRef.current) {
            skipHighlightRef.current = true;
            searchFieldRef.current.clear();
        }
        onOpenChat();
    }, [isCurrentVisit, onOpenChat, setInitialMessage]);

    /**
     * Handle Enter key press on search input field to open chat when "Ask with AI" button is visible.
     */
    useEffect(() => {
        if (!isAiChatEnabled || !searchInput || !isInputFieldInFocus || !showAskWithAiButton) {
            return;
        }

        const handleKeyDown = (event) => {
            if (event.key === 'Enter' && onOpenChat) {
                event.preventDefault();
                submitSearchToChat(event.target?.value || searchInput?.value || '');
            }
        };

        searchInput.addEventListener('keydown', handleKeyDown);

        return () => {
            if (searchInput) {
                searchInput.removeEventListener('keydown', handleKeyDown);
            }
        };
    }, [isAiChatEnabled, searchInput, isInputFieldInFocus, showAskWithAiButton, onOpenChat, submitSearchToChat]);


    return (
        <div className="search"
            ref={searchRef}
            style={calculateContainerStyle()}>

            { /* Search info which includes legend button if in a Kiosk context. */}

            <div className="search__info" style={{ gridTemplateColumns: isKioskContext && showLegendButton ? 'min-content 1fr min-content' : '1fr min-content' }}>
                {isKioskContext && showLegendButton && <button className="search__legend" onClick={() => setShowLegendDialog(true)} aria-label={t('Show legend')}><Legend /></button>}

                { /* Search field that allows users to search for locations (MapsIndoors Locations and external) */}
                <label className="search__label">
                    <span>{t('Search by name, category, building...')}</span>
                    <SearchField
                        ref={searchFieldRef}
                        mapsindoors={true}
                        placeholder={t('Search by name, category, building...')}
                        results={locations => onResults(locations)}
                        clicked={() => searchFieldClicked()}
                        inputFocused={() => searchInputFocused()}
                        cleared={() => cleared()}
                        changed={() => handleSearchChanged()}
                        category={selectedCategory}
                        disabled={!isOpen} // Disabled when not open to prevent content jumping, enabled when open for keyboard accessibility
                    />
                </label>
            </div>

            {/* Only show when AI chat is enabled, input is in focus and has more than 5 characters */}
            {isAiChatEnabled && isInputFieldInFocus && showAskWithAiButton && (
                <button
                    className="search__ask-ai-button"
                    style={{ '--ask-ai-button-primary-color': primaryColor }}
                    onClick={(e) => {
                        e.stopPropagation();
                        submitSearchToChat(searchInput?.value || searchFieldRef.current?.getValue() || '');
                    }} type="button" aria-label={t('Ask with AI')} title={t('Ask with AI')}>
                    <AskWithAiIcon />
                    {t('Ask with AI')}
                </button>
            )}

            {showMessageTooLongError && (
                <p className="search__error" role="alert">
                    {t('Chat message too long', { limit: MAX_MESSAGE_LENGTH })}
                </p>
            )}

            {/* Vertical list of Categories */}
            {/* Show full category list if (kiosk mode and showCategoriesUnderSearch is true) OR input is in focus, and only when searchResults are empty */}
            {(shouldShowCategoriesUnderSearch() || isInputFieldInFocus || isSheetExpanded) && !showNotFoundMessage && categories.length > 0 && searchResults.length === 0 && (
                <Categories
                    onSetSize={onSetSize}
                    searchFieldRef={searchFieldRef}
                    getFilteredLocations={(category) => getFilteredLocations(category)}
                    isOpen={!!selectedCategory}
                    topLevelCategory={true}
                    categoryOrientation={areHorizontalCategoriesEnabled ? 'horizontal' : 'vertical'}
                />
            )}

            {/* Message shown if no search results were found or if the ask with AI button is shown */}
            {!showAskWithAiButton && showNotFoundMessage && <p className="search__error" role="status" aria-live="polite"> {t('Nothing was found')}</p>}

            {/* When search results are found (category is selected or search term is used) */}
            {searchResults.length > 0 && (
                <div ref={searchResultsRef} tabIndex={-1} className={`search__results prevent-scroll${isKioskContext ? ' search__results--kiosk' : ''}`}>
                    <h2 className="search__sr-heading">{t('Search results')}</h2>

                    {/* Subcategories should only show if a top level category is selected and if that top level category has any childKeys */}
                    {selectedCategory && (
                        <Categories
                            handleBack={handleBack}
                            getFilteredLocations={(category) => getFilteredLocations(category)}
                            onLocationClicked={onLocationClicked}
                            childKeys={childKeys}
                            topLevelCategory={false}
                            selectedCategoriesArray={selectedCategoriesArray}
                            categoryOrientation={areHorizontalCategoriesEnabled ? 'horizontal' : 'vertical'}
                        />
                    )}

                    {/* Show locations when there are any searchResults */}
                    {searchResults.map(location =>
                        <ListItemLocation
                            key={location.id}
                            location={location}
                            locationClicked={() => onLocationClicked(location)}
                            isHovered={location?.id === hoveredLocation?.id}
                        />
                    )}

                    {searchResults.length < revealedResults.locations.length && (
                        <button type="button" className="search__show-more" onClick={showMoreResults}>
                            {t('Show more results')}
                        </button>
                    )}
                </div>
            )}

            { /* Keyboard */}

            {isKeyboardVisible && isDesktop && <Keyboard ref={keyboardRef} searchInputElement={searchInput}></Keyboard>}

            { /* Buttons to scroll in the list of search results if in kiosk context */}

            {isOpen && isKioskContext && searchResults.length > 0 && createPortal(
                <div className="search__scroll-buttons">
                    <mi-scroll-buttons ref={scrollButtonsRef}></mi-scroll-buttons>
                </div>,
                document.querySelector('.mapsindoors-map')
            )}
        </div>
    )
}

export default Search;