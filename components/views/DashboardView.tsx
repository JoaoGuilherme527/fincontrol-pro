'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { CalendarX, Layers, Plus } from 'lucide-react';
import { Panel } from '@/components/Panel';
import { PeriodPicker } from '@/components/PeriodSelector';
import { TransactionRow } from '@/components/TransactionRow';
import { GoalBar } from '@/components/GoalBar';
import { BillsPanel } from '@/components/BillsPanel';
import { summarizeBills } from '@/lib/bills';
import { SalaryCard } from '@/components/SalaryCard';
import type { SalaryConfig } from '@/lib/salary';
import { TYPE_BAR, TYPE_TEXT, TypeIcon } from '@/components/TypeIcon';
import { Transaction, TransactionType, Totals } from '@/lib/types';
import { formatAmount, formatBRL, formatCompact, formatPercent, formatSignedBRL } from '@/lib/currency';
import { PeriodFilter, calculateTotals, formatShortDate } from '@/lib/period';
import {
    CHART_SCROLL_THRESHOLD,
    Cashflow,
    CategoryShare,
    DateRange,
    SAVINGS_GOAL,
    buildCashflow,
    defaultBucket,
    expensesByCategory,
    getEffectiveRange,
    niceScale,
} from '@/lib/dashboard';
import { cn } from '@/lib/utils';

interface DashboardViewProps {
    /** All transactions, newest first. */
    transactions: Transaction[];
    /** Transactions inside the selected period, newest first. */
    periodTransactions: Transaction[];
    loading: boolean;
    period: PeriodFilter;
    onPeriodChange: (period: PeriodFilter) => void;
    onNewTransaction: (type?: TransactionType) => void;
    onEditTransaction: (transaction: Transaction) => void;
    onSeeAllTransactions: () => void;
    /** "Contas a pagar" needs the paid column in the database. */
    billsEnabled: boolean;
    /** Opens the payment dialog for a bill. */
    onPay: (transaction: Transaction) => void;
    onSeeBills: () => void;
    /** Shows "Próximo salário" when configured. */
    salary: SalaryConfig | null;
    onOpenSalary: () => void;
}

export function DashboardView({
    transactions,
    periodTransactions,
    loading,
    period,
    onPeriodChange,
    onNewTransaction,
    onEditTransaction,
    onSeeAllTransactions,
    billsEnabled,
    onPay,
    onSeeBills,
    salary,
    onOpenSalary,
}: DashboardViewProps) {
    const totals = useMemo(() => calculateTotals(periodTransactions), [periodTransactions]);
    const range = useMemo(() => getEffectiveRange(transactions, period), [transactions, period]);
    const cashflow = useMemo(() => buildCashflow(periodTransactions, range), [periodTransactions, range]);
    const categories = useMemo(() => expensesByCategory(periodTransactions), [periodTransactions]);
    // Monthly average counts from the first month with activity, like the chart's axis.
    const months = cashflow.granularity === 'month' ? Math.max(1, cashflow.buckets.length) : 1;
    const isEmpty = periodTransactions.length === 0;
    const bills = useMemo(() => summarizeBills(periodTransactions, transactions), [periodTransactions, transactions]);

    return (
        <div className="space-y-4">
            {/* On desktop the picker lives in the header */}
            <PeriodPicker period={period} onChange={onPeriodChange} count={periodTransactions.length} className="md:hidden" />

            {loading ? (
                <DashboardSkeleton />
            ) : (
                <>
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                        <BalanceCard totals={totals} />
                        <KpiCards totals={totals} months={months} onRegisterInvestment={() => onNewTransaction('investment')} />
                        <KpiList totals={totals} months={months} onRegisterInvestment={() => onNewTransaction('investment')} />
                    </div>

                    {salary && <SalaryCard salary={salary} onOpen={onOpenSalary} />}

                    {billsEnabled && bills.pending.length > 0 && (
                        <BillsPanel summary={bills} onPay={onPay} onEdit={onEditTransaction} onSeeAll={onSeeBills} />
                    )}

                    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
                        {isEmpty ? (
                            <EmptyPeriod
                                range={range}
                                showAllPeriod={period.type !== 'all'}
                                onNewTransaction={() => onNewTransaction()}
                                onShowAll={() => onPeriodChange({ type: 'all' })}
                            />
                        ) : (
                            <CashflowPanel cashflow={cashflow} />
                        )}
                        <CategoriesPanel categories={categories} />
                    </div>

                    <RecentPanel
                        transactions={periodTransactions.slice(0, 5)}
                        onEdit={onEditTransaction}
                        onPay={onPay}
                        onSeeAll={onSeeAllTransactions}
                    />
                </>
            )}
        </div>
    );
}

