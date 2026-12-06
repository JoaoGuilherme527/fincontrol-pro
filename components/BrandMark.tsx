import { useId } from 'react';
import { cn } from '@/lib/utils';

const SIZES = {
    sm: 'size-9',
    md: 'size-10',
    lg: 'size-16',
};

/**
 * The circle + rising arrow, drawn on a 64×64 grid. The trend line breaks out of the circle
 * through the gap at the top right. Shared by the app tile, the monochrome mark and app/icon.svg.
 */
export function LogoGlyph({ strokeWidth = 4.5 }: { strokeWidth?: number }) {
    return (
        <g fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
            {/* Circle open between ~1 and ~3 o'clock */}
            <path d="M48.4 36.4A17 17 0 1 1 41.5 17.9" />
            {/* Rising zigzag that leaves the circle as an arrow */}
            <path d="M21.5 37.5 28 30.5l5.5 5.5L46 22.5" />
            <path d="M38.5 21.5H47v8.5" />
        </g>
    );
}

/** App icon: blue → cyan rounded tile with the white glyph. Works in light and dark. */
export function BrandMark({ size = 'md', className }: { size?: keyof typeof SIZES; className?: string }) {
    const gradient = useId();
    return (
        <svg viewBox="0 0 64 64" aria-hidden="true" className={cn('shrink-0 text-white', SIZES[size], className)}>
            <defs>
                <linearGradient id={gradient} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
                    <stop offset="0" stopColor="#1E5BD8" />
                    <stop offset="1" stopColor="#4FB8F0" />
                </linearGradient>
            </defs>
            <rect width="64" height="64" rx="15" fill={`url(#${gradient})`} />
            <LogoGlyph />
        </svg>
    );
}

/** Logo tile + "FinControl Pro" wordmark ("Pro" in brand blue, cyan in dark mode). */
export function BrandLogo({ className }: { className?: string }) {
    return (
        <div className={cn('flex items-center gap-3', className)}>
            <BrandMark />
            <span className="text-lg font-semibold tracking-tight whitespace-nowrap">
                FinControl <span className="text-brand-text">Pro</span>
            </span>
        </div>
    );
}
