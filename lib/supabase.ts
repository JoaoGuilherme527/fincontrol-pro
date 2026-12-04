import { createClient } from '@supabase/supabase-js';

// Browser-only client: the app renders entirely on the client, so the session lives in localStorage
// and the OAuth redirect (?code=...) is exchanged automatically on page load.
export const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { flowType: 'pkce' } }
);

/** Splits a list into chunks so large imports stay under request-size limits. */
export function chunk<T>(list: T[], size = 500): T[][] {
    const out: T[][] = [];
    for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
    return out;
}
