const brlFormatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const amountFormatter = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const compactFormatter = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });
const percentFormatter = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 });

/** "R$ 1.234,56" */
export function formatBRL(value: number): string {
    return brlFormatter.format(value);
}

/** "1.234,56", for layouts that style the "R$" separately. */
export function formatAmount(value: number): string {
    return amountFormatter.format(value);
}

/** "+ R$ 1.234,56" / "− R$ 1.234,56": explicit sign so meaning never depends on color alone. */
export function formatSignedBRL(value: number, sign: '+' | '−'): string {
    return `${sign}\u00A0${formatBRL(Math.abs(value))}`;
}

/** "5 mil", "1,5 mi": chart axis labels. */
export function formatCompact(value: number): string {
    return compactFormatter.format(value);
}

/** 0.395 → "39,5%" */
export function formatPercent(ratio: number): string {
    return percentFormatter.format(ratio);
}
