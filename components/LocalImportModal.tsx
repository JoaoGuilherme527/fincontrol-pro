'use client';

import { useState } from 'react';
import { CloudUpload } from 'lucide-react';
import { Dialog, buttonClass } from '@/components/Dialog';

interface LocalImportModalProps {
    transactionCount: number;
    categoryCount: number;
    onImport: () => Promise<void>;
    onDismiss: () => void;
    onDiscard: () => void;
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Offered once after login when this browser still holds data from the localStorage-only version. */
export function LocalImportModal({ transactionCount, categoryCount, onImport, onDismiss, onDiscard }: LocalImportModalProps) {
    const [busy, setBusy] = useState(false);
    const [confirmingDiscard, setConfirmingDiscard] = useState(false);

    const handleImport = async () => {
        setBusy(true);
        try {
            await onImport();
        } finally {
            setBusy(false);
        }
    };

    const found = [
        transactionCount > 0 && plural(transactionCount, 'movimentação', 'movimentações'),
        categoryCount > 0 && plural(categoryCount, 'categoria', 'categorias'),
    ]
        .filter(Boolean)
        .join(' e ');

    if (confirmingDiscard) {
        return (
            <Dialog
                role="alertdialog"
                title="Apagar os dados deste navegador?"
                description="Eles não foram para a sua conta e não dá para recuperar depois."
                onClose={() => setConfirmingDiscard(false)}
                footer={
                    <>
                        <button type="button" data-autofocus onClick={() => setConfirmingDiscard(false)} className={buttonClass('secondary')}>
                            Voltar
                        </button>
                        <button type="button" onClick={onDiscard} className={buttonClass('danger')}>
                            Apagar
                        </button>
                    </>
                }
            />
        );
    }

    return (
        <Dialog
            role="alertdialog"
            title="Encontramos dados neste navegador"
            onClose={onDismiss}
            footer={
                <>
                    <button type="button" onClick={() => setConfirmingDiscard(true)} disabled={busy} className={buttonClass('ghost', 'text-danger sm:mr-auto')}>
                        Descartar
                    </button>
                    <button type="button" onClick={onDismiss} disabled={busy} className={buttonClass('secondary')}>
                        Agora não
                    </button>
                    <button type="button" data-autofocus onClick={handleImport} disabled={busy} aria-busy={busy} className={buttonClass('primary')}>
                        <CloudUpload size={18} aria-hidden="true" />
                        {busy ? 'Importando…' : 'Levar para minha conta'}
                    </button>
                </>
            }
        >
            <p className="leading-relaxed">
                Da versão antiga do app, este navegador ainda guarda <strong className="font-semibold">{found}</strong>. Leve para sua conta
                para ver em qualquer aparelho.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-muted-ink">Nada é duplicado. Depois de importar, a cópia deste navegador é apagada.</p>
        </Dialog>
    );
}
