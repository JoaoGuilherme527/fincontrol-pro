'use client';

import { useState } from 'react';
import { ChevronDown, CircleCheck, Clock, Receipt, Repeat, Trash2 } from 'lucide-react';
import { Dialog, Field, INPUT_CLASS, buttonClass } from '@/components/Dialog';
import { TypeIcon } from '@/components/TypeIcon';
import { Transaction, TransactionType } from '@/lib/types';
import { MONTH_SHORT, todayKey } from '@/lib/period';
import { formatBRL } from '@/lib/currency';
import {
    AmountMode,
    MAX_INSTALLMENTS,
    buildInstallments,
    countMonths,
    endMonthFor,
    installmentAmounts,
    monthOf,
    parseInstallment,
} from '@/lib/installments';
import { cn } from '@/lib/utils';

export interface TransactionFormValues {
    description: string;
    amount: number;
    type: TransactionType;
    category: string;
    date: string;
    /** Expenses: null = saída comum, false = conta a pagar, true = conta paga. Omitted without the paid column. */
    paid?: boolean | null;
    paid_at?: string | null;
}

interface TransactionModalProps {
    onClose: () => void;
    onSubmit: (transaction: TransactionFormValues) => void;
    /** Creating with "Repetir todo mês": one entry per installment. */
    onSubmitInstallments?: (installments: TransactionFormValues[]) => void;
    /** Shown only when editing. `includeLater` also removes the next installments of the series. */
    onDelete?: (transaction: Transaction, includeLater: boolean) => void;
    /** Editing an installment: how many entries "esta e as próximas" covers (this one included). */
    laterCount?: number;
    /** The database stores "paga / a pagar" (see useTransactions). */
    billsEnabled?: boolean;
    categoryNames: Record<TransactionType, string[]>;
    /** When provided the modal edits this transaction instead of creating a new one. */
    transaction?: Transaction | null;
    /** Type preselected when creating (ignored when editing). */
    defaultType?: TransactionType;
}

const TYPE_OPTIONS: { type: TransactionType; label: string; active: string }[] = [
    { type: 'income', label: 'Entrada', active: 'border-income-border bg-income-soft text-income' },
    { type: 'expense', label: 'Saída', active: 'border-expense-border bg-expense-soft text-expense' },
    { type: 'investment', label: 'Investimento', active: 'border-investment-border bg-investment-soft text-investment' },
];

/** "1.234,56", "1234,56" or "1234.56" → 1234.56 */
function parseAmount(text: string): number {
    const clean = text.replace(/[^\d.,]/g, '');
    const normalized = clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean;
    return Number.parseFloat(normalized);
}

const toInputAmount = (value: number) => value.toFixed(2).replace('.', ',');

type Errors = Partial<Record<'description' | 'amount' | 'date' | 'category' | 'count' | 'paidAt', string>>;

/** "2027-03" → "mar/2027" */
const monthLabel = (month: string) => `${MONTH_SHORT[Number(month.slice(5, 7)) - 1].toLowerCase()}/${month.slice(0, 4)}`;

