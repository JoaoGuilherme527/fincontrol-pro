import { Banknote, ChevronRight } from 'lucide-react';
import { formatBRL } from '@/lib/currency';
import { formatShortDate, todayKey } from '@/lib/period';
import { SalaryConfig, describeRule, nextPayment } from '@/lib/salary';
import { cn } from '@/lib/utils';

const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** Link to the Salário screen: the next payday when configured, an invitation otherwise. */
export function SalaryCard({ salary, onOpen, className }: { salary: SalaryConfig | null; onOpen: () => void; className?: string }) {
    const today = todayKey();
    const next = salary ? nextPayment(salary.rule, today) : null;
    const [y, m, d] = (next?.date ?? today).split('-').map(Number);
    const weekday = WEEKDAYS[new Date(y, m - 1, d).getDay()];
    const label = !next ? null : next.date === today ? 'hoje' : `${weekday}, ${formatShortDate(next.date)}`;

    return (
        <button
            type="button"
            onClick={onOpen}
            className={cn('flex min-h-16 w-full items-center gap-4 rounded-panel border border-surface-border bg-surface p-4 text-left transition-colors hover:bg-surface-solid md:px-6', className)}
        >
            <span className="grid size-10 shrink-0 place-items-center rounded-chip bg-income-soft text-income">
                <Banknote size={20} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
                {salary && next ? (
                    <>
                        <span className="block font-medium">
                            Próximo salário <span className="text-income">{label}</span>
                        </span>
                        <span className="block truncate text-sm text-muted-ink">
                            {formatBRL(salary.amount)} · {describeRule(salary.rule)}
                            {next.movedFrom && ' · antecipado'}
                        </span>
                    </>
                ) : (
                    <>
                        <span className="block font-medium">Salário</span>
                        <span className="block text-sm text-muted-ink">Diga quanto e quando você recebe</span>
                    </>
                )}
            </span>
            <ChevronRight size={20} aria-hidden="true" className="shrink-0 text-muted-ink" />
        </button>
    );
}
