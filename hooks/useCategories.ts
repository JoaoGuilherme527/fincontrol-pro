import { useCallback, useEffect, useState } from 'react';
import { Category, Categories, TransactionType, DEFAULT_INCOME_CATEGORIES, DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INVESTMENT_CATEGORIES } from '@/lib/types';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/contexts/ToastContext';

export const DEFAULT_CATEGORIES: Categories = {
    income: DEFAULT_INCOME_CATEGORIES,
    expense: DEFAULT_EXPENSE_CATEGORIES,
    investment: DEFAULT_INVESTMENT_CATEGORIES,
};

const EMPTY: Categories = { income: [], expense: [], investment: [] };

const flatten = (c: Categories): Category[] => [...c.income, ...c.expense, ...c.investment];

type CategoryRow = Category & { created_at: string };

function group(rows: CategoryRow[]): Categories {
    // Rows inserted together share created_at; numeric id compare keeps "inc-2" before "inc-10".
    const sorted = [...rows].sort(
        (a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id, undefined, { numeric: true })
    );
    const result: Categories = { income: [], expense: [], investment: [] };
    for (const { id, name, type } of sorted) result[type].push({ id, name, type });
    return result;
}

export function useCategories(userId: string) {
    const [categories, setCategories] = useState<Categories>(EMPTY);
    const [loading, setLoading] = useState(true);
    const { showToast } = useToast();

    const reload = useCallback(async () => {
        const { data, error } = await supabase.from('categories').select('id, name, type, created_at');
        if (error) {
            showToast('Não foi possível carregar as categorias.', 'error');
        } else if (data.length === 0) {
            // First login: seed the defaults. ignoreDuplicates makes a concurrent seed from another device harmless.
            const { error: seedError } = await supabase
                .from('categories')
                .upsert(flatten(DEFAULT_CATEGORIES), { onConflict: 'user_id,id', ignoreDuplicates: true });
            if (!seedError) return reload();
            showToast('Não foi possível criar as categorias padrão.', 'error');
        } else {
            setCategories(group(data as CategoryRow[]));
        }
        setLoading(false);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [userId]);

    useEffect(() => {
        reload();
    }, [reload]);

    const persist = async (write: PromiseLike<{ error: unknown }>) => {
        const { error } = await write;
        if (error) {
            showToast('Falha ao salvar na nuvem. Os dados foram recarregados.', 'error');
            await reload();
        }
    };

    const addCategory = (type: TransactionType, name: string) => {
        const newCategory: Category = { id: `${type}-${Date.now()}`, name, type };
        setCategories(prev => ({ ...prev, [type]: [...prev[type], newCategory] }));
        return persist(supabase.from('categories').insert(newCategory));
    };

    const editCategory = (type: TransactionType, id: string, newName: string) => {
        setCategories(prev => ({
            ...prev,
            [type]: prev[type].map(cat => (cat.id === id ? { ...cat, name: newName } : cat)),
        }));
        return persist(supabase.from('categories').update({ name: newName }).eq('id', id));
    };

    const deleteCategory = (type: TransactionType, id: string) => {
        setCategories(prev => ({ ...prev, [type]: prev[type].filter(cat => cat.id !== id) }));
        return persist(supabase.from('categories').delete().eq('id', id));
    };

    /** Makes the cloud hold exactly `next`: upsert first, then delete leftovers. Throws on error. */
    const replaceCategories = async (next: Categories) => {
        const rows = flatten(next);
        const keep = new Set(rows.map(c => c.id));
        const leftovers = flatten(categories).filter(c => !keep.has(c.id)).map(c => c.id);
        try {
            const { error } = await supabase.from('categories').upsert(rows, { onConflict: 'user_id,id' });
            if (error) throw error;
            if (leftovers.length) {
                const { error: delError } = await supabase.from('categories').delete().in('id', leftovers);
                if (delError) throw delError;
            }
        } finally {
            await reload();
        }
    };

    const getCategoriesByType = (type: TransactionType): Category[] => categories[type] || [];

    const getCategoryNames = (type: TransactionType): string[] => categories[type].map(cat => cat.name);

    return {
        categories,
        loading,
        addCategory,
        editCategory,
        deleteCategory,
        getCategoriesByType,
        getCategoryNames,
        replaceCategories,
    };
}