/* ───────────────────────────── KPIs ───────────────────────────── */

const balanceOf = (totals: Totals) => totals.income - totals.expense - totals.investment;
const shareOfIncome = (value: number, totals: Totals) => (totals.income > 0 ? value / totals.income : 0);

function BalanceCard({ totals }: { totals: Totals }) {
    const balance = balanceOf(totals);

    // Neutral wording and color even when negative: calm, not alarming.
    let caption: ReactNode;
    if (totals.income === 0 && balance === 0) caption = 'Nada entrou ou saiu no período';
    else if (balance < 0) caption = 'Saiu mais do que entrou';
    else if (totals.income === 0) caption = 'Nenhuma entrada no período';
    else caption = <>Sobrou <strong className="font-semibold text-canvas-foreground">{formatPercent(shareOfIncome(balance, totals))}</strong> do que entrou</>;

    return (
        <Panel className="border-brand/28 bg-linear-to-br from-surface to-brand/[0.06] p-6 md:col-span-2 xl:col-span-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <h2 className="whitespace-nowrap text-muted-ink">Saldo final</h2>
                <span className="hidden whitespace-nowrap text-xs text-muted-ink md:inline">Entradas − Saídas − Investido</span>
            </div>
            <p className="mt-3 flex items-baseline gap-2 tabular-nums">
                <span className="text-xl text-muted-ink">{balance < 0 ? '− R$' : 'R$'}</span>
                <span className="text-5xl font-bold tracking-tight xl:text-4xl 2xl:text-5xl">{formatAmount(Math.abs(balance))}</span>
            </p>
            <p className="mt-4 text-muted-ink">{caption}</p>
        </Panel>
    );
}

interface KpiProps {
    totals: Totals;
    months: number;
    onRegisterInvestment: () => void;
}

function incomeCaption(totals: Totals, months: number, compact = false) {
    if (months > 1) {
        const average = formatBRL(totals.income / months);
        return compact ? `Média ${average}/mês` : `Média de ${average} por mês`;
    }
    return 'No período';
}

function expenseCaption(totals: Totals) {
    return totals.income > 0 ? `${formatPercent(shareOfIncome(totals.expense, totals))} do que entrou` : 'No período';
}

function RegisterInvestmentLink({ onClick }: { onClick: () => void }) {
    return (
        <button type="button" onClick={onClick} className="text-investment underline underline-offset-2 hover:no-underline">
            Registrar aporte
        </button>
    );
}

/** Desktop/tablet: three separate cards. */
function KpiCards({ totals, months, onRegisterInvestment }: KpiProps) {
    const investedShare = shareOfIncome(totals.investment, totals);

    return (
        <>
            <KpiCard type="income" title="Entradas" value={formatSignedBRL(totals.income, '+')}>
                {incomeCaption(totals, months)}
            </KpiCard>
            <KpiCard type="expense" title="Saídas" value={formatSignedBRL(totals.expense, '−')}>
                {expenseCaption(totals)}
            </KpiCard>
            <KpiCard type="investment" title="Investido" value={formatBRL(totals.investment)}>
                <GoalBar share={investedShare} />
                <p className="mt-2">
                    {formatPercent(investedShare)} do que entrou · meta {formatPercent(SAVINGS_GOAL)} ·{' '}
                    <RegisterInvestmentLink onClick={onRegisterInvestment} />
                </p>
            </KpiCard>
        </>
    );
}

