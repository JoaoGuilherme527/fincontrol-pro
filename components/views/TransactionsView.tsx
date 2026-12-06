'use client';

import { useMemo, useState } from 'react';
import { Plus, Search, SearchX, X } from 'lucide-react';
import { Panel } from '@/components/Panel';
import { TransactionRow } from '@/components/TransactionRow';
import { TYPE_LABEL_PLURAL } from '@/components/TypeIcon';
import { buttonClass, INPUT_CLASS } from '@/components/Dialog';
import { formatSignedBRL } from '@/lib/currency';
import { MONTH_NAMES } from '@/lib/period';
import type { Transaction, TransactionType } from '@/lib/types';
import { cn } from '@/lib/utils';
import { isPending } from '@/lib/bills';

export type TypeFilter = TransactionType | 'all' | 'pending';

interface TransactionsViewProps {
    transactions: Transaction[];
    loading: boolean;
    typeFilter: TypeFilter;
    onTypeFilterChange: (filter: TypeFilter) => void;
    onEdit: (transaction: Transaction) => void;
    onNewTransaction: (type?: TransactionType) => void;
    /** Shows the "A pagar" chip (needs the paid column). */
    billsEnabled: boolean;
    /** Opens the payment dialog for a bill. */
    onPay: (transaction: Transaction) => void;
}

const FILTERS: { value: TypeFilter; label: string }[] = [
    { value: 'all', label: 'Todas' },
    { value: 'income', label: TYPE_LABEL_PLURAL.income },
    { value: 'expense', label: TYPE_LABEL_PLURAL.expense },
    { value: 'investment', label: TYPE_LABEL_PLURAL.investment },
    { value: 'pending', label: 'A pagar' },
];

const matchesFilter = (t: Transaction, filter: TypeFilter) =>
    filter === 'all' || (filter === 'pending' ? isPending(t) : t.type === filter);

/** "em saídas", "nas contas a pagar" */
const filterPhrase = (filter: Exclude<TypeFilter, 'all'>) =>
    filter === 'pending' ? 'nas contas a pagar' : `em ${TYPE_LABEL_PLURAL[filter].toLowerCase()}`;

/** Rows rendered per step; long histories grow with "Mostrar mais". */
const PAGE_SIZE = 60;

const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

interface MonthGroup {
    key: string;
    title: string;
    items: Transaction[];
    income: number;
    expense: number;
}

function groupByMonth(list: Transaction[]): MonthGroup[] {
    const currentYear = new Date().getFullYear();
    const groups: MonthGroup[] = [];
    for (const t of list) {
        const key = t.date.slice(0, 7);
        let group = groups.at(-1);
        if (!group || group.key !== key) {
            const [year, month] = key.split('-').map(Number);
            group = { key, title: `${MONTH_NAMES[month - 1]}${year === currentYear ? '' : ` de ${year}`}`, items: [], income: 0, expense: 0 };
            groups.push(group);
        }
        group.items.push(t);
        if (t.type === 'income') group.income += t.amount;
        if (t.type === 'expense') group.expense += t.amount;
    }
    return groups;
}

