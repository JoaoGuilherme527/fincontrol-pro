'use client';

import type { ReactNode } from 'react';
import { Dialog, buttonClass } from '@/components/Dialog';

interface ConfirmDialogProps {
    title: string;
    description: ReactNode;
    confirmLabel: string;
    onConfirm: () => void;
    onCancel: () => void;
}

/** Destructive confirmation: "Voltar" is the safe default, the red button does the deed. */
export function ConfirmDialog({ title, description, confirmLabel, onConfirm, onCancel }: ConfirmDialogProps) {
    return (
        <Dialog
            role="alertdialog"
            title={title}
            description={description}
            onClose={onCancel}
            footer={
                <>
                    <button type="button" data-autofocus onClick={onCancel} className={buttonClass('secondary')}>
                        Voltar
                    </button>
                    <button type="button" onClick={onConfirm} className={buttonClass('danger')}>
                        {confirmLabel}
                    </button>
                </>
            }
        />
    );
}
