'use client';

import { useState } from 'react';
import { CircleCheck } from 'lucide-react';
import { Dialog, Field, INPUT_CLASS, buttonClass } from '@/components/Dialog';
import { formatBRL } from '@/lib/currency';
import { isOverdue } from '@/lib/bills';
import { formatDate, todayKey } from '@/lib/period';
import type { Transaction } from '@/lib/types';

interface PayDialogProps {
    bill: Transaction;
    onConfirm: (paidAt: string) => void;
    onClose: () => void;
}

/** "Pagar": registers the payment of a bill. The date starts as today and can be changed. */
export function PayDialog({ bill, onConfirm, onClose }: PayDialogProps) {
    const [paidAt, setPaidAt] = useState(bill.paid_at ?? todayKey());
    const [error, setError] = useState('');

    const handleSubmit = (event: React.FormEvent) => {
        event.preventDefault();
        if (!paidAt) return setError('Informe o dia do pagamento.');
        onConfirm(paidAt);
    };

    return (
        <Dialog
            title="Registrar pagamento"
            onClose={onClose}
            footer={
                <>
                    <button type="button" onClick={onClose} className={buttonClass('secondary')}>
                        Cancelar
                    </button>
                    <button type="submit" form="pay-form" className={buttonClass('primary')}>
                        <CircleCheck size={18} aria-hidden="true" /> Confirmar pagamento
                    </button>
                </>
            }
        >
            <form id="pay-form" onSubmit={handleSubmit} noValidate className="space-y-4">
                <div className="rounded-card border border-surface-border bg-canvas/50 p-4">
                    <p className="truncate font-medium">{bill.description}</p>
                    <p className="mt-1 text-2xl font-bold text-expense tabular-nums">{formatBRL(bill.amount)}</p>
                    <p className={isOverdue(bill) ? 'mt-1 text-sm font-medium text-danger' : 'mt-1 text-sm text-muted-ink'}>
                        {isOverdue(bill) ? 'Venceu' : 'Vence'} em {formatDate(bill.date)} · {bill.category}
                    </p>
                </div>

                <Field label="Pago em" htmlFor="paid-at" hint="Já vem com a data de hoje. Troque se pagou em outro dia.">
                    <input
                        id="paid-at"
                        type="date"
                        value={paidAt}
                        onChange={event => {
                            setPaidAt(event.target.value);
                            setError('');
                        }}
                        aria-invalid={Boolean(error)}
                        aria-describedby={error ? 'paid-at-error' : undefined}
                        className={INPUT_CLASS}
                    />
                </Field>
                {error && (
                    <p id="paid-at-error" className="-mt-2 text-sm text-danger">
                        {error}
                    </p>
                )}
            </form>
        </Dialog>
    );
}
