'use client';

import type { ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { ArrowLeftRight, LayoutGrid, LogOut, Plus, Settings2, Sprout, Tag } from 'lucide-react';
import { BrandLogo, BrandMark } from '@/components/BrandMark';
import { signOut } from '@/hooks/useAuth';
import { ThemePreference, useTheme } from '@/hooks/useTheme';
import { cn } from '@/lib/utils';

export type Tab = 'dashboard' | 'transactions' | 'investments' | 'categories' | 'settings' | 'salary';

/** Screens outside the nav highlight the item they belong to (Salário lives under Ajustes). */
const navIndex = (tab: Tab) => Math.max(0, NAV_ITEMS.findIndex(item => item.tab === (tab === 'salary' ? 'settings' : tab)));

export const NAV_ITEMS: { tab: Tab; label: string; short: string; icon: typeof LayoutGrid }[] = [
    { tab: 'dashboard', label: 'Visão geral', short: 'Início', icon: LayoutGrid },
    { tab: 'transactions', label: 'Transações', short: 'Transações', icon: ArrowLeftRight },
    { tab: 'investments', label: 'Investimentos', short: 'Investir', icon: Sprout },
    { tab: 'categories', label: 'Categorias', short: 'Categorias', icon: Tag },
    { tab: 'settings', label: 'Configurações', short: 'Ajustes', icon: Settings2 },
];

export const TAB_TITLES: Record<Tab, string> = {
    dashboard: 'Visão geral',
    transactions: 'Transações',
    investments: 'Investimentos',
    categories: 'Categorias',
    settings: 'Configurações',
    salary: 'Salário',
};

interface NavProps {
    active: Tab;
    onNavigate: (tab: Tab) => void;
}

/** Height of a sidebar item plus the gap between items, used to slide the highlight. */
const SIDEBAR_ITEM_STEP = 52;
const SPRING = 'ease-[var(--ease-spring)] motion-reduce:transition-none';

/** Desktop navigation: floating glass card with logo, tabs, theme switch and account. */
export function Sidebar({ active, onNavigate, user }: NavProps & { user: User }) {
    const index = navIndex(active);

    return (
        <aside className="glass sticky top-3 m-3 mr-0 hidden h-[calc(100dvh-1.5rem)] w-64 shrink-0 flex-col rounded-panel p-4 md:flex lg:w-72">
            <BrandLogo className="px-2 pt-2 pb-8" />

            <nav aria-label="Navegação principal" className="relative flex flex-1 flex-col gap-1">
                <span
                    aria-hidden="true"
                    className={cn('absolute inset-x-0 top-0 h-12 rounded-card border border-brand/30 bg-brand/12 transition-transform duration-[450ms]', SPRING)}
                    style={{ transform: `translateY(${index * SIDEBAR_ITEM_STEP}px)` }}
                />
                {NAV_ITEMS.map(({ tab, label, icon: Icon }) => {
                    const isActive = index === NAV_ITEMS.findIndex(item => item.tab === tab);
                    return (
                        <button
                            key={tab}
                            type="button"
                            onClick={() => onNavigate(tab)}
                            aria-current={isActive ? 'page' : undefined}
                            className={cn(
                                'relative flex h-12 w-full items-center gap-3 rounded-card px-3 text-[15px] transition-colors',
                                isActive ? 'font-medium text-canvas-foreground' : 'text-muted-ink hover:bg-canvas-foreground/[0.04] hover:text-canvas-foreground'
                            )}
                        >
                            <Icon size={20} aria-hidden="true" className={cn('shrink-0 transition-colors', isActive && 'text-brand-text')} />
                            {label}
                        </button>
                    );
                })}
            </nav>

            <ThemeSwitcher className="mb-3" />
            <AccountCard user={user} />
        </aside>
    );
}

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
    { value: 'light', label: 'Claro' },
    { value: 'dark', label: 'Escuro' },
    { value: 'system', label: 'Sistema' },
];

export function ThemeSwitcher({ className }: { className?: string }) {
    const [theme, setTheme] = useTheme();

    return (
        <div role="radiogroup" aria-label="Tema" className={cn('grid grid-cols-3 gap-1 rounded-card border border-surface-border bg-canvas/60 p-1', className)}>
            {THEME_OPTIONS.map(option => (
                <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={theme === option.value}
                    onClick={() => setTheme(option.value)}
                    className={cn(
                        'h-9 rounded-chip text-sm transition-colors',
                        theme === option.value
                            ? 'bg-surface font-medium text-canvas-foreground shadow-sm'
                            : 'text-muted-ink hover:text-canvas-foreground'
                    )}
                >
                    {option.label}
                </button>
            ))}
        </div>
    );
}

function displayName(user: User): string {
    return (user.user_metadata?.full_name as string | undefined) ?? user.email ?? 'Você';
}

function initials(name: string): string {
    const words = name.trim().split(/\s+/).filter(word => /^\p{L}/u.test(word));
    return ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')).toUpperCase() || '?';
}

export function Avatar({ user, className }: { user: User; className?: string }) {
    const avatar = user.user_metadata?.avatar_url as string | undefined;
    if (avatar) {
        return (
            // eslint-disable-next-line @next/next/no-img-element -- external Google avatar, no optimization needed
            <img src={avatar} alt="" referrerPolicy="no-referrer" className={cn('shrink-0 rounded-full object-cover', className)} />
        );
    }
    return (
        <span aria-hidden="true" className={cn('grid shrink-0 place-items-center rounded-full bg-canvas text-sm font-semibold', className)}>
            {initials(displayName(user))}
        </span>
    );
}

