import { useEffect } from 'react';
import { useAtomValue } from 'jotai';
import isMapReadyState from '../atoms/isMapReadyState';
import timeoutState from '../atoms/timoutState';

/** Run the reset synchronously when the inactivity timer expires. */
export function useInactive(onInactive) {
    const isMapReady = useAtomValue(isMapReadyState);
    const timeout = useAtomValue(timeoutState);

    useEffect(() => {
        if (!onInactive || !isMapReady || !Number.isFinite(timeout) || timeout <= 0) {
            return;
        }

        let timer;

        const handleUserEvent = () => {
            window.clearTimeout(timer);
            timer = window.setTimeout(onInactive, timeout * 1000);
        };

        timer = window.setTimeout(onInactive, timeout * 1000);

        window.addEventListener('mousemove', handleUserEvent);
        window.addEventListener('mousedown', handleUserEvent);
        window.addEventListener('resize', handleUserEvent);
        window.addEventListener('keydown', handleUserEvent);
        window.addEventListener('touchstart', handleUserEvent);
        window.addEventListener('wheel', handleUserEvent);

        return () => {
            window.removeEventListener('mousemove', handleUserEvent);
            window.removeEventListener('mousedown', handleUserEvent);
            window.removeEventListener('resize', handleUserEvent);
            window.removeEventListener('keydown', handleUserEvent);
            window.removeEventListener('touchstart', handleUserEvent);
            window.removeEventListener('wheel', handleUserEvent);
            window.clearTimeout(timer);
        };
    }, [timeout, isMapReady, onInactive]);
}
