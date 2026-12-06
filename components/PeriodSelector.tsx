'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CalendarClock, CalendarDays, CalendarRange, ChevronDown, History, Layers } from 'lucide-react';
import { PeriodFilter, PeriodType, MONTH_NAMES, getPeriodRangeLabel, todayKey } from '@/lib/period';
import { cn } from '@/lib/utils';
import { useScrollLock } from '@/hooks/useScrollLock';

const OPTIONS: { type: PeriodType; days?: number; label: string; icon: ReactNode }[] = [
    { type: 'current-month', label: 'Mês atual', icon: <CalendarDays size={16} /> },
    { type: 'last-days', days: 7, label: 'Últimos 7 dias', icon: <History size={16} /> },
    { type: 'last-days', days: 30, label: 'Últimos 30 dias', icon: <History size={16} /> },
    { type: 'month', label: 'Escolher mês', icon: <CalendarClock size={16} /> },
    { type: 'range', label: 'Período', icon: <CalendarRange size={16} /> },
    { type: 'all', label: 'Total', icon: <Layers size={16} /> },
];

const isSelected = (filter: PeriodFilter, option: (typeof OPTIONS)[number]) =>
    filter.type === option.type && (option.type !== 'last-days' || filter.days === option.days);

const FIELD = 'h-11 w-full min-w-0 rounded-chip border border-surface-border bg-canvas px-3 text-base text-canvas-foreground';

/** Below the md breakpoint the picker opens as a bottom sheet. */
const isPhone = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;
const LABEL = 'mb-1 block text-xs text-muted-ink';

interface PeriodPickerProps {
    period: PeriodFilter;
    onChange: (filter: PeriodFilter) => void;
    /** Transactions matching the period, shown next to the label. */
    count: number;
    className?: string;
}

