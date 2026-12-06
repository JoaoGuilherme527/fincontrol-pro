'use client';

import { Panel } from '@/components/Panel';
import { OverdueBadge, PayButton, dueLabel } from '@/components/BillStatus';
import { formatBRL, formatSignedBRL } from '@/lib/currency';
import { BillsSummary, isOverdue } from '@/lib/bills';
import { todayKey } from '@/lib/period';
import type { Transaction } from '@/lib/types';
import { cn } from '@/lib/utils';

const VISIBLE = 5;

interface BillsPanelProps {
    summary: BillsSummary;
    /** Opens the payment dialog. */
    onPay: (transaction: Transaction) => void;
    onEdit: (transaction: Transaction) => void;
    onSeeAll: () => void;
}



/** Bills of the period still to pay, soonest first, each with a one-tap "paga" check. */
export function BillsPanel({ summary, onPay, onEdit, onSeeAll }: BillsPanelProps) {
    const { pending, pendingAmount, paidCount, total, overdueCount: overdue } = summary;
    const today = todayKey();

    return (
        <Panel className="p-5 md:p-6">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                <div>
                    <h2 className="text-xl font-semibold">Contas a pagar</h2>
                    <p className="text-sm text-muted-ink">
                        {total > 0 ? `${paidCount} de ${total} ${total === 1 ? 'paga' : 'pagas'} no período` : 'Nenhuma conta neste período'}
                        {overdue > 0 && (
                            <>
                                {' · '}
                                <span className="font-medium text-danger">
                                    {overdue} {overdue === 1 ? 'vencida' : 'vencidas'}
                                </span>
                            </>
                        )}
                    </p>
                </div>
                <p className="sm:text-right">
                    <span className="text-sm text-muted-ink sm:block">Falta pagar </span>
                    <span className="text-xl font-bold text-expense tabular-nums">{formatBRL(pendingAmount)}</span>
                </p>
            </div>

            {total > 0 && (
                <div
                    className="mt-4 h-2 rounded-full bg-canvas-foreground/[0.08]"
                    role="progressbar"
                    aria-label="Contas pagas no período"
                    aria-valuemin={0}
                    aria-valuemax={total}
                    aria-valuenow={paidCount}
                >
                    <div className="h-full rounded-full bg-income transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${(paidCount / total) * 100}%` }} />
                </div>
            )}

            <ul className="mt-3 divide-y divide-surface-border">
                {pending.slice(0, VISIBLE).map(t => (
                    <li key={t.id} className="flex items-center gap-2">
                        <button type="button" onClick={() => onEdit(t)} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-card py-2 pr-1 text-left">
                            <span className="min-w-0 flex-1">
                                <span className="flex items-center gap-2">
                                    <span className="truncate font-medium">{t.description}</span>
                                    {isOverdue(t, today) && <OverdueBadge />}
                                </span>
                                <span className={cn('block truncate text-sm', isOverdue(t, today) ? 'font-medium text-danger' : 'text-muted-ink')}>
                                    {dueLabel(t, today)} · {t.category}
                                </span>
                            </span>
                            <span className="font-semibold whitespace-nowrap text-expense tabular-nums">{formatSignedBRL(t.amount, '−')}</span>
                        </button>
                        <PayButton transaction={t} onPay={onPay} />
                    </li>
                ))}
            </ul>

            {pending.length > VISIBLE && (
                <button type="button" onClick={onSeeAll} className="mt-3 text-sm text-muted-ink underline underline-offset-4 hover:text-canvas-foreground">
                    Ver todas as {pending.length} contas a pagar
                </button>
            )}
        </Panel>
    );
}
