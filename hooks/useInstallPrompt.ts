import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallPlatform = 'installed' | 'android' | 'ios' | 'unsupported';

function detectPlatform(): InstallPlatform {
    if (typeof window === 'undefined') return 'unsupported';
    const standalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) return 'installed';
    const ua = navigator.userAgent;
    // iPadOS 13+ reports itself as Macintosh; touch support tells them apart.
    const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    return isIOS ? 'ios' : 'unsupported';
}

/**
 * Install state of the PWA. Android/Chromium expose a native prompt (`install`);
 * iOS has none, so the UI must explain "Compartilhar → Adicionar à Tela de Início".
 */
export function useInstallPrompt() {
    // Only rendered after login (client-side), so reading navigator during init is safe.
    const [platform, setPlatform] = useState<InstallPlatform>(detectPlatform);
    const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);

    useEffect(() => {
        const onPrompt = (event: Event) => {
            event.preventDefault();
            setDeferred(event as BeforeInstallPromptEvent);
            setPlatform('android');
        };
        const onInstalled = () => {
            setDeferred(null);
            setPlatform('installed');
        };
        window.addEventListener('beforeinstallprompt', onPrompt);
        window.addEventListener('appinstalled', onInstalled);
        return () => {
            window.removeEventListener('beforeinstallprompt', onPrompt);
            window.removeEventListener('appinstalled', onInstalled);
        };
    }, []);

    const install = async () => {
        if (!deferred) return false;
        await deferred.prompt();
        const { outcome } = await deferred.userChoice;
        setDeferred(null);
        return outcome === 'accepted';
    };

    return { platform, canPrompt: deferred !== null, install };
}
