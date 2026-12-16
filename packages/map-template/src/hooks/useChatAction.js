import { useCallback, useLayoutEffect, useRef } from 'react';
import { atom, useStore } from 'jotai';
import mapResetState from '../atoms/mapResetState';

export const chatVisitState = atom(0);

// SDK operations can resolve after navigation or a reset, even when fetch has been aborted.
export function useChatAction() {
    const store = useStore();
    const action = useRef();
    useLayoutEffect(() => {
        const cancel = () => action.current?.abort();
        window.addEventListener('popstate', cancel);
        window.addEventListener('pagehide', cancel);
        const unsubscribe = store.sub(chatVisitState, cancel);
        const unsubscribeMap = store.sub(mapResetState, cancel);
        return () => {
            window.removeEventListener('popstate', cancel);
            window.removeEventListener('pagehide', cancel);
            unsubscribe();
            unsubscribeMap();
            cancel();
        };
    }, [store]);

    return useCallback(() => {
        action.current?.abort();
        action.current = new AbortController();
        return action.current.signal;
    }, []);
}
