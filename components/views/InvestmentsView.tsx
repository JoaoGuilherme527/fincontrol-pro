'use client';

import { useMemo } from 'react';
import { Plus, Sprout } from 'lucide-react';
import { buttonClass } from '@/components/Dialog';
import { GoalBar } from '@/components/GoalBar';
import { Panel } from '@/components/Panel';
import { TransactionRow } from '@/components/TransactionRow';
import { EmptyState } from '@/components/views/TransactionsView';
import { formatAmount, formatBRL, formatPercent } from '@/lib/currency';
import { SAVINGS_GOAL, expensesByCategory } from '@/lib/dashboard';
import { MONTH_NAMES, todayKey } from '@/lib/period';
import type { Transaction } from '@/lib/types';

interface InvestmentsViewProps {
    /** All transactions: income is needed to compare against the savings goal. */
    transactions: Transaction[];
    loading: boolean;
    onNewInvestment: () => void;
    onEdit: (transaction: Transaction) => void;
    onSeeAll: () => void;
}

const RECENT_LIMIT = 6;

/** Everything invested so far, this month against the 20% goal, where it went and the latest deposits. */
export function InvestmentsView({ transactions, loading, onNewInvestment, onEdit, onSeeAll }: InvestmentsViewProps) {
    const summary = useMemo(() => {
        const month = todayKey().slice(0, 7);
        const investments = transactions.filter(t => t.type === 'investment');
        let total = 0;
        let monthInvested = 0;
        let monthIncome = 0;
        for (const t of transactions) {
            if (t.type === 'investment') total += t.amount;
            if (!t.date.startsWith(month)) continue;
            if (t.type === 'investment') monthInvested += t.amount;
            if (t.type === 'income') monthIncome += t.amount;
        }
        return {
            investments,
            total,
            monthInvested,
            monthIncome,
            first: investments.at(-1)?.date,
            byCategory: expensesByCategory(investments, 'investment'),
        };
    }, [transactions]);

    if (loading) {
        return (
            <div className="grid gap-4 md:grid-cols-2" aria-busy="true" aria-label="Carregando investimentos">
                {[0, 1, 2, 3].map(i => (
                    <div key={i} className="h-44 animate-pulse rounded-panel bg-canvas-foreground/[0.06] motion-reduce:animate-none" />
                ))}
            </div>
        );
    }

    if (summary.investments.length === 0) {
        return (
            <EmptyState
                icon={<Sprout size={26} aria-hidden="true" />}
                title="Nenhum aporte ainda"
                text={`Quando guardar dinheiro, registre aqui como investimento. A meta sugerida é ${formatPercent(SAVINGS_GOAL)} do que entra.`}
                action={
                    <button type="button" onClick={onNewInvestment} className={buttonClass('primary')}>
                        <Plus size={18} aria-hidden="true" /> Registrar aporte
                    </button>
                }
            />
        );
    }

    const monthName = MONTH_NAMES[new Date().getMonth()].toLowerCase();
    const monthShare = summary.monthIncome > 0 ? summary.monthInvested / summary.monthIncome : 0;
    const goalAmount = summary.monthIncome * SAVINGS_GOAL;
    const missing = Math.max(0, goalAmount - summary.monthInvested);
    const [firstYear, firstMonth] = (summary.first ?? '').split('-').map(Number);
    const count = summary.investments.length;

    return (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
            <Panel className="border-investment-border bg-linear-to-br from-surface to-investment/[0.07] p-6">
                <h2 className="text-muted-ink">Total investido</h2>
                <p className="mt-3 flex items-baseline gap-2 tabular-nums">
                    <span className="text-xl text-muted-ink">R$</span>
                    <span className="text-5xl font-bold tracking-tight">{formatAmount(summary.total)}</span>
                </p>
                <p className="mt-4 text-muted-ink">
                    Em {count} {count === 1 ? 'aporte' : 'aportes'}
                    {firstMonth ? ` desde ${MONTH_NAMES[firstMonth - 1].toLowerCase()} de ${firstYear}` : ''}
                </p>
            </Panel>

            <Panel className="flex flex-col p-6">
                <div className="flex items-baseline justify-between gap-3">
                    <h2 className="text-muted-ink">Em {monthName}</h2>
                    <span className="text-sm text-muted-ink">meta {formatPercent(SAVINGS_GOAL)} do que entrou</span>
                </div>
                <p className="mt-3 text-3xl font-bold tracking-tight text-investment tabular-nums">{formatBRL(summary.monthInvested)}</p>
                <div className="mt-4">
                    <GoalBar share={monthShare} />
                </div>
                <p className="mt-3 text-sm text-muted-ink">
                    {summary.monthIncome === 0
                        ? 'Nenhuma entrada este mês ainda, então não há meta para comparar.'
                        : missing > 0
                          ? `${formatPercent(monthShare)} do que entrou. Faltam ${formatBRL(missing)} para a meta.`
                          : `${formatPercent(monthShare)} do que entrou. Meta do mês alcançada.`}
                </p>
                <button type="button" onClick={onNewInvestment} className={buttonClass('secondary', 'mt-5 self-start')}>
                    <Plus size={18} aria-hidden="true" /> Registrar aporte
                </button>
            </Panel>

            <Panel className="p-5 md:p-6">
                <h2 className="text-xl font-semibold">Onde está o dinheiro</h2>
                <p className="text-sm text-muted-ink">Investido por categoria, desde o início</p>
                <ul className="mt-5 space-y-4">
                    {summary.byCategory.map(category => (
                        <li key={category.name}>
                            <div className="flex items-baseline justify-between gap-3">
                                <span className="truncate">{category.name}</span>
                                <span className="shrink-0 whitespace-nowrap tabular-nums">
                                    {formatBRL(category.total)}
                                    <span className="ml-3 inline-block w-12 text-right text-sm text-muted-ink">{formatPercent(category.share)}</span>
                                </span>
                            </div>
                            <div className="mt-2 h-2 rounded-full bg-canvas-foreground/[0.08]">
                                <div className="h-full rounded-full bg-investment/85" style={{ width: `${category.share * 100}%` }} />
                            </div>
                        </li>
                    ))}
                </ul>
            </Panel>

            <Panel className="p-5 md:p-6">
                <div className="flex items-center justify-between gap-4">
                    <h2 className="text-xl font-semibold">Últimos aportes</h2>
                    {count > RECENT_LIMIT && (
                        <button type="button" onClick={onSeeAll} className="text-sm text-muted-ink underline underline-offset-4 hover:text-canvas-foreground">
                            Ver todos
                        </button>
                    )}
                </div>
                <ul className="mt-3 divide-y divide-surface-border">
                    {summary.investments.slice(0, RECENT_LIMIT).map(t => (
                        <li key={t.id}>
                            <TransactionRow transaction={t} onClick={() => onEdit(t)} compact />
                        </li>
                    ))}
                </ul>
            </Panel>
        </div>
    );
}
