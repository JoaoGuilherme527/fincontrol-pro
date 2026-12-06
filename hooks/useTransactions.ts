import { useCallback, useEffect, useMemo, useState } from 'react';
import { Transaction, Totals } from '@/lib/types';
import { calculateTotals } from '@/lib/period';
import { supabase, chunk } from '@/lib/supabase';
import { useToast } from '@/contexts/ToastContext';

const COLUMNS = 'id, description, amount, type, date, category';
/** Postgres "undefined_column": the database predates the paid column (migration not run yet). */
const UNDEFINED_COLUMN = '42703';

const sortTransactions = (list: Transaction[]) =>
    [...list].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

export function useTransactions(userId: string) {
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [loading, setLoading] = useState(true);
    /** The last load failed; the screen shows an inline alert with a retry. */
    const [loadError, setLoadError] = useState(false);
    /**
     * The database has the `paid` column (supabase/migrations/…_add_paid_to_transactions.sql).
     * Without it the app works as before and hides "contas a pagar".
     */
    const [billsEnabled, setBillsEnabled] = useState(true);
    const { showToast } = useToast();

    const reload = useCallback(async () => {
        let result = await supabase.from('transactions').select(`${COLUMNS}, paid, paid_at`);
        let hasPaid = true;
        if ((result.error as { code?: string } | null)?.code === UNDEFINED_COLUMN) {
            hasPaid = false;
            result = await supabase.from('transactions').select(COLUMNS);
        }
        const { data, error } = result;
        setLoadError(Boolean(error));
        if (!error) {
            setBillsEnabled(hasPaid);
            // numeric columns may come back as strings
            setTransactions(sortTransactions((data as Transaction[]).map(t => ({ ...t, amount: Number(t.amount) }))));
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

    /** Row as stored: drops `paid` when the column does not exist yet. */
    const toRow = <T extends Partial<Transaction>>(t: T): T => {
        if (billsEnabled) return t;
        const rest = { ...t };
        delete rest.paid;
        delete rest.paid_at;
        return rest;
    };

    const totals = useMemo<Totals>(() => calculateTotals(transactions), [transactions]);
    const finalBalance = totals.income - totals.expense - totals.investment;

    const addTransaction = (transaction: Omit<Transaction, 'id'>) => {
        const newTransaction: Transaction = { ...transaction, id: Date.now() };
        setTransactions(prev => sortTransactions([newTransaction, ...prev]));
        return persist(supabase.from('transactions').insert(toRow(newTransaction)));
    };

    /** Several entries at once (installments). Ids get +i so they stay unique within the batch. */
    const addTransactions = (list: Omit<Transaction, 'id'>[]) => {
        const now = Date.now();
        const created: Transaction[] = list.map((t, i) => ({ ...t, id: now + i }));
        setTransactions(prev => sortTransactions([...created, ...prev]));
        return persist(supabase.from('transactions').insert(created.map(toRow)));
    };

    const updateTransaction = (id: number, changes: Omit<Transaction, 'id'>) => {
        setTransactions(prev => sortTransactions(prev.map(t => (t.id === id ? { ...changes, id } : t))));
        return persist(supabase.from('transactions').update(toRow(changes)).eq('id', id));
    };

    const deleteTransaction = (id: number) => {
        setTransactions(prev => prev.filter(t => t.id !== id));
        return persist(supabase.from('transactions').delete().eq('id', id));
    };

    /** Registers a bill's payment on `paidAt`, or sets it back to pending with null. */
    const setPaid = (id: number, paidAt: string | null) => {
        const changes = { paid: paidAt !== null, paid_at: paidAt };
        setTransactions(prev => prev.map(t => (t.id === id ? { ...t, ...changes } : t)));
        return persist(supabase.from('transactions').update(changes).eq('id', id));
    };

    const deleteTransactions = (ids: number[]) => {
        const remove = new Set(ids);
        setTransactions(prev => prev.filter(t => !remove.has(t.id)));
        return persist(supabase.from('transactions').delete().in('id', ids));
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
                const { error } = await supabase.from('transactions').upsert(part.map(toRow), { onConflict: 'user_id,id' });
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
        billsEnabled,
        setPaid,
        totals,
        finalBalance,
        addTransaction,
        addTransactions,
        updateTransaction,
        deleteTransaction,
        deleteTransactions,
        replaceTransactions,
    };
}
