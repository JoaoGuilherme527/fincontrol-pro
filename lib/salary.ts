import { toDateKey } from './period';

export type SalaryRule =
    /** Same day every month; weekends and holidays move it back to the previous business day. */
    | { kind: 'fixed'; day: number }
    /** Nth business day of the month (Mon–Fri, or Mon–Sat when `saturday`), skipping holidays. */
    | { kind: 'business'; nth: number; saturday: boolean };

export interface SalaryConfig {
    amount: number;
    description: string;
    category: string;
    rule: SalaryRule;
}

export const DEFAULT_SALARY: SalaryConfig = {
    amount: 0,
    description: 'Salário',
    category: 'Salário',
    rule: { kind: 'business', nth: 5, saturday: false },
};

export const MAX_BUSINESS_DAY = 22;

/** Easter Sunday (anonymous Gregorian algorithm). */
function easter(year: number): Date {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(year, month - 1, day);
}

const shift = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

const holidayCache = new Map<number, Map<string, string>>();

/**
 * National holidays when banks are closed: the fixed ones, plus Carnaval (Mon/Tue), Sexta-feira
 * Santa and Corpus Christi, which move with Easter. Key "YYYY-MM-DD" → name.
 */
export function holidays(year: number): Map<string, string> {
    const cached = holidayCache.get(year);
    if (cached) return cached;
    const e = easter(year);
    const list: [Date, string][] = [
        [new Date(year, 0, 1), 'Confraternização Universal'],
        [shift(e, -48), 'Carnaval'],
        [shift(e, -47), 'Carnaval'],
        [shift(e, -2), 'Sexta-feira Santa'],
        [new Date(year, 3, 21), 'Tiradentes'],
        [new Date(year, 4, 1), 'Dia do Trabalho'],
        [shift(e, 60), 'Corpus Christi'],
        [new Date(year, 8, 7), 'Independência'],
        [new Date(year, 9, 12), 'Nossa Senhora Aparecida'],
        [new Date(year, 10, 2), 'Finados'],
        [new Date(year, 10, 15), 'Proclamação da República'],
        [new Date(year, 10, 20), 'Consciência Negra'],
        [new Date(year, 11, 25), 'Natal'],
    ];
    const map = new Map(list.map(([date, name]) => [toDateKey(date), name]));
    holidayCache.set(year, map);
    return map;
}

/** Why a day is not a business day: "sábado", "domingo", a holiday name, or null if it is one. */
export function nonBusinessReason(date: Date, saturdayCounts = false): string | null {
    const weekday = date.getDay();
    if (weekday === 0) return 'domingo';
    if (weekday === 6 && !saturdayCounts) return 'sábado';
    return holidays(date.getFullYear()).get(toDateKey(date)) ?? null;
}

export interface SalaryPayment {
    /** Day the money arrives, "YYYY-MM-DD" */
    date: string;
    /** Fixed day that was moved earlier, with the reason ("Dia 15 é domingo"). */
    movedFrom?: { date: string; reason: string };
}

/** When the salary of `month` (0–11) of `year` arrives under `rule`. */
export function paymentDate(rule: SalaryRule, year: number, month: number): SalaryPayment {
    if (rule.kind === 'fixed') {
        const lastDay = new Date(year, month + 1, 0).getDate();
        const target = new Date(year, month, Math.min(rule.day, lastDay));
        const reason = nonBusinessReason(target);
        if (!reason) return { date: toDateKey(target) };
        // Move back to the previous business day (a weekend lands on Friday).
        let day = shift(target, -1);
        while (nonBusinessReason(day)) day = shift(day, -1);
        return { date: toDateKey(day), movedFrom: { date: toDateKey(target), reason } };
    }

    let count = 0;
    for (let day = new Date(year, month, 1); ; day = shift(day, 1)) {
        if (!nonBusinessReason(day, rule.saturday)) count += 1;
        if (count === rule.nth) return { date: toDateKey(day) };
    }
}

/** Next `count` payments, starting with the month of `from` (even if that day already passed). */
export function upcomingPayments(rule: SalaryRule, from: Date, count: number): SalaryPayment[] {
    return Array.from({ length: count }, (_, i) => {
        const month = new Date(from.getFullYear(), from.getMonth() + i, 1);
        return paymentDate(rule, month.getFullYear(), month.getMonth());
    });
}

/** "5º dia útil", "Todo dia 15" */
export function describeRule(rule: SalaryRule): string {
    if (rule.kind === 'fixed') return `Todo dia ${rule.day}`;
    return `${rule.nth}º dia útil${rule.saturday ? ' (sábado conta)' : ''}`;
}

export function isValidConfig(config: unknown): config is SalaryConfig {
    if (!config || typeof config !== 'object') return false;
    const c = config as SalaryConfig;
    const rule = c.rule as SalaryRule | undefined;
    return (
        typeof c.amount === 'number' &&
        typeof c.description === 'string' &&
        typeof c.category === 'string' &&
        !!rule &&
        ((rule.kind === 'fixed' && rule.day >= 1 && rule.day <= 31) ||
            (rule.kind === 'business' && rule.nth >= 1 && rule.nth <= MAX_BUSINESS_DAY))
    );
}

/** The next payment from today on (this month's if it has not arrived yet, else next month's). */
export function nextPayment(rule: SalaryRule, today: string): SalaryPayment {
    const [y, m] = today.split('-').map(Number);
    const current = paymentDate(rule, y, m - 1);
    if (current.date >= today) return current;
    const next = new Date(y, m, 1);
    return paymentDate(rule, next.getFullYear(), next.getMonth());
}
