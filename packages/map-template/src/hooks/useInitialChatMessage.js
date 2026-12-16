import { useMemo } from 'react';
import { atom, useStore } from 'jotai';

export const initialChatMessageState = atom('');

export const useInitialChatMessage = () => {
    const store = useStore();
    return useMemo(() => ({
        getInitialMessage: () => store.get(initialChatMessageState),
        setInitialMessage: message => store.set(initialChatMessageState, message || ''),
        clearInitialMessage: () => store.set(initialChatMessageState, '')
    }), [store]);
};