function KpiCard({ type, title, value, children }: { type: TransactionType; title: string; value: string; children: ReactNode }) {
    return (
        <Panel className="hidden p-6 md:block">
            <div className="flex items-center justify-between">
                <h2 className="text-muted-ink">{title}</h2>
                <TypeIcon type={type} size="sm" />
            </div>
            <p className={cn('mt-4 text-3xl font-bold tracking-tight tabular-nums', TYPE_TEXT[type])}>{value}</p>
            <div className="mt-3 text-sm text-muted-ink">{children}</div>
        </Panel>
    );
}

/** Mobile: the three totals stacked in one card. */
function KpiList({ totals, months, onRegisterInvestment }: KpiProps) {
    const rows: { type: TransactionType; title: string; value: string; caption: ReactNode }[] = [
        { type: 'income', title: 'Entradas', value: formatSignedBRL(totals.income, '+'), caption: incomeCaption(totals, months, true) },
        { type: 'expense', title: 'Saídas', value: formatSignedBRL(totals.expense, '−'), caption: expenseCaption(totals) },
        {
            type: 'investment',
            title: 'Investido',
            value: formatBRL(totals.investment),
            caption: (
                <>
                    {formatPercent(shareOfIncome(totals.investment, totals))} · meta {formatPercent(SAVINGS_GOAL)} ·{' '}
                    <RegisterInvestmentLink onClick={onRegisterInvestment} />
                </>
            ),
        },
    ];

    return (
        <Panel className="divide-y divide-surface-border px-4 md:hidden">
            {rows.map(row => (
                <div key={row.type} className="flex items-center gap-3 py-4">
                    <TypeIcon type={row.type} size="lg" />
                    <div className="min-w-0 flex-1">
                        <p className="text-lg">{row.title}</p>
                        <p className="text-sm text-muted-ink">{row.caption}</p>
                    </div>
                    <p className={cn('shrink-0 text-lg font-semibold tabular-nums', TYPE_TEXT[row.type])}>{row.value}</p>
                </div>
            ))}
        </Panel>
    );
}

/* ─────────────────────────── Cash flow ─────────────────────────── */

const SERIES: { type: TransactionType; label: string }[] = [
    { type: 'income', label: 'Entradas' },
    { type: 'expense', label: 'Saídas' },
    { type: 'investment', label: 'Investido' },
];

/** Width of each month group once the chart scrolls horizontally. */
const SCROLL_GROUP_WIDTH = 64;

