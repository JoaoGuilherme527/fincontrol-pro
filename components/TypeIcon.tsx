import { ArrowDownLeft, ArrowUpRight, Sprout } from 'lucide-react';
import type { TransactionType } from '@/lib/types';
import { cn } from '@/lib/utils';

export const TYPE_TEXT: Record<TransactionType, string> = {
    income: 'text-income',
    expense: 'text-expense',
    investment: 'text-investment',
};

export const TYPE_LABEL: Record<TransactionType, string> = {
    income: 'Entrada',
    expense: 'Saída',
    investment: 'Investimento',
};

export const TYPE_LABEL_PLURAL: Record<TransactionType, string> = {
    income: 'Entradas',
    expense: 'Saídas',
    investment: 'Investimentos',
};

export const TYPE_BAR: Record<TransactionType, string> = {
    income: 'bg-income',
    expense: 'bg-expense',
    investment: 'bg-investment',
};

const TYPE_TILE: Record<TransactionType, string> = {
    income: 'bg-income-soft text-income',
    expense: 'bg-expense-soft text-expense',
    investment: 'bg-investment-soft text-investment',
};

const TYPE_ICON = { income: ArrowDownLeft, expense: ArrowUpRight, investment: Sprout };

const SIZES = {
    xs: { tile: 'size-6 rounded-md', icon: 14 },
    sm: { tile: 'size-9 rounded-chip', icon: 16 },
    md: { tile: 'size-10 rounded-chip', icon: 20 },
    lg: { tile: 'size-12 rounded-card', icon: 20 },
};

/** Tinted square with the icon of a transaction type (entrada, saída, investimento). */
export function TypeIcon({ type, size = 'md', className }: { type: TransactionType; size?: keyof typeof SIZES; className?: string }) {
    const Icon = TYPE_ICON[type];
    return (
        <span aria-hidden="true" className={cn('grid shrink-0 place-items-center', TYPE_TILE[type], SIZES[size].tile, className)}>
            <Icon size={SIZES[size].icon} />
        </span>
    );
}
