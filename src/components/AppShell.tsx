"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Landmark,
  LayoutDashboard,
  LineChart,
  Loader2,
  Lock,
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
import { ModalPortal } from "@/components/ui/ModalPortal";
import {
  ConfirmModal,
  type ConfirmOptions,
} from "@/components/ui/ConfirmModal";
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
  startNavigation: (href: string) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  toast: (message: string, variant?: "success" | "error" | "info") => void;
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
  const [profileTab, setProfileTab] = useState<"name" | "password">("name");
  const [draftName, setDraftName] = useState(initialUserName || "User");
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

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
  const [navigatingTo, setNavigatingTo] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null);
  const confirmResolverRef = useRef<((value: boolean) => void) | null>(null);
  const [toastState, setToastState] = useState<{
    message: string;
    variant: "success" | "error" | "info";
  } | null>(null);

  useEffect(() => {
    setNavigatingTo(null);
  }, [pathname]);

  // Safety timeout agar loading tidak pernah macet jika navigasi dibatalkan
  useEffect(() => {
    if (!navigatingTo) return;
    const t = window.setTimeout(() => setNavigatingTo(null), 12000);
    return () => window.clearTimeout(t);
  }, [navigatingTo]);

  const startNavigation = useCallback(
    (href: string) => {
      const isSame =
        href === "/" ? pathname === "/" : pathname.startsWith(href);
      if (!isSame) {
        setNavigatingTo(href);
      }
    },
    [pathname]
  );

  async function handleSignOut() {
    setLoggingOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } catch {
      setLoggingOut(false);
      toast("Gagal keluar dari akun, coba lagi", "error");
    }
  }

  const toast = useCallback(
    (message: string, variant: "success" | "error" | "info" = "success") => {
      setToastState({ message, variant });
    },
    []
  );

  useEffect(() => {
    if (!toastState) return;
    const t = window.setTimeout(() => setToastState(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastState]);

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      confirmResolverRef.current = resolve;
      setConfirmState(options);
    });
  }, []);

  const handleConfirmResult = useCallback((result: boolean) => {
    confirmResolverRef.current?.(result);
    confirmResolverRef.current = null;
    setConfirmState(null);
  }, []);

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
        .select("type, amount, date, account_id, to_account_id, is_incidental, admin_fee"),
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

  const openProfileModal = useCallback(
    (tab: "name" | "password" = "name") => {
      setProfileTab(tab);
      setDraftName(userName);
      setNameError(null);
      setNewPassword("");
      setConfirmPassword("");
      setPasswordError(null);
      setProfileOpen(true);
    },
    [userName]
  );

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
      toast("Nama profil berhasil diperbarui", "success");
      router.refresh();
    } catch (err) {
      setNameError(
        err instanceof Error ? err.message : "Gagal menyimpan nama"
      );
    } finally {
      setSavingName(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    if (newPassword.length < 6) {
      setPasswordError("Kata sandi baru minimal 6 karakter");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Konfirmasi kata sandi tidak cocok");
      return;
    }

    setSavingPassword(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) throw error;
      setProfileOpen(false);
      toast("Kata sandi berhasil diperbarui", "success");
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : "Gagal mengubah kata sandi"
      );
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleSendResetLink() {
    if (!userEmail) return;
    setSendingReset(true);
    setPasswordError(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(userEmail, {
        redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset-password`,
      });
      if (error) throw error;
      toast("Link ganti kata sandi telah dikirim ke email Anda", "info");
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : "Gagal mengirim link reset"
      );
    } finally {
      setSendingReset(false);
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
        startNavigation,
        confirm,
        toast,
      }}
    >
      <div className="tactile-backdrop min-h-dvh text-[var(--color-text-primary)]">
        {/* Route transition top progress bar */}
        {navigatingTo && (
          <div className="fixed inset-x-0 top-0 z-[120] h-1 overflow-hidden bg-[#3B82F6]/20">
            <div className="animate-progress-bar h-full w-1/3 rounded-full bg-[#3B82F6] shadow-[0_0_12px_rgba(59,130,246,0.8)]" />
          </div>
        )}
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
              const isTargetLoading = navigatingTo === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch
                  onClick={() => startNavigation(item.href)}
                  className={`flex h-10 items-center justify-between rounded-lg border px-3 text-sm transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]/50 ${
                    active || isTargetLoading
                      ? "border-[#3B82F6]/40 bg-[#3B82F6]/12 font-medium text-[var(--color-text-primary)]"
                      : "border-transparent font-normal text-[var(--color-text-secondary)] hover:border-[var(--color-border)] hover:bg-[var(--color-nested)] hover:text-[var(--color-text-primary)]"
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    {isTargetLoading ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#3B82F6]" />
                    ) : (
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active
                            ? "text-[#3B82F6]"
                            : "text-[var(--color-text-muted)]"
                        }`}
                        strokeWidth={1.6}
                      />
                    )}
                    <span className="truncate">{item.label}</span>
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
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => openProfileModal("name")}
                  aria-label="Edit nama"
                  title="Edit nama"
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] transition-colors hover:border-[#3B82F6]/45 hover:text-[#3B82F6]"
                >
                  <Pencil className="h-3.5 w-3.5" strokeWidth={1.6} />
                </button>
                <button
                  type="button"
                  onClick={() => openProfileModal("password")}
                  aria-label="Ganti kata sandi"
                  title="Ganti kata sandi"
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] transition-colors hover:border-[#3B82F6]/45 hover:text-[#3B82F6]"
                >
                  <KeyRound className="h-3.5 w-3.5" strokeWidth={1.6} />
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={loggingOut}
              className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] px-3 text-xs font-medium text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-expense-border)] hover:bg-[var(--color-expense-bg)] hover:text-[var(--color-expense)] active:scale-[0.98] disabled:opacity-60"
            >
              {loggingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.6} />
              )}
              Keluar
            </button>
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
            <button
              type="button"
              onClick={handleSignOut}
              disabled={loggingOut}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] px-2.5 text-xs font-medium text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)] active:scale-[0.98] disabled:opacity-60"
            >
              {loggingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.6} />
              )}
              Keluar
            </button>
          </div>
        </header>

        {/* Main Content — fluid full width for 1920x1080+ with smooth page transition */}
        <main className="relative pb-24 md:pl-64 md:pb-12">
          <div
            key={pathname}
            className={`animate-page-enter w-full max-w-[1920px] px-4 py-6 transition-opacity duration-200 sm:px-6 lg:px-8 2xl:px-10 ${
              navigatingTo ? "pointer-events-none opacity-45" : "opacity-100"
            }`}
          >
            {children}
          </div>

          {navigatingTo && (
            <div className="animate-backdrop-in pointer-events-none fixed inset-0 z-40 flex items-center justify-center md:left-64">
              <div className="animate-panel-in tactile-card flex items-center gap-3 px-4 py-3 shadow-2xl">
                <Loader2 className="h-4 w-4 animate-spin text-[#3B82F6]" />
                <span className="font-mono text-xs font-semibold text-[var(--color-text-primary)]">
                  Memuat{" "}
                  {NAV_ITEMS.find((n) => n.href === navigatingTo)?.label ??
                    "halaman"}
                  ...
                </span>
              </div>
            </div>
          )}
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
              const isTargetLoading = navigatingTo === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch
                  onClick={() => startNavigation(item.href)}
                  className={`flex flex-col items-center gap-1 py-1 text-[10px] transition-colors ${
                    active || isTargetLoading
                      ? "font-medium text-[var(--color-text-primary)]"
                      : "font-normal text-[var(--color-text-secondary)]"
                  }`}
                >
                  {isTargetLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#3B82F6]" />
                  ) : (
                    <Icon
                      className={`h-4 w-4 ${active ? "text-[#3B82F6]" : ""}`}
                      strokeWidth={1.6}
                    />
                  )}
                  <span>{item.label}</span>
                </Link>
              );
            })}

            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => openTransactionModal(null)}
                aria-label="Catat transaksi baru"
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#3B82F6] text-white shadow-[0_6px_18px_-4px_rgba(59,130,246,0.65)] transition-[background-color,transform] hover:bg-[#2563EB] active:scale-95"
              >
                <Plus className="h-5 w-5" strokeWidth={1.75} />
              </button>
            </div>

            {[NAV_ITEMS[2], NAV_ITEMS[3]].map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              const isTargetLoading = navigatingTo === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch
                  onClick={() => startNavigation(item.href)}
                  className={`flex flex-col items-center gap-1 py-1 text-[10px] transition-colors ${
                    active || isTargetLoading
                      ? "font-medium text-[var(--color-text-primary)]"
                      : "font-normal text-[var(--color-text-secondary)]"
                  }`}
                >
                  {isTargetLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#3B82F6]" />
                  ) : (
                    <Icon
                      className={`h-4 w-4 ${active ? "text-[#3B82F6]" : ""}`}
                      strokeWidth={1.6}
                    />
                  )}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Edit Profil & Ganti Kata Sandi Modal */}
        <ModalPortal
          open={profileOpen}
          onClose={() => setProfileOpen(false)}
          align="center"
        >
          <div
            className="animate-panel-in tactile-card w-full max-w-sm p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-medium text-[var(--color-text-primary)]">
                Pengaturan Akun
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

            <div className="mb-5 grid grid-cols-2 gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] p-1 font-mono text-[11px]">
              <button
                type="button"
                onClick={() => setProfileTab("name")}
                className={`h-8 rounded-md font-semibold transition-colors ${
                  profileTab === "name"
                    ? "bg-[#3B82F6]/15 text-[#3B82F6]"
                    : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                Nama Profil
              </button>
              <button
                type="button"
                onClick={() => setProfileTab("password")}
                className={`h-8 rounded-md font-semibold transition-colors ${
                  profileTab === "password"
                    ? "bg-[#3B82F6]/15 text-[#3B82F6]"
                    : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                Kata Sandi
              </button>
            </div>

            {profileTab === "name" ? (
              <>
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
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#3B82F6] text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition-colors hover:bg-[#2563EB] active:scale-[0.98] disabled:opacity-60"
                  >
                    {savingName && <Loader2 className="h-4 w-4 animate-spin" />}
                    Simpan Nama
                  </button>
                </form>
              </>
            ) : (
              <>
                {passwordError && (
                  <div className="mb-3 rounded-lg border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] px-3 py-2 text-sm text-[var(--color-expense)]">
                    {passwordError}
                  </div>
                )}

                <form onSubmit={handleChangePassword} className="space-y-4">
                  <div>
                    <label
                      htmlFor="new-pwd"
                      className="tactile-label mb-2 block"
                    >
                      Kata Sandi Baru
                    </label>
                    <div className="relative">
                      <Lock
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
                        strokeWidth={1.6}
                      />
                      <input
                        id="new-pwd"
                        type={showNewPassword ? "text" : "password"}
                        required
                        minLength={6}
                        autoFocus
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="tactile-input h-10 w-full pl-9 pr-10 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
                        aria-label="Tampilkan atau sembunyikan kata sandi"
                      >
                        {showNewPassword ? (
                          <EyeOff className="h-4 w-4" strokeWidth={1.6} />
                        ) : (
                          <Eye className="h-4 w-4" strokeWidth={1.6} />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="confirm-pwd"
                      className="tactile-label mb-2 block"
                    >
                      Konfirmasi Kata Sandi
                    </label>
                    <div className="relative">
                      <Lock
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
                        strokeWidth={1.6}
                      />
                      <input
                        id="confirm-pwd"
                        type={showNewPassword ? "text" : "password"}
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Ulangi kata sandi baru"
                        className="tactile-input h-10 w-full pl-9 pr-3 text-sm"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingPassword}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#3B82F6] text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition-colors hover:bg-[#2563EB] active:scale-[0.98] disabled:opacity-60"
                  >
                    {savingPassword && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    Simpan Kata Sandi
                  </button>
                </form>

                <div className="mt-4 border-t border-[var(--color-border)] pt-3 text-center">
                  <button
                    type="button"
                    onClick={handleSendResetLink}
                    disabled={sendingReset}
                    className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--color-text-secondary)] transition-colors hover:text-[#3B82F6] disabled:opacity-60"
                  >
                    {sendingReset && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    Atau kirim link reset ke email
                  </button>
                </div>
              </>
            )}
          </div>
        </ModalPortal>

        {/* Full-screen Loading Overlay saat Logout */}
        <ModalPortal open={loggingOut} align="center">
          <div className="animate-panel-in tactile-card flex w-full max-w-xs flex-col items-center gap-3 p-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#3B82F6]/30 bg-[#3B82F6]/12 text-[#3B82F6]">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
            <div>
              <p className="text-sm font-medium text-[var(--color-text-primary)]">
                Keluar dari akun...
              </p>
              <p className="mt-1 font-mono text-xs text-[var(--color-text-secondary)]">
                Menyimpan sesi Anda
              </p>
            </div>
          </div>
        </ModalPortal>

        {/* Global Custom Confirm Modal */}
        <ConfirmModal
          open={Boolean(confirmState)}
          title={confirmState?.title ?? ""}
          message={confirmState?.message ?? ""}
          confirmLabel={confirmState?.confirmLabel}
          cancelLabel={confirmState?.cancelLabel}
          variant={confirmState?.variant}
          onConfirm={() => handleConfirmResult(true)}
          onCancel={() => handleConfirmResult(false)}
        />

        {/* Global Toast Feedback */}
        {toastState && (
          <div className="animate-panel-in fixed right-4 top-4 z-[130] max-w-sm">
            <div
              className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-xl backdrop-blur-md ${
                toastState.variant === "error"
                  ? "border-[var(--color-expense-border)] bg-[var(--color-card-top)] text-[var(--color-expense)]"
                  : toastState.variant === "info"
                    ? "border-[#3B82F6]/35 bg-[var(--color-card-top)] text-[#3B82F6]"
                    : "border-[var(--color-income-border)] bg-[var(--color-card-top)] text-[var(--color-income)]"
              }`}
            >
              {toastState.variant === "error" ? (
                <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.7} />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.7} />
              )}
              <span>{toastState.message}</span>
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
