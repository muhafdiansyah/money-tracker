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
      <div className="min-h-dvh bg-[#fafafa]">
        {/* Desktop Sidebar */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-black/[0.08] bg-white md:flex">
          <div className="flex h-14 items-center gap-2 px-4">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#047857]" />
            <span className="text-[16px] font-semibold leading-none text-[#171717]">
              DompetKu
            </span>
          </div>

          <div className="px-4 pb-4 pt-2">
            <button
              type="button"
              onClick={() => openTransactionModal(null)}
              className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#047857] px-3 text-sm font-medium text-white transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#065f46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]/40 focus-visible:ring-offset-2"
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              Catat transaksi
            </button>
          </div>

          <div className="px-4 pb-2 pt-2 text-xs text-[#737373]">Menu</div>
          <nav className="flex-1 space-y-1 px-2">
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
                  className={`flex h-9 items-center gap-2.5 rounded-lg px-3 text-sm transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]/40 ${
                    active
                      ? "bg-[#f4f4f5] font-medium text-[#171717]"
                      : "font-normal text-[#525252] hover:bg-[#f4f4f5]/70 hover:text-[#171717]"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? "text-[#171717]" : "text-[#737373]"
                    }`}
                    strokeWidth={1.5}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-black/[0.08] p-4">
            <div className="mb-3 truncate text-xs text-[#737373]">
              {userEmail}
            </div>
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="flex h-8 w-full items-center justify-center gap-2 rounded-lg border border-black/[0.08] bg-white px-3 text-xs font-medium text-[#525252] transition-colors duration-150 hover:border-red-200 hover:bg-red-50 hover:text-[#dc2626] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]/40"
              >
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
                Keluar
              </button>
            </form>
          </div>
        </aside>

        {/* Mobile Sticky Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-black/[0.08] bg-white/95 px-4 backdrop-blur-sm md:hidden">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#047857]" />
            <span className="text-sm font-semibold text-[#171717]">
              DompetKu
            </span>
          </div>
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="flex h-8 items-center gap-1.5 rounded-lg border border-black/[0.08] px-2.5 text-xs font-medium text-[#525252] transition-colors hover:bg-[#f4f4f5]"
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
              Keluar
            </button>
          </form>
        </header>

        {/* Main Content */}
        <main className="pb-24 md:pl-60 md:pb-10">
          <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </div>
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav className="safe-pb fixed inset-x-0 bottom-0 z-30 border-t border-black/[0.08] bg-white px-2 pt-2 md:hidden">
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
                  className={`flex flex-col items-center gap-1 py-1 text-[11px] transition-colors ${
                    active
                      ? "font-medium text-[#171717]"
                      : "font-normal text-[#737373]"
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.5} />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => openTransactionModal(null)}
                aria-label="Catat transaksi baru"
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#047857] text-white transition-colors hover:bg-[#065f46]"
              >
                <Plus className="h-5 w-5" strokeWidth={1.75} />
              </button>
            </div>

            {NAV_ITEMS.slice(2).map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex flex-col items-center gap-1 py-1 text-[11px] transition-colors ${
                    active
                      ? "font-medium text-[#171717]"
                      : "font-normal text-[#737373]"
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.5} />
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
