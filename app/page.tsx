'use client';

import { useMemo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Plus, LayoutDashboard, ArrowRightLeft, TrendingUp, FolderKanban, Settings, LogOut, Loader2 } from 'lucide-react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { NavButton } from '@/components/NavButton';
import { TransactionModal } from '@/components/TransactionModal';
import { DashboardView } from '@/components/views/DashboardView';
import { TransactionsView } from '@/components/views/TransactionsView';
import { InvestmentsView } from '@/components/views/InvestmentsView';
import { CategoriesView } from '@/components/views/CategoriesView';
import { SettingsView } from '@/components/views/SettingsView';
import { TransactionFormValues } from '@/components/TransactionModal';
import { useTransactions } from '@/hooks/useTransactions';
import { useCategories, DEFAULT_CATEGORIES } from '@/hooks/useCategories';
import { usePeriodFilter } from '@/hooks/usePeriodFilter';
import { useToast } from '@/contexts/ToastContext';
import { DEFAULT_PERIOD } from '@/lib/period';
import { Transaction, Categories } from '@/lib/types';
import { LocalImportModal } from '@/components/LocalImportModal';
import { useSession, signInWithGoogle, signOut } from '@/hooks/useAuth';
import { readLocalData, clearLocalData, mergeTransactions, mergeCategories } from '@/lib/backup';

type Tab = 'dashboard' | 'transactions' | 'investments' | 'categories' | 'settings';

/** Session flag so "Agora não" stops the import prompt until the browser is reopened. */
const IMPORT_DISMISSED_KEY = 'fincontrol-import-dismissed';

const countCategories = (c: Categories) => c.income.length + c.expense.length + c.investment.length;

export default function Home() {
  const session = useSession();

  if (session === undefined) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <Loader2 className="animate-spin text-slate-400" size={32} aria-label="Carregando" />
      </div>
    );
  }

  if (!session) return <LoginScreen />;

  // key: a different account on the same browser gets fresh state
  return <FinanceApp key={session.user.id} user={session.user} />;
}

function LoginScreen() {
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);

  const handleLogin = async () => {
    setBusy(true);
    const { error } = await signInWithGoogle();
    if (error) {
      showToast('Não foi possível entrar com o Google.', 'error');
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
      <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-6">
        <Image src="/logo.jpg" alt="FinControl Logo" width={72} height={72} className="mx-auto object-contain" />
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">FinControl Pro</h1>
          <p className="text-sm text-slate-500 mt-1">Entre para acessar suas finanças de qualquer dispositivo.</p>
        </div>
        <Button onClick={handleLogin} disabled={busy} className="w-full gap-2">
          {busy ? <Loader2 size={16} className="animate-spin" /> : null}
          Entrar com Google
        </Button>
      </div>
    </div>
  );
}