export function TransactionModal({ onClose, onSubmit, onSubmitInstallments, onDelete, laterCount = 1, billsEnabled = false, categoryNames, transaction, defaultType }: TransactionModalProps) {
    const isEditing = Boolean(transaction);
    const initialType = transaction?.type ?? defaultType ?? 'expense';

    const [form, setForm] = useState({
        description: transaction?.description ?? '',
        amount: transaction ? toInputAmount(transaction.amount) : '',
        type: initialType,
        category: transaction?.category ?? categoryNames[initialType]?.[0] ?? '',
        date: transaction?.date ?? todayKey(),
    });
    const [errors, setErrors] = useState<Errors>({});
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    /** Installments: only offered when creating. */
    const [repeat, setRepeat] = useState(false);
    const [count, setCount] = useState('12');
    const [amountMode, setAmountMode] = useState<AmountMode>('parcel');
    const canRepeat = !isEditing && Boolean(onSubmitInstallments);
    const installmentCount = Number.parseInt(count, 10);
    const validCount = installmentCount >= 2 && installmentCount <= MAX_INSTALLMENTS;
    const installment = transaction ? parseInstallment(transaction.description) : null;
    /** Expense that is a bill ("conta"): has a due date and is marked paid. Ordinary expenses are not. */
    const [isBill, setIsBill] = useState(typeof transaction?.paid === 'boolean');
    const [paid, setPaid] = useState(transaction?.paid === true);
    /** Day the bill was paid; starts as today when "Já paga" is switched on. */
    const [paidAt, setPaidAt] = useState(transaction?.paid_at ?? todayKey());
    const tracksBills = billsEnabled && form.type === 'expense';
    const billOn = tracksBills && isBill;

    const update = (patch: Partial<typeof form>) => {
        setForm(prev => ({ ...prev, ...patch }));
        setErrors(prev => {
            const next = { ...prev };
            for (const key of Object.keys(patch)) delete next[key as keyof Errors];
            return next;
        });
    };

    const categoryOptions = (() => {
        const options = categoryNames[form.type] ?? [];
        // Keep the saved category selectable even if it was renamed or removed later
        return form.category && !options.includes(form.category) ? [form.category, ...options] : options;
    })();

    const changeType = (type: TransactionType) => {
        const options = categoryNames[type] ?? [];
        // The old category belongs to the previous type, so pick a valid one
        update({ type, category: options.includes(form.category) ? form.category : (options[0] ?? '') });
    };

    const handleSubmit = (event: React.FormEvent) => {
        event.preventDefault();
        const description = form.description.trim();
        const amount = parseAmount(form.amount);

        const found: Errors = {};
        if (!description) found.description = 'Dê um nome, como "Mercado" ou "Salário".';
        if (!(amount > 0)) found.amount = 'Informe um valor maior que zero.';
        if (!form.date) found.date = 'Escolha a data.';
        if (!form.category) found.category = 'Escolha uma categoria.';
        if (billOn && paid && !paidAt) found.paidAt = 'Informe o dia do pagamento.';
        if (repeat && !validCount) found.count = `Escolha de 2 a ${MAX_INSTALLMENTS} parcelas.`;
        setErrors(found);
        if (Object.keys(found).length > 0) return;

        const values: TransactionFormValues = { ...form, description, amount: Math.round(amount * 100) / 100 };
        if (billsEnabled) {
            values.paid = billOn ? paid : null;
            values.paid_at = billOn && paid ? paidAt : null;
        }
        if (repeat && onSubmitInstallments) {
            const today = todayKey();
            const list = buildInstallments(values, installmentCount, amountMode).map(entry =>
                // Future installments start as bills to pay; past ones follow the switch.
                // Future bills start unpaid; "Já paga" only covers installments already due.
                billOn
                    ? (() => {
                          const settled = paid && entry.date <= today;
                          // The first installment takes the informed payment day; later ones, their due date.
                          return { ...entry, paid: settled, paid_at: settled ? (entry.date === values.date ? paidAt : entry.date) : null };
                      })()
                    : entry
            );
            onSubmitInstallments(list);
        } else onSubmit(values);
    };

    if (confirmingDelete && transaction && onDelete) {
        const series = installment && laterCount > 1;
        return (
            <Dialog
                role="alertdialog"
                title={series ? 'Excluir parcela?' : 'Excluir movimentação?'}
                description={
                    series ? (
                        <>
                            “{transaction.description}” é a parcela {installment.index} de {installment.total}. Você pode excluir só ela ou ela e as
                            próximas. Não dá para desfazer.
                        </>
                    ) : (
                        <>“{transaction.description}” sai do seu histórico e dos totais. Não dá para desfazer.</>
                    )
                }
                onClose={() => setConfirmingDelete(false)}
                footer={
                    <>
                        <button type="button" onClick={() => setConfirmingDelete(false)} className={buttonClass('secondary', series ? 'sm:mr-auto' : undefined)}>
                            Voltar
                        </button>
                        {series && (
                            <button type="button" onClick={() => onDelete(transaction, true)} className={buttonClass('danger-ghost')}>
                                Esta e as próximas ({laterCount})
                            </button>
                        )}
                        <button type="button" data-autofocus onClick={() => onDelete(transaction, false)} className={buttonClass('danger')}>
                            {series ? 'Só esta' : 'Excluir'}
                        </button>
                    </>
                }
            />
        );
    }

    return (
        <Dialog
            title={isEditing ? 'Editar movimentação' : 'Nova movimentação'}
            onClose={onClose}
            footer={
                <>
                    {isEditing && onDelete && (
                        <button type="button" onClick={() => setConfirmingDelete(true)} className={buttonClass('danger-ghost', 'sm:mr-auto')}>
                            <Trash2 size={18} aria-hidden="true" /> Excluir
                        </button>
                    )}
                    <button type="button" onClick={onClose} className={buttonClass('secondary')}>
                        Cancelar
                    </button>
                    <button type="submit" form="transaction-form" className={buttonClass('primary')}>
                        {isEditing ? 'Salvar alterações' : repeat && validCount ? `Criar ${installmentCount} parcelas` : 'Salvar'}
                    </button>
                </>
            }
        >
            <form id="transaction-form" onSubmit={handleSubmit} noValidate className="space-y-4">
                <fieldset>
                    <legend className="mb-1.5 text-sm font-medium">Tipo</legend>
                    <div role="radiogroup" className="grid grid-cols-3 gap-2">
                        {TYPE_OPTIONS.map(option => {
                            const checked = form.type === option.type;
                            return (
                                <button
                                    key={option.type}
                                    type="button"
                                    role="radio"
                                    aria-checked={checked}
                                    onClick={() => changeType(option.type)}
                                    className={cn(
                                        'flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-card border px-1 py-2 text-sm font-medium transition-colors sm:flex-row sm:gap-2',
                                        checked ? option.active : 'border-surface-border text-muted-ink hover:bg-canvas'
                                    )}
                                >
                                    <TypeIcon type={option.type} size="xs" className={cn(!checked && 'bg-transparent text-muted-ink')} />
                                    <span className="truncate">{option.label}</span>
                                </button>
                            );
                        })}
                    </div>
                </fieldset>

                <Field label="Valor" htmlFor="tx-amount">
                    <div className="relative">
                        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-ink">R$</span>
                        <input
                            id="tx-amount"
                            data-autofocus
                            inputMode="decimal"
                            autoComplete="off"
                            value={form.amount}
                            onChange={event => update({ amount: event.target.value })}
                            placeholder="0,00"
                            aria-invalid={Boolean(errors.amount)}
                            aria-describedby={errors.amount ? 'tx-amount-error' : undefined}
                            className={cn(INPUT_CLASS, 'h-14 pl-11 text-2xl font-semibold tabular-nums')}
                        />
                    </div>
                    <FieldError id="tx-amount-error" message={errors.amount} />
                </Field>

                <Field label="Descrição" htmlFor="tx-description">
                    <input
                        id="tx-description"
                        value={form.description}
                        onChange={event => update({ description: event.target.value })}
                        placeholder="Ex.: Mercado, Salário, Tesouro Selic"
                        autoComplete="off"
                        enterKeyHint="next"
                        aria-invalid={Boolean(errors.description)}
                        aria-describedby={errors.description ? 'tx-description-error' : undefined}
                        className={INPUT_CLASS}
                    />
                    <FieldError id="tx-description-error" message={errors.description} />
                </Field>

                <div className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2">
                    <Field label="Categoria" htmlFor="tx-category">
                        <div className="relative">
                            <select
                                id="tx-category"
                                value={form.category}
                                onChange={event => update({ category: event.target.value })}
                                aria-invalid={Boolean(errors.category)}
                                className={cn(INPUT_CLASS, 'appearance-none pr-10')}
                            >
                                {categoryOptions.length === 0 && <option value="">Nenhuma categoria</option>}
                                {categoryOptions.map(name => (
                                    <option key={name} value={name}>
                                        {name}
                                    </option>
                                ))}
                            </select>
                            <ChevronDown size={18} aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-ink" />
                        </div>
                        <FieldError message={errors.category} />
                    </Field>

                    <Field label={billOn ? 'Vencimento' : 'Data'} htmlFor="tx-date">
                        <input
                            id="tx-date"
                            type="date"
                            value={form.date}
                            onChange={event => update({ date: event.target.value })}
                            aria-invalid={Boolean(errors.date)}
                            className={INPUT_CLASS}
                        />
                        <FieldError message={errors.date} />
                    </Field>
                </div>

                {tracksBills && (
                    <div className={cn('rounded-card border transition-colors', billOn ? 'border-brand/40 bg-brand/[0.04]' : 'border-surface-border')}>
                        <SwitchRow
                            checked={isBill}
                            onToggle={() => setIsBill(value => !value)}
                            icon={<Receipt size={20} aria-hidden="true" className={cn('shrink-0', isBill ? 'text-brand-text' : 'text-muted-ink')} />}
                            title="É uma conta"
                            text={isBill ? 'A data acima é o vencimento' : 'Luz, internet, boleto: tem vencimento e você marca quando pagar'}
                        />
                        {isBill && (
                            <div className="border-t border-surface-border">
                                <SwitchRow
                                    checked={paid}
                                    onToggle={() => {
                                        if (!paid && !transaction?.paid_at) setPaidAt(todayKey());
                                        setPaid(value => !value);
                                    }}
                                    tone="income"
                                    icon={
                                        paid ? (
                                            <CircleCheck size={20} aria-hidden="true" className="shrink-0 text-income" />
                                        ) : (
                                            <Clock size={20} aria-hidden="true" className={cn('shrink-0', form.date < todayKey() ? 'text-danger' : 'text-muted-ink')} />
                                        )
                                    }
                                    title={paid ? 'Já paga' : form.date && form.date < todayKey() ? 'Vencida' : 'A pagar'}
                                    text={
                                        paid
                                            ? 'Toque para voltar para a pagar'
                                            : form.date && form.date < todayKey()
                                              ? 'O vencimento já passou. Toque quando pagar.'
                                              : 'Aparece em “Contas a pagar” até você marcar'
                                    }
                                />
                                {paid && (
                                    <div className="px-4 pb-4">
                                        <Field label="Pago em" htmlFor="tx-paid-at">
                                            <input
                                                id="tx-paid-at"
                                                type="date"
                                                value={paidAt}
                                                onChange={event => {
                                                    setPaidAt(event.target.value);
                                                    setErrors(prev => ({ ...prev, paidAt: undefined }));
                                                }}
                                                aria-invalid={Boolean(errors.paidAt)}
                                                className={INPUT_CLASS}
                                            />
                                            <FieldError message={errors.paidAt} />
                                        </Field>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {canRepeat && (
                    <RepeatSection
                        on={repeat}
                        onToggle={() => {
                            setRepeat(value => !value);
                            setErrors(prev => ({ ...prev, count: undefined }));
                        }}
                        startDate={form.date || todayKey()}
                        count={count}
                        onCountChange={value => {
                            setCount(value);
                            setErrors(prev => ({ ...prev, count: undefined }));
                        }}
                        amountMode={amountMode}
                        onAmountModeChange={setAmountMode}
                        amount={parseAmount(form.amount)}
                        error={errors.count}
                    />
                )}
            </form>
        </Dialog>
    );
}

function FieldError({ id, message }: { id?: string; message?: string }) {
    if (!message) return null;
    return (
        <p id={id} className="mt-1.5 text-sm text-danger">
            {message}
        </p>
    );
}

interface RepeatSectionProps {
    on: boolean;
    onToggle: () => void;
    startDate: string;
    count: string;
    onCountChange: (value: string) => void;
    amountMode: AmountMode;
    onAmountModeChange: (mode: AmountMode) => void;
    amount: number;
    error?: string;
}

const AMOUNT_MODES: { value: AmountMode; label: string }[] = [
    { value: 'parcel', label: 'Por parcela' },
    { value: 'total', label: 'Valor total' },
];

/**
 * "Repetir todo mês": the period is set either by the last month ("Até") or by the number of
 * installments; both fields stay in sync. The summary shows exactly what will be created.
 */
function RepeatSection({ on, onToggle, startDate, count, onCountChange, amountMode, onAmountModeChange, amount, error }: RepeatSectionProps) {
    const parsed = Number.parseInt(count, 10);
    const valid = parsed >= 2 && parsed <= MAX_INSTALLMENTS;
    const startMonth = monthOf(startDate);
    const endMonth = valid ? endMonthFor(startDate, parsed) : '';
    const amounts = valid && amount > 0 ? installmentAmounts(amount, parsed, amountMode) : [];
    const total = amounts.reduce((sum, value) => sum + value, 0);

    return (
        <div className={cn('rounded-card border transition-colors', on ? 'border-brand/40 bg-brand/[0.04]' : 'border-surface-border')}>
            <button type="button" role="switch" aria-checked={on} onClick={onToggle} className="flex min-h-14 w-full items-center gap-3 rounded-card px-4 py-3 text-left">
                <Repeat size={20} aria-hidden="true" className={cn('shrink-0', on ? 'text-brand-text' : 'text-muted-ink')} />
                <span className="min-w-0 flex-1">
                    <span className="block font-medium">Repetir todo mês</span>
                    <span className="block text-sm text-muted-ink">Parcelas, assinaturas, salário fixo</span>
                </span>
                <span aria-hidden="true" className={cn('relative h-7 w-12 shrink-0 rounded-full transition-colors', on ? 'bg-brand' : 'bg-canvas-foreground/15')}>
                    <span className={cn('absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform motion-reduce:transition-none', on && 'translate-x-5')} />
                </span>
            </button>

            {on && (
                <div className="space-y-4 border-t border-surface-border px-4 pt-4 pb-4">
                    <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-3">
                        <Field label="Até" htmlFor="tx-until">
                            <input
                                id="tx-until"
                                type="month"
                                value={endMonth}
                                min={endMonthFor(startDate, 2)}
                                max={endMonthFor(startDate, MAX_INSTALLMENTS)}
                                onChange={event => {
                                    if (!event.target.value) return;
                                    onCountChange(String(countMonths(startDate, event.target.value)));
                                }}
                                className={INPUT_CLASS}
                            />
                        </Field>
                        <Field label="Parcelas" htmlFor="tx-count">
                            <input
                                id="tx-count"
                                inputMode="numeric"
                                value={count}
                                onChange={event => onCountChange(event.target.value.replace(/\D/g, '').slice(0, 3))}
                                aria-invalid={Boolean(error)}
                                aria-describedby={error ? 'tx-count-error' : undefined}
                                className={cn(INPUT_CLASS, 'tabular-nums')}
                            />
                        </Field>
                    </div>
                    {error && (
                        <p id="tx-count-error" className="-mt-2 text-sm text-danger">
                            {error}
                        </p>
                    )}

                    <div>
                        <p className="mb-1.5 text-sm font-medium">O valor digitado é</p>
                        <div role="radiogroup" className="grid grid-cols-2 gap-1 rounded-card border border-surface-border bg-canvas/60 p-1">
                            {AMOUNT_MODES.map(mode => (
                                <button
                                    key={mode.value}
                                    type="button"
                                    role="radio"
                                    aria-checked={amountMode === mode.value}
                                    onClick={() => onAmountModeChange(mode.value)}
                                    className={cn(
                                        'h-10 rounded-chip text-sm transition-colors',
                                        amountMode === mode.value ? 'bg-surface-solid font-medium shadow-sm' : 'text-muted-ink hover:text-canvas-foreground'
                                    )}
                                >
                                    {mode.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {valid && (
                        <p className="text-sm leading-relaxed text-muted-ink" aria-live="polite">
                            {amounts.length > 0 ? (
                                <>
                                    <strong className="font-semibold text-canvas-foreground">
                                        {parsed} parcelas de {formatBRL(amounts[amounts.length - 1])}
                                    </strong>
                                    {amounts[0] !== amounts[amounts.length - 1] && <> (a 1ª de {formatBRL(amounts[0])})</>}, de {monthLabel(startMonth)} a{' '}
                                    {monthLabel(endMonth)}. Total de {formatBRL(total)}.
                                </>
                            ) : (
                                <>
                                    {parsed} parcelas, de {monthLabel(startMonth)} a {monthLabel(endMonth)}.
                                </>
                            )}
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}

interface SwitchRowProps {
    checked: boolean;
    onToggle: () => void;
    icon: React.ReactNode;
    title: string;
    text: string;
    tone?: 'brand' | 'income';
}

function SwitchRow({ checked, onToggle, icon, title, text, tone = 'brand' }: SwitchRowProps) {
    return (
        <button type="button" role="switch" aria-checked={checked} onClick={onToggle} className="flex min-h-14 w-full items-center gap-3 rounded-card px-4 py-3 text-left">
            {icon}
            <span className="min-w-0 flex-1">
                <span className="block font-medium">{title}</span>
                <span className="block text-sm text-muted-ink">{text}</span>
            </span>
            <span
                aria-hidden="true"
                className={cn('relative h-7 w-12 shrink-0 rounded-full transition-colors', checked ? (tone === 'income' ? 'bg-income' : 'bg-brand') : 'bg-canvas-foreground/15')}
            >
                <span className={cn('absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform motion-reduce:transition-none', checked && 'translate-x-5')} />
            </span>
        </button>
    );
}
