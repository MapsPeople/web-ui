import { useEffect, useRef } from 'react';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import venuesInSolutionState from '../atoms/venuesInSolutionState';
import currentVenueNameState from '../atoms/currentVenueNameState';
import mapsIndoorsInstanceState from '../atoms/mapsIndoorsInstanceState';
import appConfigState from '../atoms/appConfigState';
import categoriesState from '../atoms/categoriesState';
import searchResultsState from '../atoms/searchResultsState';
import searchInputState from '../atoms/searchInputState';
import initialVenueNameState from '../atoms/initialVenueNameState';
import venueListState from '../atoms/venueListState';
import maxBoundsState from '../atoms/maxBoundsState';
import { isInsideMaxBounds } from '../helpers/GetMaxBounds';
import floorState from '../atoms/floorState';
import locationIdState from '../atoms/locationIdState';
import kioskOriginLocationIdState from '../atoms/kioskOriginLocationIdState';
import directionsFromState from '../atoms/directionsFromState';
import setFloorWhenMapReady from '../helpers/setFloorWhenMapReady';

/**
 * Hook to handle the current Venue in the app based on the venue prop or other ways to set the Venue.
 *
 * Handles side effects when a Venue changes.
 *
 * @returns {[function, function]} - Function to set the current Venue (by providing the Venue name) and a function to force Categories to be updated.
 */
