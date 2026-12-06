'use client';

import { useState } from 'react';
import { ChevronDown, Trash2 } from 'lucide-react';
import { Dialog, Field, INPUT_CLASS, buttonClass } from '@/components/Dialog';
import { TypeIcon } from '@/components/TypeIcon';
import { Transaction, TransactionType } from '@/lib/types';
import { todayKey } from '@/lib/period';
import { cn } from '@/lib/utils';

export interface TransactionFormValues {
    description: string;
    amount: number;
    type: TransactionType;
    category: string;
    date: string;
}

interface TransactionModalProps {
    onClose: () => void;
    onSubmit: (transaction: TransactionFormValues) => void;
    /** Shown only when editing. */
    onDelete?: (transaction: Transaction) => void;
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

type Errors = Partial<Record<'description' | 'amount' | 'date' | 'category', string>>;

export function TransactionModal({ onClose, onSubmit, onDelete, categoryNames, transaction, defaultType }: TransactionModalProps) {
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
        setErrors(found);
        if (Object.keys(found).length > 0) return;

        onSubmit({ ...form, description, amount: Math.round(amount * 100) / 100 });
    };

    if (confirmingDelete && transaction && onDelete) {
        return (
            <Dialog
                role="alertdialog"
                title="Excluir movimentação?"
                description={<>“{transaction.description}” sai do seu histórico e dos totais. Não dá para desfazer.</>}
                onClose={() => setConfirmingDelete(false)}
                footer={
                    <>
                        <button type="button" onClick={() => setConfirmingDelete(false)} className={buttonClass('secondary')}>
                            Voltar
                        </button>
                        <button type="button" data-autofocus onClick={() => onDelete(transaction)} className={buttonClass('danger')}>
                            Excluir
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
                        {isEditing ? 'Salvar alterações' : 'Salvar'}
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

                    <Field label="Data" htmlFor="tx-date">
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
