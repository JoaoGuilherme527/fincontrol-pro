import { TYPE_TEXT, TypeIcon } from '@/components/TypeIcon';
import { formatBRL, formatSignedBRL } from '@/lib/currency';
import { relativeDay } from '@/lib/dashboard';
import { formatDate } from '@/lib/period';
import type { Transaction } from '@/lib/types';
import { cn } from '@/lib/utils';

/** Entries get "+", spending "−"; investments are money kept, so no sign. */
export function signedAmount(t: Transaction): string {
    if (t.type === 'income') return formatSignedBRL(t.amount, '+');
    if (t.type === 'expense') return formatSignedBRL(t.amount, '−');
    return formatBRL(t.amount);
}

interface TransactionRowProps {
    transaction: Transaction;
    onClick?: () => void;
    /** Always the two-line layout, for narrow panels on desktop. */
    compact?: boolean;
}

/**
 * One transaction in a list. Desktop: icon, description, category pill, date, amount.
 * Mobile (or compact): two lines, "Categoria · hoje" under the description.
 */
export function TransactionRow({ transaction: t, onClick, compact = false }: TransactionRowProps) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-label={`Editar ${t.description}`}
            className={cn(
                '-mx-2 grid min-h-14 w-[calc(100%+1rem)] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-card px-2 py-3 text-left transition-colors hover:bg-canvas-foreground/[0.03]',
                !compact && 'md:grid-cols-[auto_minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:gap-4'
            )}
        >
            <TypeIcon type={t.type} size="md" />
            <span className="min-w-0">
                <span className="block truncate font-medium">{t.description}</span>
                <span className={cn('block truncate text-sm text-muted-ink', !compact && 'md:hidden')}>
                    {t.category} · {relativeDay(t.date)}
                </span>
            </span>
            {!compact && (
                <>
                    <span className="hidden md:block">
                        <span className="inline-block max-w-full truncate rounded-full bg-canvas-foreground/[0.06] px-3 py-1 text-sm text-muted-ink">
                            {t.category}
                        </span>
                    </span>
                    <span className="hidden text-muted-ink tabular-nums md:block">{formatDate(t.date)}</span>
                </>
            )}
            <span className={cn('text-right font-semibold whitespace-nowrap tabular-nums', TYPE_TEXT[t.type])}>{signedAmount(t)}</span>
        </button>
    );
}
