'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, Loader2, Lock } from 'lucide-react';
import { BrandLogo, BrandMark } from '@/components/BrandMark';
import { signInWithGoogle } from '@/hooks/useAuth';
import { TYPE_TEXT, TypeIcon } from '@/components/TypeIcon';
import type { TransactionType } from '@/lib/types';
import { formatAmount } from '@/lib/currency';
import { cn } from '@/lib/utils';

/** Full-screen placeholder while Supabase checks for an existing session. */
export function SessionLoading() {
    return (
        <div className="min-h-dvh flex flex-col items-center justify-center gap-4 bg-canvas text-muted-ink">
            <BrandMark size="lg" />
            <p className="flex items-center gap-2 text-sm" role="status">
                <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                Carregando suas finanças…
            </p>
        </div>
    );
}

/** Supabase sends OAuth failures back as ?error=…&error_description=… on the redirect URL. */
const REDIRECT_ERROR_PARAMS = ['error', 'error_code', 'error_description'];

function hasRedirectError(): boolean {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return REDIRECT_ERROR_PARAMS.some(key => params.has(key));
}

export function LoginScreen() {
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(hasRedirectError);

    // Drop the error params so a refresh doesn't show the error again.
    useEffect(() => {
        const url = new URL(window.location.href);
        if (!REDIRECT_ERROR_PARAMS.some(key => url.searchParams.has(key))) return;
        REDIRECT_ERROR_PARAMS.forEach(key => url.searchParams.delete(key));
        window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }, []);

    const handleLogin = async () => {
        setBusy(true);
        setFailed(false);
        const { error } = await signInWithGoogle();
        // On success the browser navigates to Google, so the button stays busy until then.
        if (error) {
            setFailed(true);
            setBusy(false);
        }
    };

    return (
        <div className="min-h-dvh bg-canvas text-canvas-foreground lg:grid lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <HeroPanel />

            <main className="min-h-dvh flex flex-col px-6 pt-14 pb-8 sm:px-10 lg:items-center lg:justify-center lg:py-16">
                {/* Mobile intro: on desktop this content lives in the hero panel */}
                <div className="lg:hidden">
                    <BrandLogo />
                    <h1 className="mt-8 text-4xl font-bold leading-[1.05] tracking-tight">
                        Quanto entrou, quanto saiu e quanto você guardou.
                    </h1>
                    <p className="mt-4 text-lg leading-relaxed text-muted-ink">
                        Seu dinheiro organizado em um só lugar, sem planilha e sem complicação.
                    </p>
                    <TypeList />
                </div>

                <div className="mt-auto pt-10 w-full lg:mt-0 lg:pt-0 lg:max-w-md">
                    <div className="hidden lg:block mb-8">
                        <h2 className="text-4xl font-bold tracking-tight">Entrar</h2>
                        <p className="mt-3 text-lg leading-relaxed text-muted-ink">
                            Use sua conta Google. Não precisa criar senha nem preencher cadastro.
                        </p>
                    </div>

                    {failed && (
                        <div
                            role="alert"
                            className="mb-4 flex gap-3 rounded-card border border-danger-border bg-danger-soft p-4 text-danger"
                        >
                            <AlertCircle size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
                            <div>
                                <p className="font-semibold">Não foi possível entrar</p>
                                <p className="mt-1 text-sm leading-relaxed text-canvas-foreground/80">
                                    O login com o Google não foi concluído. Confira sua internet e tente de novo.
                                </p>
                            </div>
                        </div>
                    )}

                    <button
                        type="button"
                        onClick={handleLogin}
                        disabled={busy}
                        aria-busy={busy}
                        className="flex h-14 w-full items-center justify-center gap-3 rounded-card bg-action text-lg font-medium text-action-foreground transition-colors hover:bg-action-hover disabled:cursor-wait disabled:opacity-80"
                    >
                        {busy ? (
                            <>
                                <Loader2 size={22} className="animate-spin" aria-hidden="true" />
                                Abrindo o Google…
                            </>
                        ) : failed ? (
                            'Tentar de novo'
                        ) : (
                            <>
                                <GoogleIcon />
                                Continuar com Google
                            </>
                        )}
                    </button>

                    {busy ? (
                        <p className="mt-4 text-center text-sm text-muted-ink">
                            Você vai voltar para cá assim que entrar.
                        </p>
                    ) : (
                        <>
                            <p className="mt-4 flex items-center justify-center gap-2 text-sm text-muted-ink lg:hidden">
                                <Lock size={16} aria-hidden="true" />
                                Sem senha. Seus dados ficam na sua conta.
                            </p>
                            <div className="mt-6 hidden gap-3 rounded-card border border-surface-border bg-surface p-5 leading-relaxed lg:flex">
                                <Lock size={20} className="mt-0.5 shrink-0 text-muted-ink" aria-hidden="true" />
                                <p>
                                    Seus dados ficam guardados na sua conta e você acessa de qualquer aparelho.
                                    Dá para exportar tudo quando quiser.
                                </p>
                            </div>
                        </>
                    )}
                </div>
            </main>
        </div>
    );
}

