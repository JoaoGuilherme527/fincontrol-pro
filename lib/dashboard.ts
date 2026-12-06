import { Totals, Transaction } from './types';
import {
    MONTH_NAMES,
    MONTH_SHORT,
    PeriodFilter,
    formatShortDate,
    getPeriodBounds,
    toDateKey,
    todayKey,
} from './period';

/** Share of income the app nudges people to invest ("pague-se primeiro"). */
export const SAVINGS_GOAL = 0.2;

/** Periods up to this many days are charted by day instead of by month. */
const DAILY_MAX_DAYS = 31;
/** Above this many buckets the chart scrolls horizontally instead of squeezing bars. */
export const CHART_SCROLL_THRESHOLD = 12;

export interface DateRange {
    start: string;
    end: string;
}

export interface CashflowBucket {
    key: string;
    /** Axis label: "Dez", "Dez/25", "5" */
    label: string;
    /** Detail strip title: "Dezembro (até 05/12)", "05/12" */
    title: string;
    start: string;
    end: string;
    totals: Totals;
    /** Contains today */
    isCurrent: boolean;
}

export interface Cashflow {
    granularity: 'day' | 'month';
    buckets: CashflowBucket[];
}

export interface CategoryShare {
    name: string;
    total: number;
    /** 0..1 of all expenses in the period */
    share: number;
}

const parseKey = (key: string): Date => {
    const [year, month, day] = key.split('-').map(Number);
    return new Date(year, month - 1, day);
};

const addDays = (date: Date, days: number): Date => {
    const next = new Date(date);
    next.setDate(next.getDate() + days);
    return next;
};

const emptyTotals = (): Totals => ({ income: 0, expense: 0, investment: 0 });

/**
 * Concrete start/end of the selected period. Open ends ("Total", "Desde…") are closed with the
 * oldest transaction and with today (or the newest transaction, if it is in the future).
 */
export function getEffectiveRange(transactions: Transaction[], filter: PeriodFilter): DateRange | null {
    const bounds = getPeriodBounds(filter);
    let oldest: string | undefined;
    let newest: string | undefined;
    for (const { date } of transactions) {
        if (!date) continue;
        if (!oldest || date < oldest) oldest = date;
        if (!newest || date > newest) newest = date;
    }

    const today = todayKey();
    const start = bounds.start ?? oldest;
    const end = bounds.end ?? (newest && newest > today ? newest : today);
    if (!start || start > end) return null;
    return { start, end };
}

/** Income, expenses and investments grouped by day (short periods) or by month. */
export function buildCashflow(transactions: Transaction[], range: DateRange | null): Cashflow {
    if (!range) return { granularity: 'month', buckets: [] };

    const today = todayKey();
    const days = Math.round((parseKey(range.end).getTime() - parseKey(range.start).getTime()) / 86_400_000) + 1;
    const granularity = days <= DAILY_MAX_DAYS ? 'day' : 'month';
    let buckets: CashflowBucket[] = [];

    if (granularity === 'day') {
        for (let cursor = parseKey(range.start); toDateKey(cursor) <= range.end; cursor = addDays(cursor, 1)) {
            const key = toDateKey(cursor);
            buckets.push({
                key,
                label: String(cursor.getDate()),
                title: key === today ? `Hoje, ${formatShortDate(key)}` : formatShortDate(key),
                start: key,
                end: key,
                totals: emptyTotals(),
                isCurrent: key === today,
            });
        }
    } else {
        const first = parseKey(range.start);
        const last = parseKey(range.end);
        const multiYear = first.getFullYear() !== last.getFullYear();
        for (let cursor = new Date(first.getFullYear(), first.getMonth(), 1); cursor <= last; cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)) {
            const month = cursor.getMonth();
            const year = cursor.getFullYear();
            const monthStart = toDateKey(cursor);
            const monthEnd = toDateKey(new Date(year, month + 1, 0));
            const start = monthStart > range.start ? monthStart : range.start;
            const end = monthEnd < range.end ? monthEnd : range.end;
            const yearSuffix = multiYear ? `/${String(year).slice(2)}` : '';
            buckets.push({
                key: monthStart,
                label: `${MONTH_SHORT[month]}${yearSuffix}`,
                title: `${MONTH_NAMES[month]}${multiYear ? ` de ${year}` : ''}`,
                start,
                end,
                totals: emptyTotals(),
                isCurrent: start <= today && today <= end,
            });
        }
    }

    for (const t of transactions) {
        const bucket = buckets.find(b => b.start <= t.date && t.date <= b.end);
        if (bucket) bucket.totals[t.type] += t.amount;
    }

    // A long period starts at the first month with activity, not at an empty January.
    if (granularity === 'month') {
        const first = buckets.findIndex(b => b.totals.income || b.totals.expense || b.totals.investment);
        if (first > 0) buckets = buckets.slice(first);
    }

    // A month still in progress says so: "Dezembro (até 05/12)"
    for (const bucket of buckets) {
        if (granularity === 'month' && bucket.isCurrent && today < bucket.end) {
            bucket.title += ` (até ${formatShortDate(today)})`;
        }
    }

    return { granularity, buckets };
}

/** The bucket shown in the detail strip before the user picks one: today's, else the latest. */
export function defaultBucket(cashflow: Cashflow): CashflowBucket | undefined {
    return cashflow.buckets.find(b => b.isCurrent) ?? cashflow.buckets.at(-1);
}

/** Amounts of one type (expenses by default) grouped by category, biggest first. */
export function expensesByCategory(transactions: Transaction[], type: Transaction['type'] = 'expense'): CategoryShare[] {
    const totals = new Map<string, number>();
    let all = 0;
    for (const t of transactions) {
        if (t.type !== type) continue;
        const name = t.category || 'Sem categoria';
        totals.set(name, (totals.get(name) ?? 0) + t.amount);
        all += t.amount;
    }
    return [...totals.entries()]
        .map(([name, total]) => ({ name, total, share: all > 0 ? total / all : 0 }))
        .sort((a, b) => b.total - a.total);
}

/** Round axis maximum with 4–5 evenly spaced ticks, e.g. 4.559 → 0, 1 mil … 5 mil. */
export function niceScale(maxValue: number): { max: number; ticks: number[] } {
    if (maxValue <= 0) return { max: 1000, ticks: [0, 250, 500, 750, 1000] };
    const rough = maxValue / 4;
    const magnitude = 10 ** Math.floor(Math.log10(rough));
    const normalized = rough / magnitude;
    const step = (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10) * magnitude;
    const max = Math.ceil(maxValue / step) * step;
    const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step);
    return { max, ticks };
}

/** "hoje", "ontem" or "05/12". */
export function relativeDay(key: string): string {
    const today = new Date();
    if (key === toDateKey(today)) return 'hoje';
    if (key === toDateKey(addDays(today, -1))) return 'ontem';
    return formatShortDate(key);
}
