'use client';

import { useRef, useState, type ReactNode } from 'react';
import { Download, TriangleAlert, Upload } from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { buttonClass } from '@/components/Dialog';
import { Panel } from '@/components/Panel';
import { Transaction, Categories } from '@/lib/types';
import { buildBackup, downloadBackup, parseBackup, mergeTransactions, mergeCategories, backupFileName } from '@/lib/backup';
import { cn } from '@/lib/utils';
import { SalaryCard } from '@/components/SalaryCard';
import type { SalaryConfig } from '@/lib/salary';

type ImportMode = 'merge' | 'replace';

interface SettingsViewProps {
    transactions: Transaction[];
    categories: Categories;
    onImport: (transactions: Transaction[], categories: Categories) => Promise<void>;
    onClearData: () => Promise<void>;
    notify: (message: string, type: 'success' | 'error' | 'info') => void;
    salary: SalaryConfig | null;
    onOpenSalary: () => void;
}

const IMPORT_MODES: { value: ImportMode; title: string; text: string }[] = [
    { value: 'merge', title: 'Juntar', text: 'Mantém o que já existe e adiciona o que vier no arquivo.' },
    { value: 'replace', title: 'Substituir', text: 'Apaga os dados atuais e fica só com os do arquivo.' },
];

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export function SettingsView({ transactions, categories, onImport, onClearData, notify, salary, onOpenSalary }: SettingsViewProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [importMode, setImportMode] = useState<ImportMode>('merge');
    const [confirmingClear, setConfirmingClear] = useState(false);

    const categoryCount = categories.income.length + categories.expense.length + categories.investment.length;

    const handleExport = () => {
        if (transactions.length === 0) {
            notify('Ainda não há movimentações para exportar.', 'info');
            return;
        }
        try {
            downloadBackup(buildBackup(transactions, categories));
            notify('Backup baixado.', 'success');
        } catch {
            notify('Não foi possível gerar o arquivo de backup.', 'error');
        }
    };

    const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        // Reset early so selecting the same file twice still fires onChange
        event.target.value = '';
        if (!file) return;

        try {
            const parsed = parseBackup(await file.text());
            const replace = importMode === 'replace';
            const nextTransactions = replace ? parsed.transactions : mergeTransactions(transactions, parsed.transactions);
            const nextCategories = parsed.categories
                ? replace
                    ? parsed.categories
                    : mergeCategories(categories, parsed.categories)
                : categories;

            await onImport(nextTransactions, nextCategories);

            const added = nextTransactions.length - (replace ? 0 : transactions.length);
            notify(
                replace
                    ? `Dados substituídos: ${plural(parsed.transactions.length, 'movimentação importada', 'movimentações importadas')}.`
                    : added > 0
                      ? `${plural(added, 'movimentação nova importada', 'movimentações novas importadas')}.`
                      : 'Nada novo no arquivo: tudo já estava na sua conta.',
                'success'
            );
        } catch (error) {
            notify(error instanceof Error ? error.message : 'Falha ao importar o arquivo.', 'error');
        }
    };

    const handleClear = async () => {
        setConfirmingClear(false);
        try {
            await onClearData();
            notify('Todos os dados foram apagados.', 'info');
        } catch {
            notify('Não foi possível apagar os dados.', 'error');
        }
    };

    return (
        <div className="max-w-3xl space-y-4">
            <SalaryCard salary={salary} onOpen={onOpenSalary} />

            <Panel className="p-5 md:p-6">
                <h2 className="text-xl font-semibold">Seus dados</h2>
                <p className="mt-1 text-muted-ink">Ficam na nuvem, ligados à sua conta Google. Você acessa de qualquer aparelho.</p>
                <dl className="mt-5 grid grid-cols-2 gap-3">
                    <Stat label="Movimentações" value={transactions.length} />
                    <Stat label="Categorias" value={categoryCount} />
                </dl>
            </Panel>

            <Panel className="divide-y divide-surface-border">
                <Section icon={<Download size={20} aria-hidden="true" />} title="Exportar" text="Baixe um arquivo com todas as movimentações e categorias, para guardar uma cópia.">
                    <button type="button" onClick={handleExport} className={buttonClass('secondary', 'w-full sm:w-auto')}>
                        <Download size={18} aria-hidden="true" /> Baixar backup
                    </button>
                    <p className="mt-2 truncate font-mono text-xs text-muted-ink">{backupFileName()}</p>
                </Section>

                <Section icon={<Upload size={20} aria-hidden="true" />} title="Importar" text="Use um arquivo de backup baixado aqui.">
                    <fieldset>
                        <legend className="sr-only">Como importar</legend>
                        <div className="grid gap-2 sm:grid-cols-2">
                            {IMPORT_MODES.map(mode => (
                                <label
                                    key={mode.value}
                                    className={cn(
                                        'flex cursor-pointer gap-3 rounded-card border p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-brand',
                                        importMode === mode.value ? 'border-brand bg-brand/[0.06]' : 'border-surface-border hover:bg-canvas'
                                    )}
                                >
                                    <input
                                        type="radio"
                                        name="import-mode"
                                        value={mode.value}
                                        checked={importMode === mode.value}
                                        onChange={() => setImportMode(mode.value)}
                                        className="mt-1 size-4 shrink-0 accent-brand focus-visible:outline-none"
                                    />
                                    <span>
                                        <span className="block font-medium">{mode.title}</span>
                                        <span className="block text-sm text-muted-ink">{mode.text}</span>
                                    </span>
                                </label>
                            ))}
                        </div>
                    </fieldset>
                    <input ref={fileInputRef} type="file" accept="application/json,.json" onChange={handleFileSelected} className="hidden" />
                    <button type="button" onClick={() => fileInputRef.current?.click()} className={buttonClass('secondary', 'mt-3 w-full sm:w-auto')}>
                        <Upload size={18} aria-hidden="true" /> Escolher arquivo
                    </button>
                </Section>
            </Panel>

            <Panel className="border-danger-border">
                <Section
                    icon={<TriangleAlert size={20} aria-hidden="true" />}
                    tone="danger"
                    title="Apagar tudo"
                    text="Remove todas as movimentações e volta às categorias padrão. Não dá para desfazer, então baixe um backup antes."
                >
                    <button type="button" onClick={() => setConfirmingClear(true)} className={buttonClass('danger-ghost', 'w-full sm:w-auto')}>
                        Apagar todos os dados
                    </button>
                </Section>
            </Panel>

            {confirmingClear && (
                <ConfirmDialog
                    title="Apagar todos os dados?"
                    description={`${plural(transactions.length, 'movimentação', 'movimentações')} e suas categorias personalizadas serão apagadas da sua conta, em todos os aparelhos.`}
                    confirmLabel="Apagar tudo"
                    onConfirm={handleClear}
                    onCancel={() => setConfirmingClear(false)}
                />
            )}
        </div>
    );
}

function Stat({ label, value }: { label: string; value: number }) {
    return (
        <div className="rounded-card border border-surface-border bg-canvas/50 p-4">
            <dt className="text-sm text-muted-ink">{label}</dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums">{value}</dd>
        </div>
    );
}

function Section({ icon, title, text, tone, children }: { icon: ReactNode; title: string; text: string; tone?: 'danger'; children: ReactNode }) {
    return (
        <section className="p-5 md:p-6">
            <h3 className={cn('flex items-center gap-2 text-lg font-semibold', tone === 'danger' && 'text-danger')}>
                {icon}
                {title}
            </h3>
            <p className="mt-1 mb-4 text-muted-ink">{text}</p>
            {children}
        </section>
    );
}