/** Button showing the active period that opens the period options in a popover. */
export function PeriodPicker({ period, onChange, count, className }: PeriodPickerProps) {
    const [open, setOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const onPointerDown = (event: PointerEvent) => {
            if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setOpen(false);
        };
        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    // Phones get a bottom sheet over the page, so the page behind must not scroll.
    useScrollLock(open && isPhone());

    return (
        <div ref={rootRef} className={cn('relative', className)}>
            <button
                type="button"
                onClick={() => setOpen(value => !value)}
                aria-expanded={open}
                aria-haspopup="dialog"
                className="flex h-12 w-full items-center gap-3 rounded-card border border-surface-border bg-canvas/60 px-4 text-left transition-colors hover:bg-canvas"
            >
                <CalendarDays size={18} className="shrink-0 text-muted-ink" aria-hidden="true" />
                <span className="truncate font-medium tabular-nums">{getPeriodRangeLabel(period)}</span>
                <span className="shrink-0 whitespace-nowrap text-sm text-muted-ink">
                    · {count} <span className="sm:hidden">mov.</span>
                    <span className="hidden sm:inline">{count === 1 ? 'movimentação' : 'movimentações'}</span>
                </span>
                <ChevronDown
                    size={18}
                    aria-hidden="true"
                    className={cn('ml-auto shrink-0 text-muted-ink transition-transform', open && 'rotate-180')}
                />
            </button>

            {open && (
                <>
                    {/* Mobile: bottom sheet over a dimmed page */}
                    <div
                        aria-hidden="true"
                        onClick={() => setOpen(false)}
                        className="fixed inset-0 z-50 bg-black/40 animate-in fade-in duration-200 motion-reduce:animate-none md:hidden"
                    />
                    <div
                        role="dialog"
                        aria-label="Escolher período"
                        className="fixed border border-surface-border bg-surface-solid shadow-2xl shadow-black/20 inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto overscroll-contain rounded-t-[24px] p-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] md:max-h-none md:overflow-visible animate-in slide-in-from-bottom duration-300 motion-reduce:animate-none md:absolute md:inset-x-auto md:bottom-auto md:left-0 md:top-full md:mt-2 md:w-[26rem] md:rounded-panel md:p-4 md:slide-in-from-bottom-0 md:fade-in md:zoom-in-95 md:duration-150"
                    >
                        <span aria-hidden="true" className="mx-auto mb-4 block h-1.5 w-10 rounded-full bg-canvas-foreground/20 md:hidden" />
                        <PeriodSelector filter={period} onChange={onChange} onDone={() => setOpen(false)} />
                    </div>
                </>
            )}
        </div>
    );
}

/** The period options: preset buttons plus month/range fields when relevant. */
interface PeriodSelectorProps {
    filter: PeriodFilter;
    onChange: (filter: PeriodFilter) => void;
    /** Called after picking a preset that needs no further input. */
    onDone?: () => void;
}

export function PeriodSelector({ filter, onChange, onDone }: PeriodSelectorProps) {
    const now = new Date();
    const selectedMonth = filter.month ?? now.getMonth();
    const selectedYear = filter.year ?? now.getFullYear();
    const years = Array.from({ length: 7 }, (_, i) => now.getFullYear() - 5 + i);

    const handleSelect = (option: (typeof OPTIONS)[number]) => {
        const { type } = option;
        if (isSelected(filter, option)) {
            if (type !== 'month' && type !== 'range') onDone?.();
            return;
        }

        if (type === 'last-days') {
            onChange({ type, days: option.days });
            onDone?.();
        } else if (type === 'month') {
            onChange({ type, month: selectedMonth, year: selectedYear });
        } else if (type === 'range') {
            onChange({
                type,
                start: filter.start || `${now.getFullYear()}-01-01`,
                end: filter.end || todayKey(),
            });
        } else {
            onChange({ type });
            onDone?.();
        }
    };

    return (
        <div className="space-y-3">
            <p className="text-sm font-medium text-muted-ink">Período dos cálculos</p>
            <div className="grid grid-cols-2 gap-2">
                {OPTIONS.map(option => (
                    <button
                        key={`${option.type}-${option.days ?? ''}`}
                        type="button"
                        onClick={() => handleSelect(option)}
                        aria-pressed={isSelected(filter, option)}
                        className={cn(
                            'flex h-11 items-center justify-center gap-2 rounded-chip border px-3 text-sm font-medium transition-colors',
                            isSelected(filter, option)
                                ? 'border-transparent bg-nav-active text-nav-active-foreground'
                                : 'border-surface-border text-muted-ink hover:bg-canvas hover:text-canvas-foreground'
                        )}
                    >
                        {option.icon}
                        <span className="truncate">{option.label}</span>
                    </button>
                ))}
            </div>

            {filter.type === 'month' && (
                <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                        <label className={LABEL} htmlFor="period-month">Mês</label>
                        <select
                            id="period-month"
                            value={selectedMonth}
                            onChange={e => onChange({ type: 'month', month: Number(e.target.value), year: selectedYear })}
                            className={FIELD}
                        >
                            {MONTH_NAMES.map((month, index) => (
                                <option key={month} value={index}>{month}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className={LABEL} htmlFor="period-year">Ano</label>
                        <select
                            id="period-year"
                            value={selectedYear}
                            onChange={e => onChange({ type: 'month', month: selectedMonth, year: Number(e.target.value) })}
                            className={FIELD}
                        >
                            {years.map(year => (
                                <option key={year} value={year}>{year}</option>
                            ))}
                        </select>
                    </div>
                </div>
            )}

            {filter.type === 'range' && (
                <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                        <label className={LABEL} htmlFor="period-start">De</label>
                        <input
                            id="period-start"
                            type="date"
                            value={filter.start || ''}
                            max={filter.end || undefined}
                            onChange={e => onChange({ ...filter, type: 'range', start: e.target.value })}
                            className={FIELD}
                        />
                    </div>
                    <div>
                        <label className={LABEL} htmlFor="period-end">Até</label>
                        <input
                            id="period-end"
                            type="date"
                            value={filter.end || ''}
                            min={filter.start || undefined}
                            onChange={e => onChange({ ...filter, type: 'range', end: e.target.value })}
                            className={FIELD}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}
