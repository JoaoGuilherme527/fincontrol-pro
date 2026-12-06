'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-ghost';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
    primary: 'bg-brand text-brand-foreground shadow-lg shadow-brand/20 hover:bg-brand-hover',
    secondary: 'border border-surface-border bg-surface-solid hover:bg-canvas',
    ghost: 'text-muted-ink hover:bg-canvas-foreground/[0.05] hover:text-canvas-foreground',
    danger: 'bg-danger text-danger-foreground hover:brightness-110',
    'danger-ghost': 'border border-danger-border text-danger hover:bg-danger-soft',
};

/** Shared button look: 44px minimum touch target, 14px radius. */
export function buttonClass(variant: ButtonVariant = 'primary', className?: string): string {
    return cn(
        'inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-card px-4 font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-60',
        BUTTON_VARIANTS[variant],
        className
    );
}

/** Text inputs and selects: 44px tall, 10px radius. */
export const INPUT_CLASS =
    'h-11 w-full min-w-0 rounded-chip border border-surface-border bg-surface-solid px-3 text-base text-canvas-foreground placeholder:text-muted-ink/70 transition-colors hover:border-canvas-foreground/20 aria-invalid:border-danger';

export function Field({ label, htmlFor, hint, children, className }: { label: string; htmlFor?: string; hint?: string; children: ReactNode; className?: string }) {
    return (
        <div className={cn('min-w-0', className)}>
            <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium">
                {label}
            </label>
            {children}
            {hint && <p className="mt-1.5 text-sm text-muted-ink">{hint}</p>}
        </div>
    );
}

interface DialogProps {
    title: string;
    description?: ReactNode;
    onClose: () => void;
    children?: ReactNode;
    /** Buttons pinned at the bottom (stay visible while the body scrolls). */
    footer?: ReactNode;
    /** Alert dialogs (confirmations) are not closed by tapping outside. */
    role?: 'dialog' | 'alertdialog';
    className?: string;
}

/**
 * Modal that is a bottom sheet on phones (thumb reach, keyboard friendly) and a centered card from
 * md up. Locks page scroll, closes on Esc, focuses the first field and gives focus back on close.
 */
export function Dialog({ title, description, onClose, children, footer, role = 'dialog', className }: DialogProps) {
    const titleId = useId();
    const panelRef = useRef<HTMLDivElement>(null);
    const onCloseRef = useRef(onClose);
    useEffect(() => {
        onCloseRef.current = onClose;
    });

    useEffect(() => {
        const previous = document.activeElement as HTMLElement | null;
        const panel = panelRef.current;
        // On touch screens focusing a field would pop the keyboard over the sheet, so focus the sheet.
        const touch = window.matchMedia('(pointer: coarse)').matches;
        const first = touch ? panel : (panel?.querySelector<HTMLElement>('[data-autofocus], input, select, textarea') ?? panel);
        first?.focus({ preventScroll: true });

        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.stopPropagation();
                onCloseRef.current();
            }
            if (event.key === 'Tab' && panel) trapFocus(event, panel);
        };
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('keydown', onKeyDown);
            document.body.style.overflow = overflow;
            previous?.focus?.({ preventScroll: true });
        };
    }, []);

    return (
        <div className="fixed inset-0 z-[70] flex items-end justify-center md:items-center md:p-6">
            <div
                aria-hidden="true"
                onClick={role === 'dialog' ? onClose : undefined}
                className="absolute inset-0 bg-black/45 animate-in fade-in duration-200 motion-reduce:animate-none"
            />
            <div
                ref={panelRef}
                role={role}
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
                className={cn(
                    'relative flex max-h-[92dvh] w-full flex-col rounded-t-[24px] border border-surface-border bg-surface-solid text-canvas-foreground shadow-2xl outline-none',
                    'animate-in slide-in-from-bottom duration-300 ease-[var(--ease-spring)] motion-reduce:animate-none',
                    'md:max-h-[85dvh] md:max-w-lg md:rounded-panel md:slide-in-from-bottom-0 md:fade-in md:zoom-in-95 md:duration-200',
                    className
                )}
            >
                <span aria-hidden="true" className="mx-auto mt-3 block h-1.5 w-10 shrink-0 rounded-full bg-canvas-foreground/15 md:hidden" />
                <header className="flex items-start gap-3 px-5 pt-4 md:px-6 md:pt-6">
                    <div className="min-w-0 flex-1">
                        <h2 id={titleId} className="text-xl font-bold tracking-tight">
                            {title}
                        </h2>
                        {description && <div className="mt-1 text-muted-ink">{description}</div>}
                    </div>
                    <button type="button" onClick={onClose} aria-label="Fechar" className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-card text-muted-ink transition-colors hover:bg-canvas hover:text-canvas-foreground">
                        <X size={20} />
                    </button>
                </header>
                {children && <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-4 pb-2 md:px-6">{children}</div>}
                {footer && (
                    <footer className="flex flex-col-reverse gap-2 px-5 pt-3 pb-[max(env(safe-area-inset-bottom),1.25rem)] sm:flex-row sm:justify-end md:px-6 md:pb-6">
                        {footer}
                    </footer>
                )}
            </div>
        </div>
    );
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function trapFocus(event: KeyboardEvent, panel: HTMLElement) {
    const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
    }
}
