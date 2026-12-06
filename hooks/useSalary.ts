import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { SalaryConfig, isValidConfig } from '@/lib/salary';

/** Postgres "undefined_table" / PostgREST "table not in schema cache": migration not run yet. */
const MISSING_TABLE = new Set(['42P01', 'PGRST205']);

const localKey = (userId: string) => `fincontrol-salary-${userId}`;

function readLocal(userId: string): SalaryConfig | null {
    try {
        const parsed: unknown = JSON.parse(localStorage.getItem(localKey(userId)) ?? 'null');
        return isValidConfig(parsed) ? parsed : null;
    } catch {
        return null;
    }
}

/**
 * The user's salary setup. Lives in the `salary_settings` table; until that table exists
 * (supabase/migrations/…_create_salary_settings.sql) it is kept in this browser only.
 */
export function useSalary(userId: string) {
    const [salary, setSalary] = useState<SalaryConfig | null>(null);
    const [loading, setLoading] = useState(true);
    /** false: saved only on this device because the table is missing. */
    const [synced, setSynced] = useState(true);

    useEffect(() => {
        let cancelled = false;
        supabase
            .from('salary_settings')
            .select('config')
            .maybeSingle()
            .then(({ data, error }) => {
                if (cancelled) return;
                if (error && MISSING_TABLE.has((error as { code?: string }).code ?? '')) {
                    setSynced(false);
                    setSalary(readLocal(userId));
                } else if (!error) {
                    setSynced(true);
                    setSalary(isValidConfig(data?.config) ? data.config : null);
                }
                setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [userId]);

    /** Saves the setup; throws on failure so the screen can say so. */
    const save = async (config: SalaryConfig) => {
        if (!synced) {
            localStorage.setItem(localKey(userId), JSON.stringify(config));
            setSalary(config);
            return;
        }
        const { error } = await supabase.from('salary_settings').upsert({ config, updated_at: new Date().toISOString() });
        if (error) throw error;
        setSalary(config);
    };

    /** Removes the setup. */
    const clear = async () => {
        if (!synced) localStorage.removeItem(localKey(userId));
        else {
            const { error } = await supabase.from('salary_settings').delete().eq('user_id', userId);
            if (error) throw error;
        }
        setSalary(null);
    };

    return { salary, loading, synced, save, clear };
}
