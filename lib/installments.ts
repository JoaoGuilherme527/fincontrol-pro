import type { Transaction } from './types';

/** Most installments one entry can create (10 years of a monthly repeat). */
export const MAX_INSTALLMENTS = 120;

export type AmountMode = 'parcel' | 'total';

export interface InstallmentInfo {
    /** Description without the " (3/10)" suffix */
    base: string;
    index: number;
    total: number;
}

const SUFFIX = /^(.*) \((\d+)\/(\d+)\)$/;

/** "Notebook (3/10)" → { base: "Notebook", index: 3, total: 10 }; null for a one-off entry. */
export function parseInstallment(description: string): InstallmentInfo | null {
    const match = SUFFIX.exec(description);
    if (!match) return null;
    const index = Number(match[2]);
    const total = Number(match[3]);
    if (index < 1 || total < 2 || index > total) return null;
    return { base: match[1], index, total };
}

/** Same day `months` later, clamped to the end of shorter months (31/01 + 1 → 28/02). */
export function addMonths(dateKey: string, months: number): string {
    const [year, month, day] = dateKey.split('-').map(Number);
    const target = new Date(year, month - 1 + months, 1);
    const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    const y = target.getFullYear();
    const m = String(target.getMonth() + 1).padStart(2, '0');
    const d = String(Math.min(day, lastDay)).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

/** "2026-12-06" → "2026-12" */
export const monthOf = (dateKey: string) => dateKey.slice(0, 7);

/** Number of monthly installments from the start date's month to `endMonth` ("YYYY-MM"), inclusive. */
export function countMonths(startDate: string, endMonth: string): number {
    const [sy, sm] = startDate.split('-').map(Number);
    const [ey, em] = endMonth.split('-').map(Number);
    return (ey - sy) * 12 + (em - sm) + 1;
}

/** Month of the last installment ("YYYY-MM") when starting at `startDate`. */
export const endMonthFor = (startDate: string, count: number) => monthOf(addMonths(startDate, count - 1));

/**
 * Splits an amount into installment values. "total" divides in cents and puts the leftover
 * cents on the first installment, so the parts always add up to the total.
 */
export function installmentAmounts(amount: number, count: number, mode: AmountMode): number[] {
    if (mode === 'parcel') return Array.from({ length: count }, () => amount);
    const cents = Math.round(amount * 100);
    const base = Math.floor(cents / count);
    const rest = cents - base * count;
    return Array.from({ length: count }, (_, i) => (base + (i === 0 ? rest : 0)) / 100);
}

/** One entry per month: "Descrição (1/N)" … "Descrição (N/N)". */
export function buildInstallments<T extends Omit<Transaction, 'id'>>(entry: T, count: number, mode: AmountMode): T[] {
    const amounts = installmentAmounts(entry.amount, count, mode);
    return amounts.map((amount, i) => ({
        ...entry,
        description: `${entry.description} (${i + 1}/${count})`,
        amount,
        date: addMonths(entry.date, i),
    }));
}

/** This installment and the later ones of the same series (same name, count, type and category). */
export function laterInstallments(transaction: Transaction, all: Transaction[]): Transaction[] {
    const info = parseInstallment(transaction.description);
    if (!info) return [transaction];
    return all.filter(t => {
        if (t.type !== transaction.type || t.category !== transaction.category) return false;
        const other = parseInstallment(t.description);
        return other !== null && other.base === info.base && other.total === info.total && other.index >= info.index;
    });
}