function FinanceApp({ user }: { user: User }) {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [period, setPeriod] = usePeriodFilter();

  const { transactions, loading: transactionsLoading, addTransaction, updateTransaction, deleteTransaction, replaceTransactions } = useTransactions(user.id);
  const { categories, loading: categoriesLoading, addCategory, editCategory, deleteCategory, getCategoryNames, replaceCategories } = useCategories(user.id);
  const { showToast } = useToast();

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
      showToast('Transação atualizada com sucesso!', 'success');
    } else {
      addTransaction(values);
      showToast('Transação adicionada com sucesso!', 'success');
    }
    closeTransactionModal();
  };

  const handleEditTransaction = (transaction: Transaction) => {
    setEditingTransaction(transaction);
    setIsModalOpen(true);
  };

  const handleDeleteTransaction = (id: number) => {
    deleteTransaction(id);
    showToast('Transação excluída', 'info');
  };

  const handleAddCategory = (type: 'income' | 'expense' | 'investment', name: string) => {
    addCategory(type, name);
    showToast(`Categoria "${name}" adicionada!`, 'success');
  };

  const handleEditCategory = (type: 'income' | 'expense' | 'investment', id: string, newName: string) => {
    editCategory(type, id, newName);
    showToast('Categoria atualizada!', 'success');
  };

  const handleDeleteCategory = (type: 'income' | 'expense' | 'investment', id: string) => {
    deleteCategory(type, id);
    showToast('Categoria excluída', 'info');
  };

  // Errors propagate to SettingsView, which reports them.
  const handleImportData = async (importedTransactions: Transaction[], importedCategories: Categories) => {
    await replaceCategories(importedCategories);
    await replaceTransactions(importedTransactions);
  };

  const handleClearData = async () => {
    await replaceTransactions([]);
    await replaceCategories(DEFAULT_CATEGORIES);
    setPeriod(DEFAULT_PERIOD);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col md:flex-row font-sans pb-20 md:pb-0">

      {/* SIDEBAR - Desktop */}
      <aside className="hidden md:flex md:w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shrink-0 md:h-screen md:sticky md:top-0 flex-col">
        <div className="p-4 md:p-6 flex items-center gap-2 font-bold text-lg md:text-xl">
          <Image
            src="/logo.jpg"
            alt="FinControl Logo"
            width={48}
            height={48}
            className="w-12 h-12 md:w-14 md:h-14 object-contain"
          />
          <span>FinControl</span>
        </div>

        <nav className="px-4 space-y-2 flex-1">
          <NavButton
            active={activeTab === 'dashboard'}
            onClick={() => setActiveTab('dashboard')}
            icon={<LayoutDashboard size={20} />}
            label="Visão Geral"
          />
          <NavButton
            active={activeTab === 'transactions'}
            onClick={() => setActiveTab('transactions')}
            icon={<ArrowRightLeft size={20} />}
            label="Transações"
          />
          <NavButton
            active={activeTab === 'investments'}
            onClick={() => setActiveTab('investments')}
            icon={<TrendingUp size={20} />}
            label="Investimentos"
          />
          <NavButton
            active={activeTab === 'categories'}
            onClick={() => setActiveTab('categories')}
            icon={<FolderKanban size={20} />}
            label="Categorias"
          />
          <NavButton
            active={activeTab === 'settings'}
            onClick={() => setActiveTab('settings')}
            icon={<Settings size={20} />}
            label="Configurações"
          />
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800">
          <AccountBadge user={user} />
        </div>
      </aside>

      {/* BOTTOM TAB BAR - Mobile */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 z-40 safe-area-pb">
        <div className="grid grid-cols-5 gap-1 px-2 py-2">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`flex flex-col items-center justify-center py-2 px-1 rounded-lg transition-colors ${activeTab === 'dashboard'
              ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
          >
            <LayoutDashboard size={20} />
            <span className="text-xs mt-1 font-medium">Visão Geral</span>
          </button>

          <button
            onClick={() => setActiveTab('transactions')}
            className={`flex flex-col items-center justify-center py-2 px-1 rounded-lg transition-colors ${activeTab === 'transactions'
              ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
          >
            <ArrowRightLeft size={20} />
            <span className="text-xs mt-1 font-medium">Transações</span>
          </button>

          <button
            onClick={() => setActiveTab('investments')}
            className={`flex flex-col items-center justify-center py-2 px-1 rounded-lg transition-colors ${activeTab === 'investments'
              ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
          >
            <TrendingUp size={20} />
            <span className="text-xs mt-1 font-medium">Investimentos</span>
          </button>

          <button
            onClick={() => setActiveTab('categories')}
            className={`flex flex-col items-center justify-center py-2 px-1 rounded-lg transition-colors ${activeTab === 'categories'
              ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
          >
            <FolderKanban size={20} />
            <span className="text-xs mt-1 font-medium">Categorias</span>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`flex flex-col items-center justify-center py-2 px-1 rounded-lg transition-colors ${activeTab === 'settings'
              ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'
              : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
          >
            <Settings size={20} />
            <span className="text-xs mt-1 font-medium">Config.</span>
          </button>
        </div>
      </nav>

      {/* MAIN CONTENT */}
      <main className="flex-1 p-4 md:p-8 overflow-y-auto md:ml-0">
        <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 md:gap-4 mb-6 md:mb-8">
          <div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold">
              {activeTab === 'dashboard' && 'Dashboard Financeiro'}
              {activeTab === 'transactions' && 'Todas Transações'}
              {activeTab === 'investments' && 'Carteira de Investimentos'}
              {activeTab === 'categories' && 'Gerenciar Categorias'}
              {activeTab === 'settings' && 'Configurações'}
            </h1>
            <p className="text-slate-500 text-xs sm:text-sm md:text-base">
              {activeTab === 'dashboard' && 'Organize o que você ganha, gasta e investe.'}
              {activeTab === 'transactions' && 'Visualize e gerencie todas as suas movimentações.'}
              {activeTab === 'investments' && 'Acompanhe seus investimentos.'}
              {activeTab === 'categories' && 'Personalize suas categorias financeiras.'}
              {activeTab === 'settings' && 'Gerencie sua conta e seus dados.'}
            </p>
          </div>
          {activeTab !== 'categories' && activeTab !== 'settings' && (
            <Button onClick={() => { setEditingTransaction(null); setIsModalOpen(true); }} className="gap-2 w-full sm:w-auto">
              <Plus size={16} /> Nova Movimentação
            </Button>
          )}
        </header>

        {activeTab === 'dashboard' && (
          <DashboardView transactions={transactions} period={period} onPeriodChange={setPeriod} />
        )}

        {activeTab === 'transactions' && (
          <TransactionsView
            transactions={transactions}
            onEdit={handleEditTransaction}
            onDelete={handleDeleteTransaction}
          />
        )}

        {activeTab === 'investments' && (
          <InvestmentsView transactions={transactions.filter(t => t.type === 'investment')} />
        )}

        {activeTab === 'categories' && (
          <CategoriesView
            categories={categories}
            onAddCategory={handleAddCategory}
            onEditCategory={handleEditCategory}
            onDeleteCategory={handleDeleteCategory}
          />
        )}

        {activeTab === 'settings' && (
          <div className="md:hidden mb-6 max-w-3xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <AccountBadge user={user} />
          </div>
        )}

        {activeTab === 'settings' && (
          <SettingsView
            transactions={transactions}
            categories={categories}
            onImport={handleImportData}
            onClearData={handleClearData}
            notify={showToast}
          />
        )}

      </main>

      {/* MODAL DE ADIÇÃO / EDIÇÃO */}
      {isModalOpen && (
        <TransactionModal
          key={editingTransaction?.id ?? 'new'}
          transaction={editingTransaction}
          onClose={closeTransactionModal}
          onSubmit={handleSubmitTransaction}
          categoryNames={categoryNames}
        />
      )}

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

function AccountBadge({ user }: { user: User }) {
  const name = user.user_metadata?.full_name ?? user.email;
  const avatar = user.user_metadata?.avatar_url as string | undefined;

  return (
    <div className="flex items-center gap-3">
      {avatar ? (
        // eslint-disable-next-line @next/next/no-img-element -- external Google avatar, no optimization needed
        <img src={avatar} alt="" referrerPolicy="no-referrer" className="w-9 h-9 rounded-full shrink-0" />
      ) : (
        <div className="w-9 h-9 rounded-full shrink-0 bg-slate-200 dark:bg-slate-700" />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium truncate">{name}</p>
        <p className="text-xs text-slate-500 truncate">{user.email}</p>
      </div>
      <Button variant="ghost" size="icon" onClick={() => signOut()} aria-label="Sair" title="Sair">
        <LogOut size={18} />
      </Button>
    </div>
  );
}
