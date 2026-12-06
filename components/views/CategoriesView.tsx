'use client';

import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { CategoryModal } from '@/components/CategoryModal';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { buttonClass } from '@/components/Dialog';
import { Panel } from '@/components/Panel';
import { TYPE_LABEL_PLURAL, TypeIcon } from '@/components/TypeIcon';
import type { Categories, Category, Transaction, TransactionType } from '@/lib/types';
import { cn } from '@/lib/utils';

interface CategoriesViewProps {
    categories: Categories;
    transactions: Transaction[];
    onAddCategory: (type: TransactionType, name: string) => void;
    onEditCategory: (type: TransactionType, id: string, newName: string) => void;
    onDeleteCategory: (type: TransactionType, id: string) => void;
}

const TYPES: TransactionType[] = ['expense', 'income', 'investment'];

const ACTIVE_TAB: Record<TransactionType, string> = {
    income: 'border-income-border bg-income-soft text-income',
    expense: 'border-expense-border bg-expense-soft text-expense',
    investment: 'border-investment-border bg-investment-soft text-investment',
};

type ModalState = { kind: 'add' } | { kind: 'edit'; category: Category } | { kind: 'delete'; category: Category } | null;

export function CategoriesView({ categories, transactions, onAddCategory, onEditCategory, onDeleteCategory }: CategoriesViewProps) {
    const [activeType, setActiveType] = useState<TransactionType>('expense');
    const [modal, setModal] = useState<ModalState>(null);

    // How many transactions use each category, so people know what a rename or delete touches
    const usage = useMemo(() => {
        const counts = new Map<string, number>();
        for (const t of transactions) {
            const key = `${t.type}:${t.category}`;
            counts.set(key, (counts.get(key) ?? 0) + 1);
        }
        return counts;
    }, [transactions]);

    const list = categories[activeType];
    const countOf = (category: Category) => usage.get(`${activeType}:${category.name}`) ?? 0;
    const close = () => setModal(null);

    return (
        <div className="space-y-4">
            <div role="tablist" aria-label="Tipo de categoria" className="grid grid-cols-3 gap-2 md:inline-grid md:w-auto">
                {TYPES.map(type => {
                    const active = type === activeType;
                    return (
                        <button
                            key={type}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setActiveType(type)}
                            className={cn(
                                'flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-card border px-2 py-2 text-sm font-medium transition-colors md:min-h-12 md:flex-row md:gap-2 md:px-4',
                                active ? ACTIVE_TAB[type] : 'border-surface-border bg-surface text-muted-ink hover:text-canvas-foreground'
                            )}
                        >
                            <TypeIcon type={type} size="xs" className={cn(!active && 'bg-transparent text-muted-ink')} />
                            <span className="truncate">{TYPE_LABEL_PLURAL[type]}</span>
                            <span className="text-xs opacity-70 tabular-nums md:text-sm">{categories[type].length}</span>
                        </button>
                    );
                })}
            </div>

            <Panel role="tabpanel" className="p-4 md:p-6">
                <header className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                        <h2 className="text-xl font-semibold">{TYPE_LABEL_PLURAL[activeType]}</h2>
                        <p className="text-sm text-muted-ink">
                            {list.length} {list.length === 1 ? 'categoria' : 'categorias'}
                        </p>
                    </div>
                    <button type="button" onClick={() => setModal({ kind: 'add' })} className={buttonClass('primary')}>
                        <Plus size={18} aria-hidden="true" />
                        <span>
                            Nova<span className="max-sm:hidden"> categoria</span>
                        </span>
                    </button>
                </header>

                {list.length === 0 ? (
                    <p className="py-12 text-center text-muted-ink">Nenhuma categoria aqui. Crie a primeira.</p>
                ) : (
                    <ul className="mt-4 grid grid-cols-1 gap-x-6 divide-y divide-surface-border md:grid-cols-2 md:divide-y-0 xl:grid-cols-3">
                        {list.map(category => {
                            const count = countOf(category);
                            return (
                                <li key={category.id} className="flex min-h-14 items-center gap-3 py-1.5 md:border-b md:border-surface-border">
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate font-medium">{category.name}</p>
                                        <p className="text-sm text-muted-ink">
                                            {count === 0 ? 'Sem movimentações' : `${count} ${count === 1 ? 'movimentação' : 'movimentações'}`}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setModal({ kind: 'edit', category })}
                                        aria-label={`Renomear ${category.name}`}
                                        className="grid size-11 shrink-0 place-items-center rounded-card text-muted-ink transition-colors hover:bg-canvas-foreground/[0.05] hover:text-canvas-foreground"
                                    >
                                        <Pencil size={18} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setModal({ kind: 'delete', category })}
                                        aria-label={`Excluir ${category.name}`}
                                        className="grid size-11 shrink-0 place-items-center rounded-card text-muted-ink transition-colors hover:bg-danger-soft hover:text-danger"
                                    >
                                        <Trash2 size={18} />
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </Panel>

            <p className="px-1 text-sm text-muted-ink">
                Renomear ou excluir uma categoria não muda as movimentações já registradas: elas mantêm o nome que tinham.
            </p>

            {(modal?.kind === 'add' || modal?.kind === 'edit') && (
                <CategoryModal
                    mode={modal.kind}
                    type={activeType}
                    initialName={modal.kind === 'edit' ? modal.category.name : ''}
                    existingNames={list.map(c => c.name)}
                    onClose={close}
                    onSubmit={name => {
                        if (modal.kind === 'add') onAddCategory(activeType, name);
                        else onEditCategory(activeType, modal.category.id, name);
                        close();
                    }}
                />
            )}

            {modal?.kind === 'delete' && (
                <ConfirmDialog
                    title={`Excluir “${modal.category.name}”?`}
                    description={
                        countOf(modal.category) > 0
                            ? `As ${countOf(modal.category)} movimentações com essa categoria continuam no histórico, só a opção some da lista.`
                            : 'Ela some da lista de categorias.'
                    }
                    confirmLabel="Excluir categoria"
                    onConfirm={() => {
                        onDeleteCategory(activeType, modal.category.id);
                        close();
                    }}
                    onCancel={close}
                />
            )}
        </div>
    );
}
