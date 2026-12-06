'use client';

import { useEffect, useMemo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { AlertCircle } from 'lucide-react';
import { TransactionModal } from '@/components/TransactionModal';
import { DashboardView } from '@/components/views/DashboardView';
import { TransactionsView, type TypeFilter } from '@/components/views/TransactionsView';
import { InvestmentsView } from '@/components/views/InvestmentsView';
import { CategoriesView } from '@/components/views/CategoriesView';
import { SettingsView } from '@/components/views/SettingsView';
import { SalaryView } from '@/components/views/SalaryView';
import { useSalary } from '@/hooks/useSalary';
import type { SalaryConfig, SalaryPayment } from '@/lib/salary';
import { TransactionFormValues } from '@/components/TransactionModal';
import { PeriodPicker } from '@/components/PeriodSelector';
import {
  AccountCard,
  DesktopHeader,
  MobileHeader,
  MobileNav,
  NewTransactionFab,
  Sidebar,
  TAB_TITLES,
  Tab,
  ThemeSwitcher,
} from '@/components/AppShell';
import { useTransactions } from '@/hooks/useTransactions';
import { useCategories, DEFAULT_CATEGORIES } from '@/hooks/useCategories';
import { usePeriodFilter } from '@/hooks/usePeriodFilter';
import { useToast } from '@/contexts/ToastContext';
import { DEFAULT_PERIOD, filterTransactionsByPeriod, getPeriodRangeLabel } from '@/lib/period';
import { Transaction, TransactionType, Categories } from '@/lib/types';
import { LocalImportModal } from '@/components/LocalImportModal';
import { PayDialog } from '@/components/PayDialog';
import { laterInstallments } from '@/lib/installments';
import { useSession } from '@/hooks/useAuth';
import { LoginScreen, SessionLoading } from '@/components/LoginScreen';
import { readLocalData, clearLocalData, mergeTransactions, mergeCategories } from '@/lib/backup';

/** Session flag so "Agora não" stops the import prompt until the browser is reopened. */
const IMPORT_DISMISSED_KEY = 'fincontrol-import-dismissed';

const countCategories = (c: Categories) => c.income.length + c.expense.length + c.investment.length;

export default function Home() {
  const session = useSession();

  if (session === undefined) return <SessionLoading />;

  if (!session) return <LoginScreen />;

  // key: a different account on the same browser gets fresh state
  return <FinanceApp key={session.user.id} user={session.user} />;
}

function FinanceApp({ user }: { user: User }) {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  /** Type preselected in the modal, e.g. "Registrar aporte" opens it as an investment. */
  const [newTransactionType, setNewTransactionType] = useState<TransactionType | undefined>();
  const [period, setPeriod] = usePeriodFilter();
  /** Type chip selected on the Transações tab (Investimentos → "Ver todos" opens it filtered). */
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  /** Bill whose "Pagar" dialog is open. */
  const [payingBill, setPayingBill] = useState<Transaction | null>(null);
  const scrolled = useScrolledPast(120);

  const { transactions, loading: transactionsLoading, loadError, reload: reloadTransactions, billsEnabled, setPaid, addTransaction, addTransactions, updateTransaction, deleteTransaction, deleteTransactions, replaceTransactions } = useTransactions(user.id);
  const { categories, loading: categoriesLoading, addCategory, editCategory, deleteCategory, getCategoryNames, replaceCategories } = useCategories(user.id);
  const { showToast } = useToast();
  const { salary, loading: salaryLoading, synced: salarySynced, save: saveSalary } = useSalary(user.id);

  const [localData, setLocalData] = useState(() =>
    sessionStorage.getItem(IMPORT_DISMISSED_KEY) ? null : readLocalData()
  );

  // What importing the browser's leftover data would add; null when there is nothing new to offer.
  const importPlan = useMemo(() => {
    if (transactionsLoading || categoriesLoading || !localData) return null;
    const nextTransactions = mergeTransactions(transactions, localData.transactions);
    const nextCategories = localData.categories ? mergeCategories(categories, localData.categories) : categories;
    const transactionCount = nextTransactions.length - transactions.length;
    const categoryCount = countCategories(nextCategories) - countCategories(categories);
    return transactionCount || categoryCount
      ? { nextTransactions, nextCategories, transactionCount, categoryCount }
      : null;
  }, [transactionsLoading, categoriesLoading, localData, transactions, categories]);

  const handleLocalImport = async () => {
    if (!importPlan) return;
    try {
      await replaceCategories(importPlan.nextCategories);
      await replaceTransactions(importPlan.nextTransactions);
      clearLocalData();
      setLocalData(null);
      showToast(`${importPlan.transactionCount} transação(ões) importada(s) para sua conta!`, 'success');
    } catch {
      showToast('Falha ao importar. Seus dados locais foram mantidos.', 'error');
    }
  };

  const handleLocalDismiss = () => {
    sessionStorage.setItem(IMPORT_DISMISSED_KEY, '1');
    setLocalData(null);
  };

  const handleLocalDiscard = () => {
    clearLocalData();
    setLocalData(null);
    showToast('Dados locais descartados.', 'info');
  };

  const categoryNames = {
    income: getCategoryNames('income'),
    expense: getCategoryNames('expense'),
    investment: getCategoryNames('investment'),
  };

  const closeTransactionModal = () => {
    setIsModalOpen(false);
    setEditingTransaction(null);
  };

  const handleSubmitTransaction = (values: TransactionFormValues) => {
    if (editingTransaction) {
      updateTransaction(editingTransaction.id, values);
      showToast('Movimentação atualizada.', 'success');
    } else {
      addTransaction(values);
      showToast('Movimentação registrada.', 'success');
    }
    closeTransactionModal();
  };

  const handleConfirmPayment = (paidAt: string) => {
    if (!payingBill) return;
    setPaid(payingBill.id, paidAt);
    showToast(`“${payingBill.description}” paga em ${paidAt.split('-').reverse().join('/')}.`, 'success');
    setPayingBill(null);
  };

  const handleSaveSalary = async (config: SalaryConfig) => {
    await saveSalary(config);
    showToast('Salário salvo.', 'success');
  };

  const handleRegisterSalary = (payment: SalaryPayment, config: SalaryConfig) => {
    addTransaction({ description: config.description, amount: config.amount, type: 'income', category: config.category, date: payment.date });
    showToast(`${config.description} registrado em ${payment.date.split('-').reverse().join('/')}.`, 'success');
  };

  const handleSubmitInstallments = (list: TransactionFormValues[]) => {
    addTransactions(list);
    showToast(`${list.length} parcelas registradas, até ${list.at(-1)!.date.split('-').reverse().slice(1).join('/')}.`, 'success');
    closeTransactionModal();
  };

  const openNewTransaction = (type?: TransactionType) => {
    setEditingTransaction(null);
    setNewTransactionType(type);
    setIsModalOpen(true);
  };

  const handleEditTransaction = (transaction: Transaction) => {
    setEditingTransaction(transaction);
    setIsModalOpen(true);
  };

  const handleDeleteTransaction = (transaction: Transaction, includeLater: boolean) => {
    if (includeLater) {
      const series = laterInstallments(transaction, transactions);
      deleteTransactions(series.map(t => t.id));
      showToast(`${series.length} parcelas excluídas.`, 'info');
    } else {
      deleteTransaction(transaction.id);
      showToast(`“${transaction.description}” excluída.`, 'info');
    }
    closeTransactionModal();
  };

  const handleAddCategory = (type: 'income' | 'expense' | 'investment', name: string) => {
    addCategory(type, name);
    showToast(`Categoria “${name}” criada.`, 'success');
  };

  const handleEditCategory = (type: 'income' | 'expense' | 'investment', id: string, newName: string) => {
    editCategory(type, id, newName);
    showToast('Categoria renomeada.', 'success');
  };

  const handleDeleteCategory = (type: 'income' | 'expense' | 'investment', id: string) => {
    deleteCategory(type, id);
    showToast('Categoria excluída.', 'info');
  };

  // Errors propagate to SettingsView, which reports them.
  const handleImportData = async (importedTransactions: Transaction[], importedCategories: Categories) => {
    await replaceCategories(importedCategories);
    await replaceTransactions(importedTransactions);
  };

  const periodTransactions = useMemo(() => filterTransactionsByPeriod(transactions, period), [transactions, period]);

  // Tabs where registering a transaction makes sense
  const canAddTransaction = activeTab !== 'categories' && activeTab !== 'settings' && activeTab !== 'salary';

  // "N" opens a new transaction, like the hint on the desktop button.
  useEffect(() => {
    if (!canAddTransaction || isModalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'n' || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement;
      if (target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
      event.preventDefault();
      openNewTransaction();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canAddTransaction, isModalOpen]);

  const navigate = (tab: Tab, filter: TypeFilter = 'all') => {
    setActiveTab(tab);
    if (tab === 'transactions') setTypeFilter(filter);
    window.scrollTo({ top: 0 });
  };

  const handleClearData = async () => {
    await replaceTransactions([]);
    await replaceCategories(DEFAULT_CATEGORIES);
    setPeriod(DEFAULT_PERIOD);
  };

  const title = TAB_TITLES[activeTab];
  const isDashboard = activeTab === 'dashboard';

  return (
    <div className="relative min-h-dvh bg-canvas text-canvas-foreground md:flex">
      {/* Static backdrop for the glass: soft brand-blue glow and a neutral one. Own GPU layer so scrolling never repaints it. */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 transform-gpu will-change-transform bg-[radial-gradient(50rem_35rem_at_0%_0%,color-mix(in_oklab,var(--brand)_14%,transparent),transparent_70%),radial-gradient(45rem_35rem_at_100%_100%,color-mix(in_oklab,var(--canvas-foreground)_5%,transparent),transparent_70%)]"
      />

      <Sidebar active={activeTab} onNavigate={navigate} user={user} />

      <main className="relative min-w-0 flex-1 px-4 pt-3 pb-40 md:p-4 md:pl-4 lg:pr-6">
        <MobileHeader
          title={title}
          user={user}
          onAccount={() => navigate('settings')}
          accessory={isDashboard && scrolled ? (
            <span className="shrink-0 rounded-full bg-canvas px-3 py-2 text-sm text-muted-ink tabular-nums animate-in fade-in duration-200">
              {getPeriodRangeLabel(period, true)}
            </span>
          ) : null}
        />

        <DesktopHeader title={title} onNewTransaction={canAddTransaction ? () => openNewTransaction() : undefined}>
          {isDashboard && (
            <PeriodPicker period={period} onChange={setPeriod} count={periodTransactions.length} className="max-w-md" />
          )}
        </DesktopHeader>

        {loadError && (
          <div role="alert" className="mb-4 flex flex-wrap items-center gap-3 rounded-card border border-danger-border bg-danger-soft px-4 py-3 text-danger">
            <AlertCircle size={20} className="shrink-0" aria-hidden="true" />
            <p className="flex-1">Não conseguimos carregar seus dados.</p>
            <button type="button" onClick={() => reloadTransactions()} className="rounded-chip px-3 py-1.5 font-semibold underline underline-offset-4 hover:no-underline">
              Tentar de novo
            </button>
          </div>
        )}

        {/* Tab content fades and rises 8px when switching */}
        <div key={activeTab} className="animate-in fade-in slide-in-from-bottom-2 duration-200 motion-reduce:animate-none">
        {isDashboard && (
          <DashboardView
            transactions={transactions}
            periodTransactions={periodTransactions}
            loading={transactionsLoading}
            period={period}
            onPeriodChange={setPeriod}
            onNewTransaction={openNewTransaction}
            onEditTransaction={handleEditTransaction}
            onSeeAllTransactions={() => navigate('transactions')}
            billsEnabled={billsEnabled}
            onPay={setPayingBill}
            onSeeBills={() => navigate('transactions', 'pending')}
            salary={salary}
            onOpenSalary={() => navigate('salary')}
          />
        )}

        {activeTab === 'transactions' && (
          <TransactionsView
            transactions={transactions}
            loading={transactionsLoading}
            typeFilter={typeFilter}
            onTypeFilterChange={setTypeFilter}
            onEdit={handleEditTransaction}
            onNewTransaction={openNewTransaction}
            billsEnabled={billsEnabled}
            onPay={setPayingBill}
          />
        )}

        {activeTab === 'investments' && (
          <InvestmentsView
            transactions={transactions}
            loading={transactionsLoading}
            onNewInvestment={() => openNewTransaction('investment')}
            onEdit={handleEditTransaction}
            onSeeAll={() => navigate('transactions', 'investment')}
          />
        )}

        {activeTab === 'categories' && (
          <CategoriesView
            categories={categories}
            transactions={transactions}
            onAddCategory={handleAddCategory}
            onEditCategory={handleEditCategory}
            onDeleteCategory={handleDeleteCategory}
          />
        )}

        {activeTab === 'salary' && (
          <SalaryView
            salary={salary}
            loading={salaryLoading}
            synced={salarySynced}
            incomeCategories={categoryNames.income}
            transactions={transactions}
            onSave={handleSaveSalary}
            onRegister={handleRegisterSalary}
            onBack={() => navigate('settings')}
          />
        )}

        {activeTab === 'settings' && (
          <>
            {/* On mobile the sidebar is hidden, so account and theme live here */}
            <div className="mb-4 max-w-3xl space-y-3 md:hidden">
              <AccountCard user={user} className="bg-surface" />
              <ThemeSwitcher className="bg-surface" />
            </div>
            <SettingsView
              transactions={transactions}
              categories={categories}
              onImport={handleImportData}
              onClearData={handleClearData}
              notify={showToast}
              salary={salary}
              onOpenSalary={() => navigate('salary')}
            />
          </>
        )}
        </div>
      </main>

      {canAddTransaction && <NewTransactionFab onClick={() => openNewTransaction()} />}
      <MobileNav active={activeTab} onNavigate={navigate} />

            {isModalOpen && (
        <TransactionModal
          key={editingTransaction?.id ?? `new-${newTransactionType ?? ''}`}
          transaction={editingTransaction}
          defaultType={newTransactionType}
          onClose={closeTransactionModal}
          onSubmit={handleSubmitTransaction}
          onSubmitInstallments={handleSubmitInstallments}
          onDelete={handleDeleteTransaction}
          billsEnabled={billsEnabled}
          laterCount={editingTransaction ? laterInstallments(editingTransaction, transactions).length : 1}
          categoryNames={categoryNames}
        />
      )}

      {payingBill && <PayDialog bill={payingBill} onConfirm={handleConfirmPayment} onClose={() => setPayingBill(null)} />}

      {importPlan && (
        <LocalImportModal
          transactionCount={importPlan.transactionCount}
          categoryCount={importPlan.categoryCount}
          onImport={handleLocalImport}
          onDismiss={handleLocalDismiss}
          onDiscard={handleLocalDiscard}
        />
      )}
    </div>
  );
}

/** True once the window has scrolled past `offset` pixels. */
function useScrolledPast(offset: number): boolean {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    // At most one check per frame, and a re-render only when the answer flips.
    let frame = 0;
    let last: boolean | null = null;
    const check = () => {
      frame = 0;
      const next = window.scrollY > offset;
      if (next !== last) {
        last = next;
        setScrolled(next);
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [offset]);
  return scrolled;
}
