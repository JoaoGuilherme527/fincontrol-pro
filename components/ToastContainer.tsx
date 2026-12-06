'use client';

import { useToast } from '@/contexts/ToastContext';
import { CheckCircle, Info, X, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

const ICONS = {
    success: <CheckCircle size={20} className="text-income" aria-hidden="true" />,
    error: <XCircle size={20} className="text-danger" aria-hidden="true" />,
    info: <Info size={20} className="text-muted-ink" aria-hidden="true" />,
};

/** Floating opaque toasts (legible over any content): top on mobile, bottom-right on desktop. The icon carries the meaning. */
export function ToastContainer() {
    const { toasts, removeToast } = useToast();

    return (
        <div
            aria-live="polite"
            className="pointer-events-none fixed inset-x-4 top-4 z-[60] mx-auto flex max-w-sm flex-col gap-2 md:inset-x-auto md:top-auto md:right-6 md:bottom-6 md:mx-0"
        >
            {toasts.map(toast => (
                <div
                    key={toast.id}
                    role={toast.type === 'error' ? 'alert' : 'status'}
                    className={cn(
                        'pointer-events-auto border border-surface-border bg-surface-solid shadow-xl shadow-black/15 flex items-start gap-3 rounded-card p-4 text-canvas-foreground',
                        'animate-in fade-in slide-in-from-top-2 duration-300 motion-reduce:animate-none md:slide-in-from-bottom-2'
                    )}
                >
                    <span className="shrink-0 pt-0.5">{ICONS[toast.type]}</span>
                    <p className="flex-1 text-sm font-medium wrap-break-word">{toast.message}</p>
                    <button
                        type="button"
                        onClick={() => removeToast(toast.id)}
                        aria-label="Fechar aviso"
                        className="shrink-0 text-muted-ink transition-colors hover:text-canvas-foreground"
                    >
                        <X size={16} />
                    </button>
                </div>
            ))}
        </div>
    );
}
