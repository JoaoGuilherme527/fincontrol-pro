import { CircleCheck } from 'lucide-react';
import { isOverdue } from '@/lib/bills';
import { formatShortDate, todayKey } from '@/lib/period';
import type { Transaction } from '@/lib/types';

/** Red "Vencida" tag for unpaid bills past their due date. */
export function OverdueBadge() {
    // Phones show "Vencida em 04/12" on the second line instead, so the name keeps its room.
    return <span className="shrink-0 max-sm:hidden rounded-full border border-danger-border bg-danger-soft px-2 py-0.5 text-xs font-semibold text-danger">Vencida</span>;
}

/** "Vence hoje", "Vence 15/12", "Vencida em 01/12" */
export function dueLabel(t: Transaction, today = todayKey()): string {
    if (t.date === today) return 'Vence hoje';
    return isOverdue(t, today) ? `Vencida em ${formatShortDate(t.date)}` : `Vence ${formatShortDate(t.date)}`;
}

/** Width the "Pagar" button takes from sm up, so rows without it can keep the columns aligned. */
export const PAY_BUTTON_SPACER = 'hidden shrink-0 sm:block sm:w-24';

/** Small "Pagar" button shown next to pending bills (opens the payment dialog). */
export function PayButton({ transaction, onPay }: { transaction: Transaction; onPay: (t: Transaction) => void }) {
    return (
        <button
            type="button"
            onClick={() => onPay(transaction)}
            aria-label={`Pagar ${transaction.description}`}
            title="Pagar"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-income-border bg-income-soft text-sm font-semibold text-income transition-colors hover:brightness-95 sm:w-24"
        >
            <CircleCheck size={18} aria-hidden="true" />
            <span className="max-sm:hidden">Pagar</span>
        </button>
    );
}
