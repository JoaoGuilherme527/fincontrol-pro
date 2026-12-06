import type { Transaction } from './types';
import { todayKey } from './period';

/** A bill ("conta"): an expense with a due date that gets paid. Ordinary expenses have paid = null. */
export const isBill = (t: Transaction) => t.type === 'expense' && typeof t.paid === 'boolean';

/** A bill not paid yet. */
export const isPending = (t: Transaction) => isBill(t) && t.paid === false;

/** A pending bill whose due date already passed. */
export const isOverdue = (t: Transaction, today = todayKey()) => isPending(t) && t.date < today;

export interface BillsSummary {
    /** Pending bills, overdue and soonest first */
    pending: Transaction[];
    pendingAmount: number;
    overdueCount: number;
    paidCount: number;
    /** Bills in the period (paid + pending) */
    total: number;
}

/**
 * Bills of the period: what is still to pay and how many are already paid. Overdue bills from
 * any date are included too, so an unpaid bill from last month never disappears from view.
 */
export function summarizeBills(periodTransactions: Transaction[], allTransactions: Transaction[], today = todayKey()): BillsSummary {
    const bills = periodTransactions.filter(isBill);
    const inPeriod = new Set(bills.map(t => t.id));
    const olderOverdue = allTransactions.filter(t => !inPeriod.has(t.id) && isOverdue(t, today));
    const pending = [...bills.filter(isPending), ...olderOverdue].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
    return {
        pending,
        pendingAmount: pending.reduce((sum, t) => sum + t.amount, 0),
        overdueCount: pending.filter(t => t.date < today).length,
        paidCount: bills.length - bills.filter(isPending).length,
        total: bills.length,
    };
}
