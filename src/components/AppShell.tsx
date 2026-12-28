"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  Landmark,
  LayoutDashboard,
  LineChart,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  Tags,
  Wallet,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  computeAccountsWithBalances,
  type TransactionSummaryRow,
} from "@/lib/finance";
import { TransactionModal } from "@/components/TransactionModal";
import { ThemeToggle } from "@/components/ThemeProvider";
import type {
  Account,
  AccountWithBalance,
  Category,
  TransactionWithRelations,
} from "@/types/database";

interface AppDataContextValue {
  accounts: AccountWithBalance[];
  categories: Category[];
  allTransactions: TransactionSummaryRow[];
  loadingMeta: boolean;
  dataVersion: number;
  userName: string;
  monthlyBudget: number;
  updateMonthlyBudget: (amount: number) => Promise<void>;
  showBalance: boolean;
  toggleShowBalance: () => void;
  refreshAll: () => Promise<void>;
  openTransactionModal: (tx?: TransactionWithRelations | null) => void;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error("useAppData harus digunakan di dalam AppShell");
  }
  return ctx;
}

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", code: "", icon: LayoutDashboard },
  { href: "/trends", label: "Tren", code: "", icon: LineChart },
  { href: "/transactions", label: "Transaksi", code: "", icon: ArrowLeftRight },
  { href: "/accounts", label: "Sumber Dana", code: "", icon: Landmark },
  { href: "/categories", label: "Kategori", code: "", icon: Tags },
];