export function AccountCard({ user, className }: { user: User; className?: string }) {
    return (
        <div className={cn('flex items-center gap-3 rounded-card border border-surface-border bg-canvas/60 p-3', className)}>
            <Avatar user={user} className="size-10" />
            <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{displayName(user)}</p>
                <p className="truncate text-xs text-muted-ink">{user.email}</p>
            </div>
            <button
                type="button"
                onClick={() => signOut()}
                aria-label="Sair"
                title="Sair"
                className="grid size-10 shrink-0 place-items-center rounded-chip text-muted-ink transition-colors hover:bg-surface hover:text-canvas-foreground"
            >
                <LogOut size={18} />
            </button>
        </div>
    );
}

interface DesktopHeaderProps {
    title: string;
    /** Period picker or other context, next to the title. */
    children?: ReactNode;
    onNewTransaction?: () => void;
}

export function DesktopHeader({ title, children, onNewTransaction }: DesktopHeaderProps) {
    return (
        <header className="glass sticky top-3 z-30 mb-4 hidden items-center gap-4 rounded-panel p-3 pl-6 md:flex">
            <h1 className="shrink-0 text-[22px] font-bold tracking-tight">{title}</h1>
            <div className="min-w-0 flex-1">{children}</div>
            {onNewTransaction && (
                <button
                    type="button"
                    onClick={onNewTransaction}
                    aria-keyshortcuts="N"
                    className="flex h-12 shrink-0 items-center gap-3 rounded-card bg-brand px-5 font-semibold text-brand-foreground shadow-lg shadow-brand/25 transition-colors hover:bg-brand-hover"
                >
                    <Plus size={20} aria-hidden="true" />
                    <span className="whitespace-nowrap">Nova movimentação</span>
                    <kbd className="hidden rounded-md bg-white/20 px-1.5 py-0.5 font-sans text-xs lg:inline">N</kbd>
                </button>
            )}
        </header>
    );
}

interface MobileHeaderProps {
    title: string;
    user: User;
    onAccount: () => void;
    /** Compact info shown once the page scrolls (e.g. the period). */
    accessory?: ReactNode;
}

export function MobileHeader({ title, user, onAccount, accessory }: MobileHeaderProps) {
    return (
        <header className="glass sticky top-3 z-30 mb-3 flex items-center gap-3 rounded-panel py-2 pr-2 pl-2.5 md:hidden">
            <BrandMark size="sm" />
            <h1 className="min-w-0 flex-1 truncate text-xl font-bold tracking-tight">{title}</h1>
            {accessory}
            <button
                type="button"
                onClick={onAccount}
                aria-label="Sua conta"
                className="rounded-full"
            >
                <Avatar user={user} className="size-11" />
            </button>
        </header>
    );
}

/** Width of the active tab relative to the others (1fr each). */
const ACTIVE_FR = 2.1;

/**
 * Mobile navigation: floating glass capsule at the bottom. The highlight slides to the tapped
 * tab (450 ms with a slight overshoot) and only the active tab shows its label.
 */
export function MobileNav({ active, onNavigate }: NavProps) {
    const index = navIndex(active);
    const totalFr = NAV_ITEMS.length - 1 + ACTIVE_FR;
    const columns = NAV_ITEMS.map((_, i) => (i === index ? `${ACTIVE_FR}fr` : '1fr')).join(' ');

    return (
        <nav
            aria-label="Navegação principal"
            className="glass fixed inset-x-4 bottom-[max(env(safe-area-inset-bottom),1.25rem)] z-40 mx-auto h-16 max-w-[358px] rounded-full p-[5px] md:hidden"
        >
            <div
                className={cn('relative grid h-full gap-1 transition-[grid-template-columns] duration-[450ms]', SPRING)}
                style={{ gridTemplateColumns: columns }}
            >
                <span
                    aria-hidden="true"
                    className={cn('absolute inset-y-0 rounded-full bg-nav-active shadow-lg shadow-nav-active/30 transition-[left,width] duration-[450ms]', SPRING)}
                    style={{ left: `${(index / totalFr) * 100}%`, width: `${(ACTIVE_FR / totalFr) * 100}%` }}
                />
                {NAV_ITEMS.map(({ tab, label, short, icon: Icon }, i) => {
                    const isActive = i === index;
                    return (
                        <button
                            key={tab}
                            type="button"
                            onClick={() => onNavigate(tab)}
                            aria-current={isActive ? 'page' : undefined}
                            aria-label={label}
                            className={cn(
                                'relative z-10 flex min-w-0 items-center justify-center rounded-full transition-colors duration-300',
                                isActive ? 'gap-1.5 text-nav-active-foreground' : 'gap-0 text-muted-ink'
                            )}
                        >
                            <Icon size={20} aria-hidden="true" className="shrink-0" />
                            <span
                                className={cn(
                                    'overflow-hidden whitespace-nowrap text-sm font-semibold transition-[max-width,opacity] duration-300 motion-reduce:transition-none',
                                    isActive ? 'max-w-24 opacity-100 delay-150' : 'max-w-0 opacity-0'
                                )}
                            >
                                {short}
                            </span>
                        </button>
                    );
                })}
            </div>
        </nav>
    );
}

/** Mobile floating action button for a new transaction, above the nav bar. */
export function NewTransactionFab({ onClick }: { onClick: () => void }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-label="Nova movimentação"
            className="fixed right-4 bottom-[calc(max(env(safe-area-inset-bottom),1.25rem)+4.75rem)] z-40 grid size-14 place-items-center rounded-full bg-brand text-brand-foreground shadow-xl shadow-brand/40 transition active:scale-[0.94] motion-reduce:transition-none md:hidden"
        >
            <Plus size={26} aria-hidden="true" />
        </button>
    );
}
