import { TYPE_TEXT, TypeIcon } from '@/components/TypeIcon';
import { formatBRL, formatSignedBRL } from '@/lib/currency';
import { relativeDay } from '@/lib/dashboard';
import { formatDate, formatShortDate } from '@/lib/period';
import type { Transaction } from '@/lib/types';
import { cn } from '@/lib/utils';
import { isBill, isOverdue, isPending } from '@/lib/bills';
import { CircleCheck } from 'lucide-react';
import { OverdueBadge, PAY_BUTTON_SPACER, PayButton, dueLabel } from '@/components/BillStatus';

/** Entries get "+", spending "−"; investments are money kept, so no sign. */
export function signedAmount(t: Transaction): string {
    if (t.type === 'income') return formatSignedBRL(t.amount, '+');
    if (t.type === 'expense') return formatSignedBRL(t.amount, '−');
    return formatBRL(t.amount);
}

interface TransactionRowProps {
    transaction: Transaction;
    onClick?: () => void;
    /** Pending bills get a "Pagar" button that calls this. */
    onPay?: (transaction: Transaction) => void;
    /** Always the two-line layout, for narrow panels on desktop. */
    compact?: boolean;
}

/** Bill status line: "Vencida em 04/12", "A pagar · vence 15/12", "Paga em 05/12". */
function billStatus(t: Transaction) {
    if (isPending(t)) {
        const overdue = isOverdue(t);
        return (
            <span className={cn('font-medium', overdue ? 'text-danger' : 'text-muted-ink')}>
                {overdue ? dueLabel(t) : `A pagar · ${dueLabel(t).toLowerCase()}`}
            </span>
        );
    }
    if (isBill(t)) {
        return (
            <span className="inline-flex items-center gap-1 text-income">
                <CircleCheck size={14} aria-hidden="true" />
                {t.paid_at ? `Paga em ${formatShortDate(t.paid_at)}` : 'Paga'}
            </span>
        );
    }
    return null;
}


/**
 * One transaction in a list. Desktop: icon, description, category pill, date, amount.
 * Mobile (or compact): two lines, "Categoria · hoje" under the description.
 * Bills show their status; pending ones get a "Pagar" button.
 */
export function TransactionRow({ transaction: t, onClick, onPay, compact = false }: TransactionRowProps) {
    const overdue = isOverdue(t);
    const status = billStatus(t);
    return (
        <div className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-2">
            <button
                type="button"
                onClick={onClick}
                aria-label={`Editar ${t.description}`}
                className={cn(
                    'grid min-h-14 min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-card px-2 py-3 text-left transition-colors hover:bg-canvas-foreground/[0.03]',
                    !compact && 'md:grid-cols-[auto_minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:gap-4'
                )}
            >
                <TypeIcon type={t.type} size="md" />
                <span className="min-w-0">
                    <span className="flex items-center gap-2">
                        <span className="truncate font-medium">{t.description}</span>
                        {overdue && <OverdueBadge />}
                    </span>
                    <span className={cn('block truncate text-sm text-muted-ink', !compact && 'md:hidden')}>
                        {status ?? `${t.category} · ${relativeDay(t.date)}`}
                    </span>
                </span>
                {!compact && (
                    <>
                        <span className="hidden md:block">
                            <span className="inline-block max-w-full truncate rounded-full bg-canvas-foreground/[0.06] px-3 py-1 text-sm text-muted-ink">
                                {t.category}
                            </span>
                        </span>
                        <span className="hidden text-muted-ink tabular-nums md:block">
                            {formatDate(t.date)}
                            {status && <span className="block text-sm">{status}</span>}
                        </span>
                    </>
                )}
                <span className={cn('text-right font-semibold whitespace-nowrap tabular-nums', TYPE_TEXT[t.type])}>{signedAmount(t)}</span>
            </button>
            {onPay && (isPending(t) ? <PayButton transaction={t} onPay={onPay} /> : <span aria-hidden="true" className={PAY_BUTTON_SPACER} />)}
        </div>
    );
}
