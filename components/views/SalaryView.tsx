'use client';

import { useMemo, useState } from 'react';
import { ArrowLeft, CalendarClock, ChevronDown, CircleCheck, Info } from 'lucide-react';
import { Field, INPUT_CLASS, buttonClass } from '@/components/Dialog';
import { Panel } from '@/components/Panel';
import { formatBRL } from '@/lib/currency';
import { MONTH_NAMES, formatShortDate, todayKey } from '@/lib/period';
import { DEFAULT_SALARY, MAX_BUSINESS_DAY, SalaryConfig, SalaryPayment, SalaryRule, describeRule, upcomingPayments } from '@/lib/salary';
import type { Transaction } from '@/lib/types';
import { cn } from '@/lib/utils';

interface SalaryViewProps {
    salary: SalaryConfig | null;
    loading: boolean;
    /** false: the setup is kept only in this browser (table missing). */
    synced: boolean;
    incomeCategories: string[];
    transactions: Transaction[];
    onSave: (config: SalaryConfig) => Promise<void>;
    onRegister: (payment: SalaryPayment, config: SalaryConfig) => void;
    onBack: () => void;
}

const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const WEEKDAYS_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const UPCOMING = 6;

const parseKey = (key: string) => {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
};

/** "1.234,56" / "1234.56" → 1234.56 */
function parseAmount(text: string): number {
    const clean = text.replace(/[^\d.,]/g, '');
    return Number.parseFloat(clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean);
}

/**
 * The salary of that month is already in the history: an income that month with the same
 * description, or with the same category and amount.
 */
function isRegistered(payment: SalaryPayment, config: SalaryConfig, amount: number, transactions: Transaction[]): boolean {
    const month = payment.date.slice(0, 7);
    const name = config.description.trim().toLowerCase();
    return transactions.some(
        t =>
            t.type === 'income' &&
            t.date.startsWith(month) &&
            (t.description.trim().toLowerCase() === name || (t.category === config.category && Math.abs(t.amount - amount) < 0.005))
    );
}

function daysUntil(key: string): number {
    return Math.round((parseKey(key).getTime() - parseKey(todayKey()).getTime()) / 86_400_000);
}

/** Salary setup: amount and when it arrives (fixed day or Nth business day), with the next dates. */
export function SalaryView({ salary, loading, synced, incomeCategories, transactions, onSave, onRegister, onBack }: SalaryViewProps) {
    if (loading) {
        return <div className="h-96 animate-pulse rounded-panel bg-canvas-foreground/[0.06] motion-reduce:animate-none" aria-busy="true" aria-label="Carregando salário" />;
    }
    // key: the form restarts from the saved values once they load or change
    return (
        <SalaryForm
            key={JSON.stringify(salary)}
            initial={salary ?? { ...DEFAULT_SALARY, category: incomeCategories.includes('Salário') ? 'Salário' : (incomeCategories[0] ?? 'Salário') }}
            isNew={!salary}
            synced={synced}
            incomeCategories={incomeCategories}
            transactions={transactions}
            onSave={onSave}
            onRegister={onRegister}
            onBack={onBack}
        />
    );
}

interface SalaryFormProps extends Omit<SalaryViewProps, 'salary' | 'loading'> {
    initial: SalaryConfig;
    isNew: boolean;
}

