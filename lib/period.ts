import { Transaction, Totals } from './types';

export type PeriodType = 'current-month' | 'last-days' | 'month' | 'range' | 'all';

export interface PeriodFilter {
    type: PeriodType;
    /** 0-11, used when type === 'month' */
    month?: number;
    /** used when type === 'month' */
    year?: number;
    /** YYYY-MM-DD, used when type === 'range' */
    start?: string;
    /** YYYY-MM-DD, used when type === 'range' */
    end?: string;
    /** Rolling window ending today, used when type === 'last-days' */
    days?: number;
}

export const MONTH_NAMES = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

const PERIOD_TYPES: PeriodType[] = ['current-month', 'last-days', 'month', 'range', 'all'];

/** Rolling windows offered as shortcuts. */
export const LAST_DAYS_OPTIONS = [7, 30];
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const pad2 = (value: number): string => String(value).padStart(2, '0');

export const DEFAULT_PERIOD: PeriodFilter = { type: 'current-month' };

/**
 * Coerces a value read back from localStorage into a usable filter.
 * Anything malformed falls back to the current month rather than silently
 * leaving the dashboard with no active period.
 */
export function normalizePeriodFilter(value: unknown): PeriodFilter {
    if (!value || typeof value !== 'object') return DEFAULT_PERIOD;

    const filter = value as Record<string, unknown>;
    const type = filter.type as PeriodType;
    if (!PERIOD_TYPES.includes(type)) return DEFAULT_PERIOD;

    if (type === 'month') {
        const month = Number(filter.month);
        const year = Number(filter.year);
        if (!Number.isInteger(month) || month < 0 || month > 11) return DEFAULT_PERIOD;
        if (!Number.isInteger(year) || year < 1900 || year > 3000) return DEFAULT_PERIOD;
        return { type, month, year };
    }

    if (type === 'last-days') {
        const days = Number(filter.days);
        return LAST_DAYS_OPTIONS.includes(days) ? { type, days } : DEFAULT_PERIOD;
    }

    if (type === 'range') {
        const start = typeof filter.start === 'string' && DATE_KEY_PATTERN.test(filter.start) ? filter.start : undefined;
        const end = typeof filter.end === 'string' && DATE_KEY_PATTERN.test(filter.end) ? filter.end : undefined;
        if (!start && !end) return DEFAULT_PERIOD;
        return { type, start, end };
    }

    return { type };
}

/** Local (not UTC) YYYY-MM-DD for a Date */
export function toDateKey(date: Date): string {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function todayKey(): string {
    return toDateKey(new Date());
}

/**
 * First and last day of a month as YYYY-MM-DD strings.
 * Transaction dates are stored as YYYY-MM-DD, so comparing strings avoids the
 * timezone shift that `new Date('YYYY-MM-DD')` introduces (it parses as UTC).
 */
function monthBounds(month: number, year: number): { start: string; end: string } {
    const lastDay = new Date(year, month + 1, 0).getDate();
    return {
        start: `${year}-${pad2(month + 1)}-01`,
        end: `${year}-${pad2(month + 1)}-${pad2(lastDay)}`,
    };
}

/** Inclusive bounds of a filter, or null/null when it covers everything. */
export function getPeriodBounds(filter: PeriodFilter): { start: string | null; end: string | null } {
    switch (filter.type) {
        case 'current-month': {
            const now = new Date();
            return monthBounds(now.getMonth(), now.getFullYear());
        }
        case 'month': {
            const now = new Date();
            return monthBounds(filter.month ?? now.getMonth(), filter.year ?? now.getFullYear());
        }
        case 'last-days': {
            const start = new Date();
            start.setDate(start.getDate() - ((filter.days ?? 7) - 1));
            return { start: toDateKey(start), end: todayKey() };
        }
        case 'range':
            return { start: filter.start || null, end: filter.end || null };
        case 'all':
        default:
            return { start: null, end: null };
    }
}

export function filterTransactionsByPeriod(transactions: Transaction[], filter: PeriodFilter): Transaction[] {
    const { start, end } = getPeriodBounds(filter);
    if (!start && !end) return transactions;

    return transactions.filter(t => {
        if (!t.date) return false;
        if (start && t.date < start) return false;
        if (end && t.date > end) return false;
        return true;
    });
}

export function calculateTotals(transactions: Transaction[]): Totals {
    return transactions.reduce<Totals>((acc, curr) => {
        if (curr.type === 'income') acc.income += curr.amount;
        if (curr.type === 'expense') acc.expense += curr.amount;
        if (curr.type === 'investment') acc.investment += curr.amount;
        return acc;
    }, { income: 0, expense: 0, investment: 0 });
}

const formatDateKey = (key: string): string => {
    const [year, month, day] = key.split('-');
    return `${day}/${month}/${year}`;
};

export const MONTH_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

/** "05/12" */
export function formatShortDate(key: string): string {
    const [, month, day] = key.split('-');
    return `${day}/${month}`;
}

/** "05/12/2026" */
export function formatDate(key: string): string {
    return formatDateKey(key);
}

/**
 * Label for the period picker button.
 * Full: "Dezembro de 2026", "01/01/2026 – 05/12/2026", "Todo o período".
 * Compact (mobile header chip): "Dez 2026", "01/01 – 05/12", "Tudo".
 */
export function getPeriodRangeLabel(filter: PeriodFilter, compact = false): string {
    const now = new Date();
    const date = compact ? formatShortDate : formatDateKey;
    switch (filter.type) {
        case 'current-month':
        case 'month': {
            const month = filter.type === 'month' ? filter.month ?? now.getMonth() : now.getMonth();
            const year = filter.type === 'month' ? filter.year ?? now.getFullYear() : now.getFullYear();
            return compact ? `${MONTH_SHORT[month]} ${year}` : `${MONTH_NAMES[month]} de ${year}`;
        }
        case 'last-days':
            return compact ? `${filter.days ?? 7} dias` : `Últimos ${filter.days ?? 7} dias`;
        case 'range':
            if (filter.start && filter.end) return `${date(filter.start)} – ${date(filter.end)}`;
            if (filter.start) return `Desde ${date(filter.start)}`;
            if (filter.end) return `Até ${date(filter.end)}`;
            return compact ? 'Período' : 'Período personalizado';
        case 'all':
        default:
            return compact ? 'Tudo' : 'Todo o período';
    }
}