/** Full history: search, type filter and a list grouped by month. Tapping a row edits it. */
export function TransactionsView({ transactions, loading, typeFilter, onTypeFilterChange, onEdit, onNewTransaction, billsEnabled, onPay }: TransactionsViewProps) {
    const [query, setQuery] = useState('');
    const [limit, setLimit] = useState(PAGE_SIZE);

    const filtered = useMemo(() => {
        const needle = normalize(query.trim());
        return transactions.filter(
            t =>
                matchesFilter(t, typeFilter) &&
                (!needle || normalize(t.description).includes(needle) || normalize(t.category).includes(needle))
        );
    }, [transactions, typeFilter, query]);

    const groups = useMemo(() => groupByMonth(filtered.slice(0, limit)), [filtered, limit]);
    const hasFilters = typeFilter !== 'all' || query.trim() !== '';

    const changeType = (value: TypeFilter) => {
        onTypeFilterChange(value);
        setLimit(PAGE_SIZE);
    };

    if (loading) return <ListSkeleton />;

    if (transactions.length === 0) {
        return (
            <EmptyState
                icon={<Plus size={26} aria-hidden="true" />}
                title="Nenhuma movimentação ainda"
                text="Registre o que entrou, o que saiu e o que você guardou. Leva poucos segundos."
                action={
                    <button type="button" onClick={() => onNewTransaction()} className={buttonClass('primary')}>
                        <Plus size={18} aria-hidden="true" /> Registrar movimentação
                    </button>
                }
            />
        );
    }

    return (
        <div className="space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                <label className="relative block lg:w-80">
                    <span className="sr-only">Buscar movimentações</span>
                    <Search size={18} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-ink" />
                    <input
                        type="search"
                        value={query}
                        onChange={event => {
                            setQuery(event.target.value);
                            setLimit(PAGE_SIZE);
                        }}
                        placeholder="Buscar por nome ou categoria"
                        enterKeyHint="search"
                        className={cn(INPUT_CLASS, 'h-12 rounded-card bg-surface pr-11 pl-11 [&::-webkit-search-cancel-button]:hidden')}
                    />
                    {query && (
                        <button
                            type="button"
                            onClick={() => setQuery('')}
                            aria-label="Limpar busca"
                            className="absolute top-1/2 right-1 grid size-10 -translate-y-1/2 place-items-center rounded-chip text-muted-ink hover:text-canvas-foreground"
                        >
                            <X size={18} />
                        </button>
                    )}
                </label>

                {/* Bleeds to the screen edge on phones so the chips can scroll sideways */}
                <div role="radiogroup" aria-label="Tipo" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:px-0">
                    {FILTERS.filter(filter => billsEnabled || filter.value !== 'pending').map(filter => {
                        const active = typeFilter === filter.value;
                        return (
                            <button
                                key={filter.value}
                                type="button"
                                role="radio"
                                aria-checked={active}
                                onClick={() => changeType(filter.value)}
                                className={cn(
                                    'h-11 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors',
                                    active
                                        ? 'border-canvas-foreground bg-canvas-foreground text-canvas'
                                        : 'border-surface-border bg-surface text-muted-ink hover:text-canvas-foreground'
                                )}
                            >
                                {filter.label}
                            </button>
                        );
                    })}
                </div>

                <p className="text-sm whitespace-nowrap text-muted-ink tabular-nums lg:ml-auto" aria-live="polite">
                    {filtered.length} {filtered.length === 1 ? 'movimentação' : 'movimentações'}
                </p>
            </div>

            {filtered.length === 0 ? (
                <EmptyState
                    icon={<SearchX size={26} aria-hidden="true" />}
                    title="Nada encontrado"
                    text={
                        query
                            ? `Nenhuma movimentação com “${query.trim()}”${typeFilter !== 'all' ? ` ${filterPhrase(typeFilter)}` : ''}.`
                            : typeFilter === 'pending'
                              ? 'Nenhuma conta a pagar. Tudo em dia.'
                              : `Você ainda não tem ${TYPE_LABEL_PLURAL[typeFilter as TransactionType].toLowerCase()}.`
                    }
                    action={
                        hasFilters && (
                            <button
                                type="button"
                                onClick={() => {
                                    setQuery('');
                                    changeType('all');
                                }}
                                className={buttonClass('secondary')}
                            >
                                Limpar filtros
                            </button>
                        )
                    }
                />
            ) : (
                <>
                    {groups.map(group => (
                        <Panel key={group.key} className="px-4 pt-4 pb-2 [contain-intrinsic-size:auto_520px] [content-visibility:auto] md:px-6 md:pt-5">
                            <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-surface-border pb-3">
                                <h2 className="text-lg font-semibold">{group.title}</h2>
                                <p className="flex gap-3 text-sm tabular-nums">
                                    {group.income > 0 && <span className="text-income">{formatSignedBRL(group.income, '+')}</span>}
                                    {group.expense > 0 && <span className="text-expense">{formatSignedBRL(group.expense, '−')}</span>}
                                </p>
                            </header>
                            <ul className="divide-y divide-surface-border">
                                {group.items.map(t => (
                                    <li key={t.id}>
                                        <TransactionRow transaction={t} onClick={() => onEdit(t)} onPay={onPay} />
                                    </li>
                                ))}
                            </ul>
                        </Panel>
                    ))}

                    {filtered.length > limit && (
                        <button type="button" onClick={() => setLimit(value => value + PAGE_SIZE)} className={buttonClass('secondary', 'w-full')}>
                            Mostrar mais ({filtered.length - limit} restantes)
                        </button>
                    )}
                </>
            )}
        </div>
    );
}

export function EmptyState({ icon, title, text, action }: { icon: React.ReactNode; title: string; text: string; action?: React.ReactNode }) {
    return (
        <Panel className="flex flex-col items-center gap-4 px-6 py-12 text-center">
            <span className="grid size-14 place-items-center rounded-card bg-canvas-foreground/[0.06] text-muted-ink">{icon}</span>
            <div className="max-w-sm">
                <h2 className="text-lg font-semibold">{title}</h2>
                <p className="mt-1 text-muted-ink">{text}</p>
            </div>
            {action}
        </Panel>
    );
}

function ListSkeleton() {
    return (
        <div className="space-y-4" aria-busy="true" aria-label="Carregando movimentações">
            <div className="h-12 animate-pulse rounded-card bg-canvas-foreground/[0.06] motion-reduce:animate-none lg:w-80" />
            <Panel className="space-y-4 p-5">
                {Array.from({ length: 6 }, (_, i) => (
                    <div key={i} className="flex items-center gap-3">
                        <div className="size-10 animate-pulse rounded-chip bg-canvas-foreground/[0.06] motion-reduce:animate-none" />
                        <div className="h-4 flex-1 animate-pulse rounded bg-canvas-foreground/[0.06] motion-reduce:animate-none" />
                        <div className="h-4 w-20 animate-pulse rounded bg-canvas-foreground/[0.06] motion-reduce:animate-none" />
                    </div>
                ))}
            </Panel>
        </div>
    );
}
