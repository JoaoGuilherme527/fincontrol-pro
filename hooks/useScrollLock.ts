import { useEffect } from 'react';

let locks = 0;
let savedScrollY = 0;
let savedStyle = '';

/**
 * Stops the page behind a modal or sheet from scrolling. iOS Safari ignores
 * `overflow: hidden` on the body, so the body is pinned with `position: fixed` at the current
 * scroll offset and restored on release. Nested locks (a confirm over a sheet) share one pin.
 */
export function useScrollLock(active = true) {
    useEffect(() => {
        if (!active) return;
        const body = document.body;
        if (locks === 0) {
            savedScrollY = window.scrollY;
            savedStyle = body.getAttribute('style') ?? '';
            body.style.position = 'fixed';
            body.style.top = `-${savedScrollY}px`;
            body.style.left = '0';
            body.style.right = '0';
            body.style.width = '100%';
            body.style.overflow = 'hidden';
        }
        locks += 1;
        return () => {
            locks -= 1;
            if (locks > 0) return;
            if (savedStyle) body.setAttribute('style', savedStyle);
            else body.removeAttribute('style');
            window.scrollTo(0, savedScrollY);
        };
    }, [active]);
}
