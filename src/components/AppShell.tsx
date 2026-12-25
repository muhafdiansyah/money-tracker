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
  LogOut,
  Plus,
  Tags,
  Wallet,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { computeAccountsWithBalances } from "@/lib/finance";
import { TransactionModal } from "@/components/TransactionModal";
import type {
  Account,
  AccountWithBalance,
  Category,
  TransactionWithRelations,
} from "@/types/database";

interface AppDataContextValue {
  accounts: AccountWithBalance[];
  categories: Category[];
  loadingMeta: boolean;
  dataVersion: number;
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
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/transactions", label: "Transaksi", icon: ArrowLeftRight },
  { href: "/accounts", label: "Sumber Dana", icon: Landmark },
  { href: "/categories", label: "Kategori", icon: Tags },
];

export function AppShell({
  userEmail,
  children,
}: {
  userEmail: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const [accounts, setAccounts] = useState<AccountWithBalance[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [dataVersion, setDataVersion] = useState(0);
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
        .select("type, amount, account_id, to_account_id"),
    ]);

    const rawAccounts = (accRes.data ?? []) as Account[];
    const txMinimal = txRes.data ?? [];

    setAccounts(computeAccountsWithBalances(rawAccounts, txMinimal));
    setCategories((catRes.data ?? []) as Category[]);
    setLoadingMeta(false);
  }, []);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        router.push("/login");
        router.refresh();
      }
    });
    return () => subscription.unsubscribe();
  }, [router]);

  const refreshAll = useCallback(async () => {
    await loadMeta();
    setDataVersion((v) => v + 1);
  }, [loadMeta]);

  const openTransactionModal = useCallback(
    (tx?: TransactionWithRelations | null) => {
      setEditingTx(tx ?? null);
      setTxModalOpen(true);
    },
    []
  );

  return (
    <AppDataContext.Provider
      value={{
        accounts,
        categories,
        loadingMeta,
        dataVersion,
        refreshAll,
        openTransactionModal,
      }}
    >
      <div className="min-h-dvh bg-slate-50">
        {/* Desktop Sidebar */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200/80 bg-white md:flex">
          <div className="flex items-center gap-3 px-6 py-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-extrabold tracking-tight text-slate-900">
                DompetKu
              </p>
              <p className="text-[11px] font-medium text-slate-400">
                Tracker Keuangan
              </p>
            </div>
          </div>

          <div className="px-4 pb-4">
            <button
              type="button"
              onClick={() => openTransactionModal(null)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.98]"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              Catat Transaksi
            </button>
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
                  className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                    active
                      ? "bg-emerald-50 text-emerald-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-slate-100 p-4">
            <div className="mb-3 truncate px-1 text-xs font-medium text-slate-500">
              {userEmail}
            </div>
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
              >
                <LogOut className="h-3.5 w-3.5" />
                Keluar
              </button>
            </form>
          </div>
        </aside>

        {/* Mobile Sticky Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 py-3 backdrop-blur-md md:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <Wallet className="h-4 w-4" />
            </div>
            <span className="text-sm font-extrabold tracking-tight text-slate-900">
              DompetKu
            </span>
          </div>
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 active:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              Keluar
            </button>
          </form>
        </header>

        {/* Main Content */}
        <main className="pb-28 md:pl-64 md:pb-10">
          <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8">
            {children}
          </div>
        </main>

        {/* Mobile Bottom Navigation Bar + Quick Add FAB */}
        <nav className="safe-pb fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/80 bg-white/95 px-2 pt-1.5 backdrop-blur-md md:hidden">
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
                  className={`flex flex-col items-center gap-1 py-1 text-[11px] font-semibold ${
                    active ? "text-emerald-600" : "text-slate-400"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            {/* Central Quick-Add Button */}
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => openTransactionModal(null)}
                aria-label="Catat transaksi baru"
                className="-mt-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-lg shadow-emerald-600/35 ring-4 ring-white transition active:scale-95"
              >
                <Plus className="h-7 w-7 stroke-[2.5]" />
              </button>
            </div>

            {NAV_ITEMS.slice(2).map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex flex-col items-center gap-1 py-1 text-[11px] font-semibold ${
                    active ? "text-emerald-600" : "text-slate-400"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>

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