function SalaryForm({ initial, isNew, synced, incomeCategories, transactions, onSave, onRegister, onBack }: SalaryFormProps) {
    const [amount, setAmount] = useState(initial.amount ? initial.amount.toFixed(2).replace('.', ',') : '');
    const [description, setDescription] = useState(initial.description);
    const [category, setCategory] = useState(initial.category);
    const [kind, setKind] = useState<SalaryRule['kind']>(initial.rule.kind);
    const [day, setDay] = useState(String(initial.rule.kind === 'fixed' ? initial.rule.day : 5));
    const [nth, setNth] = useState(String(initial.rule.kind === 'business' ? initial.rule.nth : 5));
    const [saturday, setSaturday] = useState(initial.rule.kind === 'business' && initial.rule.saturday);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const dayNumber = Number.parseInt(day, 10);
    const nthNumber = Number.parseInt(nth, 10);
    const ruleError =
        kind === 'fixed'
            ? dayNumber >= 1 && dayNumber <= 31
                ? ''
                : 'Escolha um dia de 1 a 31.'
            : nthNumber >= 1 && nthNumber <= MAX_BUSINESS_DAY
              ? ''
              : `Escolha de 1 a ${MAX_BUSINESS_DAY}.`;
    const rule: SalaryRule | null = ruleError ? null : kind === 'fixed' ? { kind, day: dayNumber } : { kind, nth: nthNumber, saturday };

    // Preview follows the form live, before saving.
    const payments = useMemo(() => (rule ? upcomingPayments(rule, new Date(), UPCOMING) : []), [rule?.kind, dayNumber, nthNumber, saturday]); // eslint-disable-line react-hooks/exhaustive-deps

    const config = (): SalaryConfig | null => {
        const value = parseAmount(amount);
        if (!(value > 0)) {
            setError('Informe o valor do salário.');
            return null;
        }
        if (!rule) return null;
        return { amount: Math.round(value * 100) / 100, description: description.trim() || 'Salário', category, rule };
    };

    const handleSave = async (event: React.FormEvent) => {
        event.preventDefault();
        const next = config();
        if (!next) return;
        setSaving(true);
        try {
            await onSave(next);
        } catch {
            setError('Não foi possível salvar. Confira sua internet e tente de novo.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="space-y-4">
            <button type="button" onClick={onBack} className={buttonClass('ghost', '-ml-2 px-2')}>
                <ArrowLeft size={18} aria-hidden="true" /> Ajustes
            </button>

            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
                <Panel className="p-5 md:p-6">
                    <h2 className="text-xl font-semibold">Como você recebe</h2>
                    <p className="mt-1 text-muted-ink">O app calcula em que dia o salário cai em cada mês.</p>

                    <form onSubmit={handleSave} noValidate className="mt-5 space-y-4">
                        <Field label="Valor" htmlFor="salary-amount">
                            <div className="relative">
                                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-ink">R$</span>
                                <input
                                    id="salary-amount"
                                    inputMode="decimal"
                                    autoComplete="off"
                                    value={amount}
                                    onChange={event => {
                                        setAmount(event.target.value);
                                        setError('');
                                    }}
                                    placeholder="0,00"
                                    className={cn(INPUT_CLASS, 'h-14 pl-11 text-2xl font-semibold tabular-nums')}
                                />
                            </div>
                        </Field>

                        <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2">
                            <Field label="Descrição" htmlFor="salary-description">
                                <input id="salary-description" value={description} onChange={event => setDescription(event.target.value)} className={INPUT_CLASS} />
                            </Field>
                            <Field label="Categoria" htmlFor="salary-category">
                                <div className="relative">
                                    <select id="salary-category" value={category} onChange={event => setCategory(event.target.value)} className={cn(INPUT_CLASS, 'appearance-none pr-10')}>
                                        {!incomeCategories.includes(category) && <option value={category}>{category}</option>}
                                        {incomeCategories.map(name => (
                                            <option key={name} value={name}>
                                                {name}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown size={18} aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-ink" />
                                </div>
                            </Field>
                        </div>

                        <fieldset>
                            <legend className="mb-1.5 text-sm font-medium">Quando cai</legend>
                            <div role="radiogroup" className="grid grid-cols-2 gap-1 rounded-card border border-surface-border bg-canvas/60 p-1">
                                {(
                                    [
                                        ['fixed', 'Dia fixo'],
                                        ['business', 'Dia útil'],
                                    ] as const
                                ).map(([value, label]) => (
                                    <button
                                        key={value}
                                        type="button"
                                        role="radio"
                                        aria-checked={kind === value}
                                        onClick={() => setKind(value)}
                                        className={cn(
                                            'h-11 rounded-chip text-sm transition-colors',
                                            kind === value ? 'bg-surface-solid font-semibold shadow-sm' : 'text-muted-ink hover:text-canvas-foreground'
                                        )}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </fieldset>

                        {kind === 'fixed' ? (
                            <Field label="Dia do mês" htmlFor="salary-day" hint="Se cair em sábado, domingo ou feriado, o app antecipa para o dia útil anterior (fim de semana → sexta).">
                                <input
                                    id="salary-day"
                                    inputMode="numeric"
                                    value={day}
                                    onChange={event => setDay(event.target.value.replace(/\D/g, '').slice(0, 2))}
                                    aria-invalid={Boolean(ruleError)}
                                    className={cn(INPUT_CLASS, 'w-28 tabular-nums')}
                                />
                            </Field>
                        ) : (
                            <>
                                <Field label="Qual dia útil" htmlFor="salary-nth" hint="Conta de segunda a sexta e pula os feriados nacionais.">
                                    <div className="flex items-center gap-3">
                                        <input
                                            id="salary-nth"
                                            inputMode="numeric"
                                            value={nth}
                                            onChange={event => setNth(event.target.value.replace(/\D/g, '').slice(0, 2))}
                                            aria-invalid={Boolean(ruleError)}
                                            className={cn(INPUT_CLASS, 'w-28 tabular-nums')}
                                        />
                                        <span className="text-muted-ink">º dia útil do mês</span>
                                    </div>
                                </Field>
                                <label className="flex cursor-pointer items-start gap-3 rounded-card border border-surface-border p-4">
                                    <input type="checkbox" checked={saturday} onChange={event => setSaturday(event.target.checked)} className="mt-1 size-4 shrink-0 accent-brand" />
                                    <span>
                                        <span className="block font-medium">Sábado conta como dia útil</span>
                                        <span className="block text-sm text-muted-ink">É a regra da CLT para o prazo do salário. Deixe desligado se a empresa conta só de segunda a sexta.</span>
                                    </span>
                                </label>
                            </>
                        )}
                        {ruleError && <p className="-mt-2 text-sm text-danger">{ruleError}</p>}
                        {error && (
                            <p role="alert" className="text-sm text-danger">
                                {error}
                            </p>
                        )}

                        <button type="submit" disabled={saving} className={buttonClass('primary', 'w-full sm:w-auto')}>
                            {saving ? 'Salvando…' : isNew ? 'Salvar salário' : 'Salvar alterações'}
                        </button>
                        {!synced && (
                            <p className="flex gap-2 text-sm text-muted-ink">
                                <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                                Por enquanto fica salvo só neste aparelho. Para valer em todos, rode o SQL de salary_settings no Supabase.
                            </p>
                        )}
                    </form>
                </Panel>

                <Panel className="p-5 md:p-6">
                    <h2 className="text-xl font-semibold">Quando vai cair</h2>
                    <p className="mt-1 text-muted-ink">{rule ? describeRule(rule) : 'Complete a regra ao lado'}</p>

                    <ul className="mt-4 divide-y divide-surface-border">
                        {payments.map((payment, index) => {
                            const date = parseKey(payment.date);
                            const days = daysUntil(payment.date);
                            const current = index === 0;
                            const registered = current && isRegistered(payment, { ...initial, description, category }, parseAmount(amount), transactions);
                            return (
                                <li key={payment.date} className="flex items-center gap-4 py-3">
                                    <span
                                        className={cn(
                                            'grid size-14 shrink-0 place-items-center rounded-card border text-center leading-none',
                                            current ? 'border-brand/40 bg-brand/[0.08]' : 'border-surface-border'
                                        )}
                                    >
                                        <span>
                                            <span className="block text-xl font-bold tabular-nums">{date.getDate()}</span>
                                            <span className="mt-1 block text-xs text-muted-ink">{WEEKDAYS_SHORT[date.getDay()]}</span>
                                        </span>
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <p className="font-medium">
                                            {MONTH_NAMES[date.getMonth()]}
                                            {date.getFullYear() !== new Date().getFullYear() && ` de ${date.getFullYear()}`}
                                        </p>
                                        <p className="text-sm text-muted-ink">
                                            {WEEKDAYS[date.getDay()]}, {formatShortDate(payment.date)}
                                            {current && !registered && (days > 0 ? ` · faltam ${days} ${days === 1 ? 'dia' : 'dias'}` : days === 0 ? ' · hoje' : '')}
                                        </p>
                                        {payment.movedFrom && (
                                            <p className="mt-0.5 flex items-center gap-1 text-sm text-brand-text">
                                                <CalendarClock size={14} aria-hidden="true" className="shrink-0" />
                                                Dia {parseKey(payment.movedFrom.date).getDate()} é {payment.movedFrom.reason}: antecipado
                                            </p>
                                        )}
                                    </div>
                                    {current &&
                                        (registered ? (
                                            <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-income">
                                                <CircleCheck size={16} aria-hidden="true" /> Recebido
                                            </span>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const next = config();
                                                    if (next) onRegister(payment, next);
                                                }}
                                                className={buttonClass('secondary', 'h-11 px-3 text-sm')}
                                            >
                                                Registrar
                                            </button>
                                        ))}
                                </li>
                            );
                        })}
                    </ul>
                    {parseAmount(amount) > 0 && (
                        <p className="mt-3 border-t border-surface-border pt-3 text-sm text-muted-ink">
                            {formatBRL(parseAmount(amount))} por mês · {formatBRL(parseAmount(amount) * 12)} em 12 meses
                        </p>
                    )}
                </Panel>
            </div>
        </div>
    );
}
