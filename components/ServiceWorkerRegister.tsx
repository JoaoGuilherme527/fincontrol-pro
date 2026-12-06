'use client';

import { useEffect } from 'react';

/**
 * Registers /sw.js in production so the app can be installed and opens offline.
 * Outside production it removes any worker left from a previous `next start` on the same
 * origin: dev file names are not content-hashed, so a cache-first worker would keep serving
 * stale CSS/JS after every change.
 */
export function ServiceWorkerRegister() {
    useEffect(() => {
        if (!('serviceWorker' in navigator)) return;
        if (process.env.NODE_ENV !== 'production') {
            navigator.serviceWorker.getRegistrations().then(registrations => registrations.forEach(registration => registration.unregister()));
            if ('caches' in window) {
                caches.keys().then(keys => keys.filter(key => key.startsWith('fincontrol-')).forEach(key => caches.delete(key)));
            }
            return;
        }
        navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => {});
    }, []);
    return null;
}
