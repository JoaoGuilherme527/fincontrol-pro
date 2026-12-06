'use client';

import { useState } from 'react';
import { Dialog, Field, INPUT_CLASS, buttonClass } from '@/components/Dialog';
import { TYPE_LABEL_PLURAL } from '@/components/TypeIcon';
import type { TransactionType } from '@/lib/types';

interface CategoryModalProps {
    mode: 'add' | 'edit';
    type: TransactionType;
    initialName?: string;
    /** Names already used in this type, to avoid duplicates. */
    existingNames: string[];
    onClose: () => void;
    onSubmit: (name: string) => void;
}

export function CategoryModal({ mode, type, initialName = '', existingNames, onClose, onSubmit }: CategoryModalProps) {
    const [name, setName] = useState(initialName);
    const [error, setError] = useState('');

    const handleSubmit = (event: React.FormEvent) => {
        event.preventDefault();
        const trimmed = name.trim();
        if (!trimmed) return setError('Dê um nome para a categoria.');
        const duplicate = existingNames.some(
            existing => existing.toLocaleLowerCase('pt-BR') === trimmed.toLocaleLowerCase('pt-BR') && existing !== initialName
        );
        if (duplicate) return setError(`Já existe "${trimmed}" em ${TYPE_LABEL_PLURAL[type].toLowerCase()}.`);
        onSubmit(trimmed);
    };

    return (
        <Dialog
            title={mode === 'add' ? 'Nova categoria' : 'Renomear categoria'}
            description={`Em ${TYPE_LABEL_PLURAL[type].toLowerCase()}`}
            onClose={onClose}
            footer={
                <>
                    <button type="button" onClick={onClose} className={buttonClass('secondary')}>
                        Cancelar
                    </button>
                    <button type="submit" form="category-form" className={buttonClass('primary')}>
                        {mode === 'add' ? 'Criar categoria' : 'Salvar'}
                    </button>
                </>
            }
        >
            <form id="category-form" onSubmit={handleSubmit} noValidate>
                <Field label="Nome" htmlFor="category-name">
                    <input
                        id="category-name"
                        value={name}
                        onChange={event => {
                            setName(event.target.value);
                            setError('');
                        }}
                        placeholder="Ex.: Mercado, Academia, Freela"
                        autoComplete="off"
                        maxLength={40}
                        aria-invalid={Boolean(error)}
                        aria-describedby={error ? 'category-name-error' : undefined}
                        className={INPUT_CLASS}
                    />
                    {error && (
                        <p id="category-name-error" className="mt-1.5 text-sm text-danger">
                            {error}
                        </p>
                    )}
                </Field>
            </form>
        </Dialog>
    );
}