/** Desktop-only left panel: always dark, with a sample of what the dashboard tells you. */
function HeroPanel() {
    return (
        <aside className="dark hidden lg:flex min-h-dvh flex-col bg-canvas px-14 py-12 text-canvas-foreground xl:px-20">
            <BrandLogo />

            <div className="my-auto max-w-xl py-12">
                <h1 className="text-5xl font-bold leading-[1.05] tracking-tight xl:text-6xl">
                    Quanto entrou, quanto saiu e quanto você guardou.
                </h1>
                <p className="mt-6 text-lg leading-relaxed text-muted-ink">
                    Organize seu dinheiro em um só lugar, sem planilha e sem complicação. Leva segundos para
                    registrar um gasto.
                </p>
                <ExampleSummary />
            </div>

            <p className="text-sm text-muted-ink">Entradas, saídas e investimentos, cada um no seu lugar.</p>
        </aside>
    );
}

const EXAMPLE = { income: 5200, expense: 3150, investment: 1040 };
const SAVINGS_GOAL = 0.2;

function ExampleSummary() {
    const balance = EXAMPLE.income - EXAMPLE.expense - EXAMPLE.investment;
    const savedRate = EXAMPLE.investment / EXAMPLE.income;
    const progress = Math.min(savedRate / SAVINGS_GOAL, 1);

    return (
        <div className="mt-10 rounded-panel border border-surface-border bg-surface p-7" aria-label="Exemplo de resumo do mês">
            <div className="flex items-start justify-between gap-4">
                <p className="text-sm text-muted-ink whitespace-nowrap">Sobrou no mês</p>
                <span className="rounded-full border border-surface-border px-3 py-0.5 text-xs text-muted-ink">
                    Exemplo
                </span>
            </div>
            <p className="mt-1 flex items-baseline gap-2 tabular-nums">
                <span className="text-xl text-muted-ink">R$</span>
                <span className="text-5xl font-bold tracking-tight">{formatAmount(balance)}</span>
            </p>

            <ul className="mt-6 space-y-3">
                <SummaryRow tone="income" label="Entradas" value={`+ R$ ${formatAmount(EXAMPLE.income)}`} />
                <SummaryRow tone="expense" label="Saídas" value={`− R$ ${formatAmount(EXAMPLE.expense)}`} />
                <SummaryRow tone="investment" label="Investido" value={`R$ ${formatAmount(EXAMPLE.investment)}`} />
            </ul>

            <div className="mt-6 border-t border-surface-border pt-5">
                <div className="flex justify-between gap-4 text-sm text-muted-ink">
                    <span>Você guardou {Math.round(savedRate * 100)}% das entradas</span>
                    <span className="whitespace-nowrap">meta {Math.round(SAVINGS_GOAL * 100)}%</span>
                </div>
                <div className="mt-3 h-2 rounded-full bg-investment-soft">
                    <div className="h-full rounded-full bg-investment" style={{ width: `${progress * 100}%` }} />
                </div>
            </div>
        </div>
    );
}

function SummaryRow({ tone, label, value }: { tone: TransactionType; label: string; value: string }) {
    return (
        <li className="flex items-center gap-4">
            <TypeIcon type={tone} />
            <span className="flex-1 text-lg">{label}</span>
            <span className={cn('text-lg font-medium tabular-nums', TYPE_TEXT[tone])}>{value}</span>
        </li>
    );
}

/** Mobile-only explanation of the three transaction types. */
function TypeList() {
    const items: { tone: TransactionType; title: string; text: string }[] = [
        { tone: 'income', title: 'Entradas', text: 'Salário, freelas, vendas' },
        { tone: 'expense', title: 'Saídas', text: 'Contas e compras do dia a dia' },
        { tone: 'investment', title: 'Investimentos', text: 'O que você guarda para o futuro' },
    ];

    return (
        <ul className="mt-8 divide-y divide-surface-border rounded-panel border border-surface-border bg-surface px-5">
            {items.map(item => (
                <li key={item.tone} className="flex items-center gap-4 py-4">
                    <TypeIcon type={item.tone} size="lg" />
                    <div className="min-w-0">
                        <p className="text-lg font-semibold">{item.title}</p>
                        <p className="text-muted-ink">{item.text}</p>
                    </div>
                </li>
            ))}
        </ul>
    );
}

function GoogleIcon() {
    return (
        <span className="grid size-8 place-items-center rounded-full bg-white" aria-hidden="true">
            <svg viewBox="0 0 48 48" className="size-5">
                <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
                <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
                <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
                <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
            </svg>
        </span>
    );
}
