import { useState } from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';

/** Also read by the inline script in app/layout.tsx, which applies the theme before first paint. */
const THEME_STORAGE_KEY = 'fincontrol-theme';

function readPreference(): ThemePreference {
    try {
        const value = localStorage.getItem(THEME_STORAGE_KEY);
        return value === 'light' || value === 'dark' ? value : 'system';
    } catch {
        return 'system';
    }
}

function applyTheme(preference: ThemePreference) {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const dark = preference === 'dark' || (preference === 'system' && prefersDark);
    document.documentElement.classList.toggle('dark', dark);
    // Status bar / browser chrome color: matches --canvas (same values as the layout script).
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b0d11' : '#f6f6f3');
}

/** Light/dark/system preference, persisted per browser. System changes are tracked by the layout script. */
export function useTheme(): [ThemePreference, (preference: ThemePreference) => void] {
    const [preference, setPreference] = useState<ThemePreference>(readPreference);

    const update = (next: ThemePreference) => {
        setPreference(next);
        try {
            if (next === 'system') localStorage.removeItem(THEME_STORAGE_KEY);
            else localStorage.setItem(THEME_STORAGE_KEY, next);
        } catch {
            // Storage blocked: the choice still applies for this visit.
        }
        applyTheme(next);
    };

    return [preference, update];
}
