import { SAVINGS_GOAL } from '@/lib/dashboard';

/** Progress of invested share of income, with a marker at the goal. */
export function GoalBar({ share }: { share: number }) {
    return (
        <div
            className="relative h-2 rounded-full bg-canvas-foreground/[0.08]"
            role="progressbar"
            aria-label="Parte das entradas investida"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(share * 100)}
        >
            <div className="h-full rounded-full bg-investment transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${Math.min(share, 1) * 100}%` }} />
            <span aria-hidden="true" className="absolute -top-1 h-4 w-0.5 rounded-full bg-muted-ink" style={{ left: `${SAVINGS_GOAL * 100}%` }} />
        </div>
    );
}