function CashflowPanel({ cashflow }: { cashflow: Cashflow }) {
    const [selectedKey, setSelectedKey] = useState<string | null>(null);
    const scrollerRef = useRef<HTMLDivElement>(null);
    const { buckets, granularity } = cashflow;
    const selected = buckets.find(b => b.key === selectedKey) ?? defaultBucket(cashflow);
    const selectedIndex = selected ? buckets.indexOf(selected) : -1;
    const isDaily = granularity === 'day';
    const scrolls = !isDaily && buckets.length > CHART_SCROLL_THRESHOLD;

    // Long periods open on the most recent months, at the right edge.
    useEffect(() => {
        const scroller = scrollerRef.current;
        if (scrolls && scroller) scroller.scrollLeft = scroller.scrollWidth;
    }, [scrolls, buckets.length]);

    // Only draw the investment bar when there is something to show; keeps groups compact otherwise.
    const series = buckets.some(b => b.totals.investment > 0) ? SERIES : SERIES.slice(0, 2);
    const scale = niceScale(Math.max(0, ...buckets.flatMap(b => series.map(s => b.totals[s.type]))));
    const unit = isDaily ? 'dia' : 'mês';

    // Daily axis: label every 5th day plus the selected one, hiding labels that would collide with it.
    const showLabel = (index: number) => {
        if (!isDaily || buckets.length <= CHART_SCROLL_THRESHOLD || index === selectedIndex) return true;
        return index % 5 === 0 && Math.abs(index - selectedIndex) > 2;
    };

    return (
        <Panel className="flex flex-col p-5 md:p-6">
            <div className="flex items-start justify-between gap-4">
                <div>
                    <h2 className="text-xl font-semibold">Fluxo de caixa</h2>
                    <p className="hidden text-sm text-muted-ink md:block">Por {unit}, no período selecionado</p>
                </div>
                <p className="text-sm text-muted-ink md:hidden">por {unit}</p>
                <ul className="hidden flex-wrap justify-end gap-x-4 gap-y-1 text-sm text-muted-ink md:flex">
                    {SERIES.map(s => (
                        <li key={s.type} className="flex items-center gap-1.5">
                            <span aria-hidden="true" className={cn('size-2.5 rounded-sm', TYPE_BAR[s.type])} />
                            {s.label}
                        </li>
                    ))}
                </ul>
            </div>

            <div className="mt-6 flex">
                {/* Y axis, fixed while the bars scroll */}
                <div className="relative mr-3 hidden h-60 w-12 shrink-0 text-right text-xs text-muted-ink md:block">
                    {scale.ticks.map(tick => (
                        <span key={tick} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(tick / scale.max) * 100}%` }}>
                            {formatCompact(tick)}
                        </span>
                    ))}
                </div>

                <div ref={scrollerRef} className={cn('min-w-0 flex-1', scrolls && 'overflow-x-auto pb-2')}>
                    <div style={scrolls ? { minWidth: buckets.length * SCROLL_GROUP_WIDTH } : undefined}>
                        <div className="relative h-60 border-b border-surface-border">
                            {scale.ticks.slice(1).map(tick => (
                                <span
                                    key={tick}
                                    aria-hidden="true"
                                    className="absolute inset-x-0 border-t border-surface-border"
                                    style={{ bottom: `${(tick / scale.max) * 100}%` }}
                                />
                            ))}
                            <div className={cn('absolute inset-0 flex', isDaily ? 'gap-px md:gap-0.5' : 'gap-1')}>
                                {buckets.map(bucket => {
                                    const isSelected = bucket.key === selected?.key;
                                    return (
                                        <button
                                            key={bucket.key}
                                            type="button"
                                            onClick={() => setSelectedKey(bucket.key)}
                                            aria-pressed={isSelected}
                                            aria-label={`${bucket.title}: entradas ${formatBRL(bucket.totals.income)}, saídas ${formatBRL(bucket.totals.expense)}, investido ${formatBRL(bucket.totals.investment)}`}
                                            className={cn(
                                                'flex h-full min-w-0 flex-1 items-end justify-center transition-colors',
                                                isDaily ? 'gap-px rounded-t-md' : 'gap-[3px] rounded-t-xl px-0.5',
                                                isSelected ? 'bg-canvas-foreground/[0.06]' : 'hover:bg-canvas-foreground/[0.03]'
                                            )}
                                        >
                                            {series.map(s => {
                                                const value = bucket.totals[s.type];
                                                // Tiny but non-zero values stay visible as a sliver
                                                const height = value > 0 ? Math.max((value / scale.max) * 100, 1.5) : 0;
                                                return (
                                                    <span
                                                        key={s.type}
                                                        className={cn(
                                                            'w-full transition-[height] duration-500 motion-reduce:transition-none',
                                                            isDaily ? 'max-w-2.5 rounded-t-sm' : 'max-w-4 rounded-t-md',
                                                            TYPE_BAR[s.type]
                                                        )}
                                                        style={{ height: `${height}%` }}
                                                    />
                                                );
                                            })}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className={cn('mt-3 flex', isDaily ? 'gap-px md:gap-0.5' : 'gap-1')} aria-hidden="true">
                            {buckets.map((bucket, index) => (
                                <span key={bucket.key} className="flex min-w-0 flex-1 justify-center">
                                    <span
                                        className={cn(
                                            'whitespace-nowrap text-xs md:text-sm',
                                            !showLabel(index) && 'invisible',
                                            index === selectedIndex ? 'font-semibold text-canvas-foreground' : 'text-muted-ink'
                                        )}
                                    >
                                        {bucket.label}
                                    </span>
                                </span>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {selected && (
                <div aria-live="polite" className="mt-5 grid grid-cols-2 gap-x-4 gap-y-1 rounded-card border border-surface-border bg-canvas/50 px-5 py-4 tabular-nums md:flex md:flex-wrap md:items-center md:gap-x-6 md:whitespace-nowrap">
                    <p className="col-span-2 font-semibold md:mr-auto">{selected.title}</p>
                    <p className="text-income">{formatSignedBRL(selected.totals.income, '+')}</p>
                    <p className="text-expense">{formatSignedBRL(selected.totals.expense, '−')}</p>
                    <p className="text-investment">{formatBRL(selected.totals.investment)} investido</p>
                    <p className="text-muted-ink">
                        Saldo <strong className="font-semibold text-canvas-foreground">{formatBRL(balanceOf(selected.totals))}</strong>
                    </p>
                </div>
            )}
        </Panel>
    );
}

interface EmptyPeriodProps {
    range: DateRange | null;
    showAllPeriod: boolean;
    onNewTransaction: () => void;
    onShowAll: () => void;
}

/** Takes the chart's place when the period has no transactions. */
function EmptyPeriod({ range, showAllPeriod, onNewTransaction, onShowAll }: EmptyPeriodProps) {
    return (
        <Panel className="flex flex-col items-center justify-center gap-4 px-6 py-14 text-center">
            <span className="grid size-14 place-items-center rounded-card bg-canvas-foreground/[0.06] text-muted-ink">
                <CalendarX size={26} aria-hidden="true" />
            </span>
            <div>
                <p className="text-lg font-semibold">
                    {range ? `Nada registrado entre ${formatShortDate(range.start)} e ${formatShortDate(range.end)}` : 'Nada registrado ainda'}
                </p>
                <p className="mt-1 text-muted-ink">Registre uma movimentação ou olhe outro período.</p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
                <button
                    type="button"
                    onClick={onNewTransaction}
                    className="flex h-11 items-center gap-2 rounded-card bg-brand px-4 font-semibold text-brand-foreground transition-colors hover:bg-brand-hover"
                >
                    <Plus size={18} aria-hidden="true" /> Registrar movimentação
                </button>
                {showAllPeriod && (
                    <button
                        type="button"
                        onClick={onShowAll}
                        className="flex h-11 items-center gap-2 rounded-card border border-surface-border px-4 font-medium transition-colors hover:bg-canvas-foreground/[0.04]"
                    >
                        <Layers size={18} aria-hidden="true" /> Ver todo o período
                    </button>
                )}
            </div>
        </Panel>
    );
}

/* ────────────────────────── Categories ────────────────────────── */

const DESKTOP_CATEGORY_LIMIT = 5;
const MOBILE_CATEGORY_LIMIT = 3;

function CategoriesPanel({ categories }: { categories: CategoryShare[] }) {
    const [expanded, setExpanded] = useState(false);
    const visible = expanded ? categories : categories.slice(0, DESKTOP_CATEGORY_LIMIT);
    const showToggleDesktop = categories.length > DESKTOP_CATEGORY_LIMIT;
    const showToggleMobile = categories.length > MOBILE_CATEGORY_LIMIT;

    return (
        <Panel className="flex flex-col p-5 md:p-6">
            <h2 className="text-xl font-semibold">Para onde foi o dinheiro</h2>
            <p className="text-sm text-muted-ink">Saídas por categoria</p>

            {categories.length === 0 ? (
                <p className="py-12 text-center text-muted-ink">Nenhuma saída neste período.</p>
            ) : (
                <ul className="mt-5 space-y-4">
                    {visible.map((category, index) => (
                        <li key={category.name} className={cn(!expanded && index >= MOBILE_CATEGORY_LIMIT && 'max-md:hidden')}>
                            <div className="flex items-baseline justify-between gap-3">
                                <span className="truncate">{category.name}</span>
                                <span className="shrink-0 whitespace-nowrap tabular-nums">
                                    {formatBRL(category.total)}
                                    <span className="ml-3 inline-block w-12 text-right text-sm text-muted-ink">{formatPercent(category.share)}</span>
                                </span>
                            </div>
                            <div className="mt-2 h-2 rounded-full bg-canvas-foreground/[0.08]">
                                <div className="h-full rounded-full bg-expense/85" style={{ width: `${category.share * 100}%` }} />
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {(showToggleDesktop || showToggleMobile) && (
                <button
                    type="button"
                    onClick={() => setExpanded(value => !value)}
                    className={cn(
                        'mt-auto self-start pt-6 text-sm text-muted-ink underline underline-offset-4 hover:text-canvas-foreground',
                        !showToggleDesktop && 'md:hidden'
                    )}
                >
                    {expanded ? 'Ver menos' : `Ver todas as ${categories.length} categorias`}
                </button>
            )}
        </Panel>
    );
}

/* ──────────────────────────── Recent ──────────────────────────── */

function RecentPanel({ transactions, onEdit, onPay, onSeeAll }: { transactions: Transaction[]; onEdit: (t: Transaction) => void; onPay: (t: Transaction) => void; onSeeAll: () => void }) {
    return (
        <Panel className="p-5 md:p-6">
            <div className="flex items-center justify-between gap-4">
                <h2 className="text-xl font-semibold">Recentes</h2>
                <button type="button" onClick={onSeeAll} className="text-sm text-muted-ink underline underline-offset-4 hover:text-canvas-foreground">
                    Ver todas<span className="max-md:hidden"> as transações</span>
                </button>
            </div>

            {transactions.length === 0 ? (
                <p className="py-10 text-center text-muted-ink">Nenhuma movimentação neste período.</p>
            ) : (
                <ul className="mt-4">
                    {transactions.map(t => (
                        <li key={t.id} className="border-t border-surface-border">
                            <TransactionRow transaction={t} onClick={() => onEdit(t)} onPay={onPay} />
                        </li>
                    ))}
                </ul>
            )}
        </Panel>
    );
}

/* ─────────────────────────── Loading ─────────────────────────── */

function Bone({ className, style }: { className?: string; style?: CSSProperties }) {
    return <div style={style} className={cn('animate-pulse rounded-chip bg-canvas-foreground/[0.06] motion-reduce:animate-none', className)} />;
}

/** Same shapes as the dashboard, so nothing jumps when the data arrives. */
function DashboardSkeleton() {
    return (
        <div role="status" aria-label="Carregando suas finanças" className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {[0, 1, 2, 3].map(i => (
                    <Panel key={i} className={cn('space-y-4 p-6', i > 0 && 'max-md:hidden')}>
                        <Bone className="h-4 w-24" />
                        <Bone className="h-9 w-40" />
                        <Bone className="h-4 w-32" />
                    </Panel>
                ))}
            </div>
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
                <Panel className="p-6">
                    <Bone className="h-5 w-36" />
                    <div className="mt-6 flex h-60 items-end gap-4">
                        {[45, 70, 55, 85, 60, 75].map((height, i) => (
                            <Bone key={i} className="flex-1 rounded-b-none" style={{ height: `${height}%` }} />
                        ))}
                    </div>
                </Panel>
                <Panel className="space-y-5 p-6">
                    <Bone className="h-5 w-48" />
                    {[0, 1, 2, 3].map(i => (
                        <Bone key={i} className="h-8" />
                    ))}
                </Panel>
            </div>
        </div>
    );
}