export const useCurrentVenue = () => {

    const [currentVenueName, setCurrentVenueName] = useAtom(currentVenueNameState);
    const [venuesInSolution, setVenuesInSolution] = useAtom(venuesInSolutionState);
    const venueList = useAtomValue(venueListState);
    const mapsIndoorsInstance = useAtomValue(mapsIndoorsInstanceState);
    const appConfig = useAtomValue(appConfigState);
    const maxBounds = useAtomValue(maxBoundsState);
    const setCategories = useSetAtom(categoriesState);
    const setSearchResults = useSetAtom(searchResultsState);
    const searchInput = useAtomValue(searchInputState);
    const [initialVenueName, setInitialVenueName] = useAtom(initialVenueNameState);
    const syncedVenueIdRef = useRef(null);
    const floor = useAtomValue(floorState);
    const locationId = useAtomValue(locationIdState);
    const kioskOriginLocationId = useAtomValue(kioskOriginLocationIdState);
    const directionsFrom = useAtomValue(directionsFromState);
    const initialFloorAppliedRef = useRef(false);
    const currentMapsIndoorsInstanceRef = useRef(null);
    
    /*
     * The MapsIndoors instance is deallocated when it is replaced or the map unmounts, so a floor applied later must not use it.
     */
    useEffect(() => {
        currentMapsIndoorsInstanceRef.current = mapsIndoorsInstance;

        return () => {
            currentMapsIndoorsInstanceRef.current = null;
        };
    }, [mapsIndoorsInstance]);

    /*
     * Responsible for setting the Venue state whenever venueName changes (and all Venues in the Solution are loaded).
     */
    useEffect(() => {
        if (!currentVenueName && venueList.length) {
            setCurrentVenueName(getVenueToSet()?.name);
        }
    }, [currentVenueName, venueList]);

    /*
     * Make sure to store the initial venue for later use when eg. resetting.
     */
    useEffect(() => {
        if (currentVenueName && !initialVenueName) {
            setInitialVenueName(currentVenueName);
        }
    }, [currentVenueName]);

    /*
     * Apply side effects when the venue changes:
     *  - Instruct the MapsIndoors SDK to internally change Venue.
     *  - Update Categories. We only want to show categories for which Locations in the current Venue exist.
     *  - Clear search results.
     *  - Clear search input field.
     */
    useEffect(() => {
        if (!mapsIndoorsInstance || !currentVenueName || !appConfig) return;

        const fullVenue = venuesInSolution.find(v => v.name?.toLowerCase() === currentVenueName.toLowerCase());

        if (fullVenue) {
            if (syncedVenueIdRef.current && syncedVenueIdRef.current !== fullVenue.id) {
                window.mapsindoors.MapsIndoors.removeVenuesToSync(syncedVenueIdRef.current);
            }
            window.mapsindoors.MapsIndoors.addVenuesToSync(fullVenue.id);
            syncedVenueIdRef.current = fullVenue.id;
            mapsIndoorsInstance.setVenue(fullVenue);
            // setVenue resets the floor to the Venue's default floor, so apply the floor prop after it,
            // and only once the map is ready so the SDK's default floor does not replace it.
            // Only on the first Venue load: later Venue switches should use the Venue's default floor.
            if (!initialFloorAppliedRef.current) {
                initialFloorAppliedRef.current = true;
                if (floor !== null && floor !== undefined && !locationId && !kioskOriginLocationId && !directionsFrom) {
                    // Only pass floors that exist in the Venue to the SDK: an unknown floor index breaks it.
                    // Otherwise keep the Venue's default floor that setVenue applied.
                    window.mapsindoors.services.VenuesService.getBuildings(fullVenue.id).then(buildings => {
                        if (mapsIndoorsInstance.getVenue()?.id !== fullVenue.id) return;
                        if (buildings.some(building => building.floors?.[floor])) {
                            const isCurrent = () =>
                                currentMapsIndoorsInstanceRef.current === mapsIndoorsInstance && mapsIndoorsInstance.getVenue()?.id === fullVenue.id;
                            // A building in view that doesn't have the floor keeps its default floor.
                            setFloorWhenMapReady(mapsIndoorsInstance, floor, isCurrent, true);
                        } else {
                            console.warn(`[MapTemplate] Floor ${floor} does not exist in Venue "${fullVenue.name}". Using the Venue's default floor.`);
                        }
                    });
                }
            }
            updateCategories();
            setSearchResults([]);
            if (searchInput) searchInput.value = '';
        } else if (venueList.length) {
            // Full object not loaded yet — fetch on demand, add to state, re-trigger this effect
            const venueEntry = venueList.find(v => v.name?.toLowerCase() === currentVenueName.toLowerCase());
            if (venueEntry && !venuesInSolution.some(v => v.id === venueEntry.id)) {
                window.mapsindoors.services.VenuesService.getVenue(venueEntry.id).then(venue => {
                    if (venue) {
                        setVenuesInSolution(prev => [...prev, venue]);
                    } else {
                        console.warn(`[useCurrentVenue] Failed to fetch venue for id: ${venueEntry.id}`);
                    }
                });
            }
        }
    }, [mapsIndoorsInstance, currentVenueName, venuesInSolution, appConfig]);

    /*
     * Remove the synced Venue when the Map Template unmounts.
     * The SDK keeps the Venues to sync globally, and a leftover Venue limits getVenues() to that Venue for the next Map Template mounted on the page.
     */
    useEffect(() => () => {
        if (syncedVenueIdRef.current) {
            window.mapsindoors?.MapsIndoors?.removeVenuesToSync(syncedVenueIdRef.current);
        }
    }, []);

    /**
     * Used when there is no set venue.
     * Calculates which venue to set based on number of venues and alphabetic order.
     */
    const getVenueToSet = () => {
        if (venueList.length === 1) {
            return venueList[0];
        }
        return [...venueList].sort((a, b) => a.name.localeCompare(b.name))[0];
    };

    /**
     * Generates a list of categories that exist on Locations in the current Venue.
     * To obtain `childKeys`, we fetch all categories from `SolutionsService.getCategories()`.
     * We then compare category keys from `mainMenu` and the fetched categories, and apply the corresponding `childKeys` to the relevant items.
     */
    const updateCategories = async () => {
        const categories = await window?.mapsindoors?.services?.SolutionsService?.getCategories();
        const mainMenu = appConfig?.menuInfo?.mainmenu ?? [];
        const categoriesMap = new Map(
            categories.map(category => [category.key, category.childKeys])
        );

        const categoriesWithChildKeys = mainMenu.map(item => ({
            ...item,
            childKeys: categoriesMap.get(item.categoryKey) ?? []
        }));

        // The venue parameter in the SDK's getLocations method is case sensitive.
        // So when the currentVenueName is set based on a Locations venue property, the casing may differ.
        // Thus we look up the venue case-insensitively and prefer its id, which is not subject to casing issues.
        if (!currentVenueName) {
            setCategories([]);
            return;
        }
        const venueEntry = venueList.find(v => v.name?.toLowerCase() === currentVenueName.toLowerCase());
        const venueIdentifier = venueEntry?.id ?? venueEntry?.name ?? currentVenueName;
        window.mapsindoors.services.LocationsService.getLocations({ venue: venueIdentifier }).then(locationsInVenue => {
            let uniqueCategories = new Map();
            for (const location of locationsInVenue.filter(location => isInsideMaxBounds(location, maxBounds))) {
                const keys = Object.keys(location.properties.categories);

                for (const key of keys) {
                    // Get the categories from the App Config that have a matching key.
                    if (mainMenu) {
                        const appConfigCategory = categoriesWithChildKeys.find(category => category.categoryKey === key);

                        if (appConfigCategory) {
                            uniqueCategories.set(appConfigCategory.categoryKey, { displayName: location.properties.categories[key], iconUrl: appConfigCategory?.iconUrl, childKeys: appConfigCategory?.childKeys ?? [] })
                        }
                    }
                }
            }

            // Sort categories by the place in the mainmenu array. Use index to do that.
            const sortedCategories = Array.from(uniqueCategories).sort((a, b) => {
                const orderA = appConfig.menuInfo?.mainmenu?.findIndex(category => category.categoryKey === a[0]);
                const orderB = appConfig.menuInfo?.mainmenu?.findIndex(category => category.categoryKey === b[0]);
                return orderA - orderB;
            });

            setCategories(sortedCategories);
        });
    };

    return [setCurrentVenueName, updateCategories];
}
