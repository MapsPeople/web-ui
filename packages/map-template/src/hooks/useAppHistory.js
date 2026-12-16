import { useLayoutEffect, useState, useRef } from 'react';

const appViews = {
    SEARCH: undefined, // undefined as the initial "app state" is easier to work with
    EXTERNALIDS: 'EXTERNALIDS',
    VENUE_SELECTOR: 'VENUE_SELECTOR',
    LOCATION_DETAILS: 'LOCATION_DETAILS',
    WAYFINDING: 'WAYFINDING',
    DIRECTIONS: 'DIRECTIONS',
    CHAT: 'CHAT',
};

/**
 * Hook to handle browser history and make browser back/forward buttons work without having
 * an actual router that modifies the URL.
 */
export const useAppHistory = () => {
    // Only the current mount can resolve browser entries to visit data.
    const entries = useRef(new Map());

    const visitEntries = entries.current;
    const [currentAppView, setCurrentAppView] = useState(undefined);
    const [currentAppViewPayload, setCurrentAppViewPayload] = useState();
    const [initialAppView, setInitialAppView] = useState(null);

    useLayoutEffect(() => {
        function popstateHandler(event) {
            const entry = entries.current.get(event.state?.entryId);
            setCurrentAppView(entry?.value);
            setCurrentAppViewPayload(entry?.payload);
        }

        window.addEventListener('popstate', popstateHandler);

        return () => {
            window.removeEventListener('popstate', popstateHandler);
        }
    }, []);

    /**
     * Push an app view to the history.
     *
     * @param {string} value - one of appViews
     * @param {any} [payload] - optional payload (state).
     */
    const pushAppView = (value, payload) => {
        if (visitEntries !== entries.current) return;
        const entryId = crypto.getRandomValues(new Uint32Array(4)).join('-');
        window.history.pushState({ entryId }, '');
        visitEntries.set(entryId, { value, payload });
        setCurrentAppView(value);
        if (initialAppView === null) {
            setInitialAppView({ value, payload });
        }
    }

    /**
     * Trigger going back in browser history.
     */
    const goBack = () => {
        window.history.back();
    };

    /**
     * Push the initial app view in order to appear to reset the app.
     */
    const resetAppHistory = (newVisit = false) => {
        if (newVisit) {
            entries.current.clear();
            entries.current = new Map();
            setCurrentAppViewPayload(undefined);
            setInitialAppView({ value: appViews.SEARCH });
            setCurrentAppView(appViews.SEARCH);
            try {
                window.history.replaceState(null, '');
            } catch {
                // A page being hidden can already be inactive. Its entry IDs are invalidated above.
            }
            return;
        }
        if (initialAppView?.value === appViews.CHAT) pushAppView(appViews.SEARCH);
        else pushAppView(initialAppView?.value, initialAppView?.payload);
    };

    return [pushAppView, goBack, currentAppView, currentAppViewPayload, appViews, resetAppHistory];
}
