import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** Base surface of the app: rounded card on the canvas. */
export function Panel({ className, ...props }: ComponentProps<'section'>) {
    return <section className={cn('rounded-panel border border-surface-border bg-surface', className)} {...props} />;
}
