import { useCallback, useEffect, useMemo, useState } from 'react';
import { Transaction, Totals } from '@/lib/types';
import { calculateTotals } from '@/lib/period';
import { supabase, chunk } from '@/lib/supabase';
import { useToast } from '@/contexts/ToastContext';

const COLUMNS = 'id, description, amount, type, date, category';

const sortTransactions = (list: Transaction[]) =>
    [...list].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

export function useTransactions(userId: string) {
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [loading, setLoading] = useState(true);
    /** The last load failed; the screen shows an inline alert with a retry. */
    const [loadError, setLoadError] = useState(false);
    const { showToast } = useToast();

    const reload = useCallback(async () => {
        const { data, error } = await supabase.from('transactions').select(COLUMNS);
        setLoadError(Boolean(error));
        if (!error) {
            // numeric columns may come back as strings
            setTransactions(sortTransactions(data.map(t => ({ ...t, amount: Number(t.amount) }))));
        }
        setLoading(false);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [userId]);

    useEffect(() => {
        reload();
    }, [reload]);

    /** Runs a write; on failure tells the user and resyncs with the server, undoing the optimistic update. */
    const persist = async (write: PromiseLike<{ error: unknown }>) => {
        const { error } = await write;
        if (error) {
            showToast('Falha ao salvar na nuvem. Os dados foram recarregados.', 'error');
            await reload();
        }
    };

    const totals = useMemo<Totals>(() => calculateTotals(transactions), [transactions]);
    const finalBalance = totals.income - totals.expense - totals.investment;

    const addTransaction = (transaction: Omit<Transaction, 'id'>) => {
        const newTransaction: Transaction = { ...transaction, id: Date.now() };
        setTransactions(prev => sortTransactions([newTransaction, ...prev]));
        return persist(supabase.from('transactions').insert(newTransaction));
    };

    const updateTransaction = (id: number, changes: Omit<Transaction, 'id'>) => {
        setTransactions(prev => sortTransactions(prev.map(t => (t.id === id ? { ...changes, id } : t))));
        return persist(supabase.from('transactions').update(changes).eq('id', id));
    };

    const deleteTransaction = (id: number) => {
        setTransactions(prev => prev.filter(t => t.id !== id));
        return persist(supabase.from('transactions').delete().eq('id', id));
    };

    /**
     * Makes the cloud hold exactly `next`. Upserts first and deletes leftovers after,
     * so a failure midway never loses rows. Throws on error.
     */
    const replaceTransactions = async (next: Transaction[]) => {
        const keep = new Set(next.map(t => t.id));
        const leftovers = transactions.filter(t => !keep.has(t.id)).map(t => t.id);
        try {
            for (const part of chunk(next)) {
                const { error } = await supabase.from('transactions').upsert(part, { onConflict: 'user_id,id' });
                if (error) throw error;
            }
            for (const part of chunk(leftovers)) {
                const { error } = await supabase.from('transactions').delete().in('id', part);
                if (error) throw error;
            }
        } finally {
            await reload();
        }
    };

    return {
        transactions,
        loading,
        loadError,
        reload,
        totals,
        finalBalance,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        replaceTransactions,
    };
}
