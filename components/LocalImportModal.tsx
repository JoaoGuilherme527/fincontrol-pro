'use client';

import { useState } from 'react';
import { CloudUpload } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface LocalImportModalProps {
    transactionCount: number;
    categoryCount: number;
    onImport: () => Promise<void>;
    onDismiss: () => void;
    onDiscard: () => void;
}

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

    return (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="local-import-title">
            <Card className="w-full max-w-md">
                <CardHeader>
                    <CardTitle id="local-import-title" className="text-lg md:text-xl flex items-center gap-2">
                        <CloudUpload size={20} /> Dados encontrados neste navegador
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                        Encontramos{' '}
                        {transactionCount > 0 && <span className="font-semibold">{transactionCount} transação(ões)</span>}
                        {transactionCount > 0 && categoryCount > 0 && ' e '}
                        {categoryCount > 0 && <span className="font-semibold">{categoryCount} categoria(s)</span>}
                        {' '}salvas apenas neste navegador. Deseja importá-las para sua conta e acessá-las de qualquer dispositivo?
                    </p>
                    <p className="text-xs text-slate-500">
                        Os dados são mesclados com os da sua conta, sem duplicar. Após importar, eles são removidos deste navegador.
                    </p>

                    {confirmingDiscard ? (
                        <div className="space-y-2 pt-2">
                            <p className="text-xs text-red-600 dark:text-red-400">
                                Os dados locais serão apagados definitivamente. Continuar?
                            </p>
                            <div className="grid grid-cols-2 gap-2">
                                <Button variant="outline" onClick={() => setConfirmingDiscard(false)}>Voltar</Button>
                                <Button variant="destructive" onClick={onDiscard}>Sim, apagar</Button>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-2 pt-2">
                            <Button onClick={handleImport} disabled={busy} className="gap-2">
                                <CloudUpload size={16} /> {busy ? 'Importando...' : 'Importar para minha conta'}
                            </Button>
                            <div className="grid grid-cols-2 gap-2">
                                <Button variant="outline" onClick={onDismiss} disabled={busy}>Agora não</Button>
                                <Button
                                    variant="outline"
                                    onClick={() => setConfirmingDiscard(true)}
                                    disabled={busy}
                                    className="text-red-600 dark:text-red-400"
                                >
                                    Descartar
                                </Button>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