export function AppShell({
  userEmail,
  initialUserName = "User",
  initialMonthlyBudget = 0,
  children,
}: {
  userEmail: string;
  initialUserName?: string;
  initialMonthlyBudget?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const [userName, setUserName] = useState(initialUserName || "User");
  const [monthlyBudget, setMonthlyBudget] = useState(
    initialMonthlyBudget > 0 ? initialMonthlyBudget : 0
  );
  const [profileOpen, setProfileOpen] = useState(false);
  const [draftName, setDraftName] = useState(initialUserName || "User");
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  const [accounts, setAccounts] = useState<AccountWithBalance[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [allTransactions, setAllTransactions] = useState<
    TransactionSummaryRow[]
  >([]);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [dataVersion, setDataVersion] = useState(0);
  const [showBalance, setShowBalance] = useState(false);
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionWithRelations | null>(
    null
  );

  const loadMeta = useCallback(async () => {
    const supabase = createClient();
    const [accRes, catRes, txRes] = await Promise.all([
      supabase.from("accounts").select("*").order("created_at", { ascending: true }),
      supabase
        .from("categories")
        .select("*")
        .order("type", { ascending: true })
        .order("name", { ascending: true }),
      supabase
        .from("transactions")
        .select("type, amount, date, account_id, to_account_id, is_incidental"),
    ]);

    const rawAccounts = (accRes.data ?? []) as Account[];
    const txMinimal = (txRes.data ?? []) as TransactionSummaryRow[];

    setAccounts(computeAccountsWithBalances(rawAccounts, txMinimal));
    setAllTransactions(txMinimal);
    setCategories((catRes.data ?? []) as Category[]);
    setLoadingMeta(false);
  }, []);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    const supabase = createClient();

    // Keepalive sesi otomatis saat tab kembali aktif atau koneksi kembali online
    // agar refresh token & cookie 30 hari selalu diperbarui di perangkat yang sama
    const keepSessionAlive = () => {
      if (document.visibilityState === "hidden") return;
      void supabase.auth.getSession();
    };

    window.addEventListener("visibilitychange", keepSessionAlive);
    window.addEventListener("online", keepSessionAlive);
    const intervalId = window.setInterval(keepSessionAlive, 1000 * 60 * 60 * 6);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        router.push("/login");
        router.refresh();
      }
    });

    return () => {
      window.removeEventListener("visibilitychange", keepSessionAlive);
      window.removeEventListener("online", keepSessionAlive);
      window.clearInterval(intervalId);
      subscription.unsubscribe();
    };
  }, [router]);

  const refreshAll = useCallback(async () => {
    await loadMeta();
    setDataVersion((v) => v + 1);
  }, [loadMeta]);

  const toggleShowBalance = useCallback(() => {
    setShowBalance((prev) => !prev);
  }, []);

  const updateMonthlyBudget = useCallback(async (amount: number) => {
    const clean = Math.max(0, Math.round(amount));
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({
      data: { monthly_budget: clean },
    });
    if (error) throw error;
    setMonthlyBudget(clean);
  }, []);

  const openTransactionModal = useCallback(
    (tx?: TransactionWithRelations | null) => {
      setEditingTx(tx ?? null);
      setTxModalOpen(true);
    },
    []
  );

  const openProfileModal = useCallback(() => {
    setDraftName(userName);
    setNameError(null);
    setProfileOpen(true);
  }, [userName]);

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = draftName.trim();
    if (!trimmed) {
      setNameError("Nama tidak boleh kosong");
      return;
    }

    setSavingName(true);
    setNameError(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({
        data: { full_name: trimmed },
      });
      if (error) throw error;
      setUserName(trimmed);
      setProfileOpen(false);
      router.refresh();
    } catch (err) {
      setNameError(
        err instanceof Error ? err.message : "Gagal menyimpan nama"
      );
    } finally {
      setSavingName(false);
    }
  }

  return (
    <AppDataContext.Provider
      value={{
        accounts,
        categories,
        allTransactions,
        loadingMeta,
        dataVersion,
        userName,
        monthlyBudget,
        updateMonthlyBudget,
        showBalance,
        toggleShowBalance,
        refreshAll,
        openTransactionModal,
      }}
    >
      <div className="tactile-backdrop min-h-dvh text-[var(--color-text-primary)]">
        {/* Desktop Sidebar */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[var(--color-border)] bg-[var(--color-sidebar)] backdrop-blur-xl md:flex">
          <div className="flex h-16 items-center justify-between border-b border-[var(--color-border)] px-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3B82F6] text-white shadow-[0_4px_12px_-4px_rgba(59,130,246,0.65)]">
                <Wallet className="h-4 w-4" strokeWidth={1.75} />
              </div>
              <span className="text-[16px] font-medium leading-none tracking-tight text-[var(--color-text-primary)]">
                DompetKu
              </span>
            </div>
            <ThemeToggle compact />
          </div>

          <div className="p-4">
            <button
              type="button"
              onClick={() => openTransactionModal(null)}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#3B82F6] px-3 text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_18px_-6px_rgba(59,130,246,0.55)] transition-[background-color,transform] duration-150 hover:bg-[#2563EB] active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]/60"
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              Catat Transaksi
            </button>
          </div>

          <div className="tactile-label px-5 pb-2 pt-2 text-[11px] opacity-80">
            Menu
          </div>
          <nav className="flex-1 space-y-1 px-3">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex h-10 items-center justify-between rounded-lg border px-3 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]/50 ${
                    active
                      ? "border-[#3B82F6]/40 bg-[#3B82F6]/12 font-medium text-[var(--color-text-primary)]"
                      : "border-transparent font-normal text-[var(--color-text-secondary)] hover:border-[var(--color-border)] hover:bg-[var(--color-nested)] hover:text-[var(--color-text-primary)]"
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active
                          ? "text-[#3B82F6]"
                          : "text-[var(--color-text-muted)]"
                      }`}
                      strokeWidth={1.6}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span
                    className={`font-mono text-[10px] font-semibold ${
                      active
                        ? "text-[#3B82F6]"
                        : "text-[var(--color-text-muted)]"
                    }`}
                  >
                    {item.code}
                  </span>
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-[var(--color-border)] p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-income)]" />
                  <span className="truncate text-sm font-medium text-[var(--color-text-primary)]">
                    {userName}
                  </span>
                </div>
                <p className="mt-0.5 truncate pl-3 font-mono text-[11px] text-[var(--color-text-secondary)]">
                  {userEmail}
                </p>
              </div>
              <button
                type="button"
                onClick={openProfileModal}
                aria-label="Edit nama"
                title="Edit nama"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] transition-colors hover:border-[#3B82F6]/45 hover:text-[#3B82F6]"
              >
                <Pencil className="h-3.5 w-3.5" strokeWidth={1.6} />
              </button>
            </div>
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] px-3 text-xs font-medium text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-expense-border)] hover:bg-[var(--color-expense-bg)] hover:text-[var(--color-expense)]"
              >
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.6} />
                Keluar
              </button>
            </form>
          </div>
        </aside>

        {/* Mobile Sticky Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-sidebar)] px-4 backdrop-blur-xl md:hidden">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#3B82F6] text-white">
              <Wallet className="h-3.5 w-3.5" strokeWidth={1.75} />
            </div>
            <span className="text-sm font-medium text-[var(--color-text-primary)]">
              DompetKu
            </span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="flex h-8 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] px-2.5 text-xs font-medium text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
              >
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.6} />
                Keluar
              </button>
            </form>
          </div>
        </header>

        {/* Main Content */}
        <main className="pb-24 md:pl-64 md:pb-12">
          <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </div>
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav className="safe-pb fixed inset-x-0 bottom-0 z-30 border-t border-[var(--color-border)] bg-[var(--color-sidebar)] px-1 pt-2 backdrop-blur-xl md:hidden">
          <div className="mx-auto grid max-w-md grid-cols-5 items-center">
            {NAV_ITEMS.slice(0, 2).map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex flex-col items-center gap-1 py-1 text-[10px] transition-colors ${
                    active
                      ? "font-medium text-[var(--color-text-primary)]"
                      : "font-normal text-[var(--color-text-secondary)]"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${active ? "text-[#3B82F6]" : ""}`}
                    strokeWidth={1.6}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => openTransactionModal(null)}
                aria-label="Catat transaksi baru"
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#3B82F6] text-white shadow-[0_6px_18px_-4px_rgba(59,130,246,0.65)] transition-colors hover:bg-[#2563EB]"
              >
                <Plus className="h-5 w-5" strokeWidth={1.75} />
              </button>
            </div>

            {[NAV_ITEMS[2], NAV_ITEMS[3]].map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex flex-col items-center gap-1 py-1 text-[10px] transition-colors ${
                    active
                      ? "font-medium text-[var(--color-text-primary)]"
                      : "font-normal text-[var(--color-text-secondary)]"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${active ? "text-[#3B82F6]" : ""}`}
                    strokeWidth={1.6}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Edit Name Modal */}
        {profileOpen && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-sm sm:items-center sm:p-4"
            onClick={() => setProfileOpen(false)}
          >
            <div
              className="tactile-card w-full max-w-sm rounded-t-2xl p-6 sm:rounded-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-medium text-[var(--color-text-primary)]">
                  Edit Nama Profil
                </h2>
                <button
                  type="button"
                  onClick={() => setProfileOpen(false)}
                  className="rounded-lg p-1.5 text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-nested)] hover:text-[var(--color-text-primary)]"
                  aria-label="Tutup"
                >
                  <X className="h-4 w-4" strokeWidth={1.6} />
                </button>
              </div>

              {nameError && (
                <div className="mb-3 rounded-lg border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] px-3 py-2 text-sm text-[var(--color-expense)]">
                  {nameError}
                </div>
              )}

              <form onSubmit={handleSaveName} className="space-y-4">
                <div>
                  <label
                    htmlFor="profile-name"
                    className="tactile-label mb-2 block"
                  >
                    Nama
                  </label>
                  <input
                    id="profile-name"
                    type="text"
                    required
                    autoFocus
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="Nama Anda"
                    className="tactile-input h-10 w-full px-3 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingName}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#3B82F6] text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition-colors hover:bg-[#2563EB] disabled:opacity-60"
                >
                  {savingName && <Loader2 className="h-4 w-4 animate-spin" />}
                  Simpan Nama
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Global Quick-Add / Edit Transaction Modal */}
        <TransactionModal
          open={txModalOpen}
          onClose={() => {
            setTxModalOpen(false);
            setEditingTx(null);
          }}
          onSaved={refreshAll}
          accounts={accounts}
          categories={categories}
          editingTransaction={editingTx}
        />
      </div>
    </AppDataContext.Provider>
  );
}
