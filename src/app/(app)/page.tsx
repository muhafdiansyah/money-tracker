"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Clock,
  Landmark,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { CountUpIDR } from "@/components/ui/CountUpIDR";
import { BalanceToggle } from "@/components/ui/BalanceToggle";
import { SwipeToDeleteRow } from "@/components/ui/SwipeToDeleteRow";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { createClient } from "@/lib/supabase/client";
import { useAppData } from "@/components/AppShell";
import { useTheme } from "@/components/ThemeProvider";
import {
  MonthCategoryFilter,
  type DateFilterMode,
} from "@/components/MonthCategoryFilter";
import {
  formatCompactIDR,
  formatCurrencyInput,
  formatDateRangeLabel,
  formatIDR,
  formatMonthLabel,
  formatShortDate,
  getCurrentMonthISO,
  getMonthDateRange,
  parseCurrencyInput,
} from "@/lib/format";
import { DynamicIcon } from "@/lib/icons";
import {
  ACCOUNT_TYPE_LABELS,
  type AccountType,
  type CategoryType,
  type Transaction,
  type TransactionWithRelations,
} from "@/types/database";

const ACCOUNT_TYPE_CODE: Record<AccountType, string> = {
  BANK: "BNK",
  EWALLET: "EWL",
  INVESTMENT: "INV",
  CASH: "CSH",
  OTHER: "OTH",
};

export default function DashboardPage() {
  const {
    accounts,
    categories,
    dataVersion,
    monthlyBudget,
    updateMonthlyBudget,
    showBalance,
    toggleShowBalance,
    openTransactionModal,
    refreshAll,
    confirm,
    startNavigation,
    toast,
  } = useAppData();

  async function handleQuickDelete(
    e: React.MouseEvent,
    tx: TransactionWithRelations,
    title: string
  ) {
    e.stopPropagation();
    const ok = await confirm({
      title: "Hapus Transaksi",
      message: `Hapus transaksi "${title}" (${formatIDR(tx.amount)})? Saldo sumber dana terkait akan otomatis disesuaikan.`,
      confirmLabel: "Hapus",
      cancelLabel: "Batal",
      variant: "danger",
    });
    if (!ok) return;

    const supabase = createClient();
    const { error } = await supabase
      .from("transactions")
      .delete()
      .eq("id", tx.id);
    if (error) {
      toast(error.message || "Gagal menghapus transaksi", "error");
      return;
    }
    toast("Transaksi berhasil dihapus", "success");
    await refreshAll();
  }
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const chartColors = useMemo(
    () => ({
      income: isDark ? "#22c55e" : "#16a34a",
      expense: isDark ? "#ef4444" : "#dc2626",
      grid: isDark ? "rgba(122,124,130,0.18)" : "rgba(15,23,42,0.08)",
      tick: isDark ? "#A1A1AA" : "#64748b",
      cursor: isDark ? "rgba(59,130,246,0.08)" : "rgba(15,23,42,0.04)",
      tooltipBg: isDark ? "#0b1120" : "#ffffff",
      tooltipBorder: isDark ? "rgba(122,124,130,0.35)" : "rgba(15,23,42,0.12)",
      tooltipText: isDark ? "#FFFFFF" : "#0f172a",
    }),
    [isDark]
  );

  const initialRange = getMonthDateRange(getCurrentMonthISO());
  const [dateMode, setDateMode] = useState<DateFilterMode>("MONTH");
  const [month, setMonth] = useState<string>(getCurrentMonthISO());
  const [startDate, setStartDate] = useState<string>(initialRange.start);
  const [endDate, setEndDate] = useState<string>(initialRange.end);
  const [categoryId, setCategoryId] = useState<string>("");
  const [breakdownType, setBreakdownType] = useState<CategoryType>("EXPENSE");
  const [rawTransactions, setRawTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [draftBudget, setDraftBudget] = useState(0);
  const [savingBudget, setSavingBudget] = useState(false);
  const [budgetError, setBudgetError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchDashboardTransactions() {
      setLoading(true);
      const supabase = createClient();
      let query = supabase
        .from("transactions")
        .select("*")
        .order("date", { ascending: false })
        .order("created_at", { ascending: false });

      if (dateMode === "RANGE") {
        if (startDate) query = query.gte("date", startDate);
        if (endDate) query = query.lte("date", endDate);
      } else if (month !== "ALL") {
        const { start, end } = getMonthDateRange(month);
        query = query.gte("date", start).lte("date", end);
      }

      if (categoryId) {
        query = query.eq("category_id", categoryId);
      }

      const { data } = await query;
      if (!cancelled) {
        setRawTransactions((data ?? []) as Transaction[]);
        setLoading(false);
      }
    }

    fetchDashboardTransactions();
    return () => {
      cancelled = true;
    };
  }, [dateMode, month, startDate, endDate, categoryId, dataVersion]);

  const periodLabel =
    dateMode === "RANGE"
      ? formatDateRangeLabel(startDate, endDate)
      : formatMonthLabel(month);

  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.is_archived),
    [accounts]
  );

  const accountMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts]
  );
  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const selectedCategory = categoryId ? categoryMap.get(categoryId) : null;
  const effectiveBreakdownType: CategoryType =
    selectedCategory?.type ?? breakdownType;

  const transactions = useMemo<TransactionWithRelations[]>(
    () =>
      rawTransactions.map((tx) => ({
        ...tx,
        amount: Number(tx.amount),
        account: accountMap.get(tx.account_id) ?? null,
        to_account: tx.to_account_id
          ? accountMap.get(tx.to_account_id) ?? null
          : null,
        category: tx.category_id ? categoryMap.get(tx.category_id) ?? null : null,
      })),
    [rawTransactions, accountMap, categoryMap]
  );

  const totalAssets = useMemo(
    () => activeAccounts.reduce((sum, a) => sum + a.current_balance, 0),
    [activeAccounts]
  );

  const kpi = useMemo(() => {
    let income = 0;
    let routineExpense = 0;
    let incidentalExpense = 0;
    let adminFees = 0;
    for (const tx of transactions) {
      const fee = tx.type === "INCOME" ? 0 : Math.max(0, Number(tx.admin_fee ?? 0));
      adminFees += fee;
      if (tx.type === "INCOME") {
        income += tx.amount;
      } else if (tx.type === "EXPENSE") {
        if (tx.is_incidental) incidentalExpense += tx.amount + fee;
        else routineExpense += tx.amount + fee;
      } else if (tx.type === "TRANSFER" && fee > 0) {
        routineExpense += fee;
      }
    }
    const totalExpense = routineExpense + incidentalExpense;
    const net = income - totalExpense;
    const savingsRate = income > 0 ? Math.round((net / income) * 100) : null;
    return {
      income,
      routineExpense,
      incidentalExpense,
      adminFees,
      totalExpense,
      net,
      savingsRate,
    };
  }, [transactions]);

  const budgetProgress = useMemo(() => {
    if (monthlyBudget <= 0 || dateMode === "RANGE" || month === "ALL") {
      return null;
    }
    const used = kpi.routineExpense;
    const percent = Math.round((used / monthlyBudget) * 100);
    const overBy = used - monthlyBudget;
    const status: "safe" | "warning" | "over" =
      used > monthlyBudget ? "over" : percent >= 80 ? "warning" : "safe";
    return { used, percent, overBy, status };
  }, [monthlyBudget, kpi.routineExpense, dateMode, month]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; color: string; icon: string; total: number }
    >();

    for (const tx of transactions) {
      if (tx.type !== effectiveBreakdownType) continue;
      const key = tx.category_id ?? "uncategorized";
      const existing = map.get(key);
      if (existing) {
        existing.total += tx.amount;
      } else {
        map.set(key, {
          id: key,
          name: tx.category?.name ?? "Tanpa kategori",
          color:
            tx.category?.color ??
            (effectiveBreakdownType === "INCOME" ? "#22c55e" : "#ef4444"),
          icon: tx.category?.icon ?? "tag",
          total: tx.amount,
        });
      }
    }

    const list = Array.from(map.values()).sort((a, b) => b.total - a.total);
    const grandTotal = list.reduce((s, item) => s + item.total, 0);

    return list.map((item) => ({
      ...item,
      percent: grandTotal > 0 ? Math.round((item.total / grandTotal) * 100) : 0,
    }));
  }, [transactions, effectiveBreakdownType]);

  const trendData = useMemo(() => {
    const map = new Map<
      string,
      { key: string; label: string; income: number; expense: number }
    >();

    for (const tx of transactions) {
      const fee = tx.type === "INCOME" ? 0 : Math.max(0, Number(tx.admin_fee ?? 0));
      if (tx.type === "TRANSFER" && fee === 0) continue;
      const bucketKey =
        dateMode === "MONTH" && month === "ALL" ? tx.date.slice(0, 7) : tx.date;
      const label =
        dateMode === "MONTH" && month === "ALL"
          ? formatMonthLabel(bucketKey).slice(0, 3) +
            " " +
            bucketKey.slice(2, 4)
          : formatShortDate(bucketKey);

      const existing = map.get(bucketKey) ?? {
        key: bucketKey,
        label,
        income: 0,
        expense: 0,
      };
      if (tx.type === "INCOME") existing.income += tx.amount;
      else if (tx.type === "EXPENSE") existing.expense += tx.amount + fee;
      else if (tx.type === "TRANSFER") existing.expense += fee;
      map.set(bucketKey, existing);
    }

    return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
  }, [transactions, dateMode, month]);

  const recentTransactions = useMemo(
    () => transactions.slice(0, 7),
    [transactions]
  );

  function openBudgetModal() {
    setDraftBudget(monthlyBudget);
    setBudgetError(null);
    setBudgetModalOpen(true);
  }

  async function handleSaveBudget(e: React.FormEvent) {
    e.preventDefault();
    setSavingBudget(true);
    setBudgetError(null);
    try {
      await updateMonthlyBudget(draftBudget);
      setBudgetModalOpen(false);
      toast(
        draftBudget > 0
          ? "Target pengeluaran bulanan disimpan"
          : "Target pengeluaran dinonaktifkan",
        "success"
      );
    } catch (err) {
      setBudgetError(
        err instanceof Error ? err.message : "Gagal menyimpan target"
      );
    } finally {
      setSavingBudget(false);
    }
  }

  return (
    <div className="animate-tactile-in space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[32px] font-medium leading-[1.08] tracking-tight text-[var(--color-text-primary)] sm:text-[40px]">
            Ringkasan
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/trends"
            onClick={() => startNavigation("/trends")}
            className="hidden h-10 items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] px-3.5 text-xs font-medium text-[var(--color-text-secondary)] transition-colors hover:border-[#3B82F6]/45 hover:text-[#3B82F6] active:scale-[0.98] sm:inline-flex"
          >
            Lihat Tren
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} />
          </Link>
          <button
            type="button"
            onClick={() => openTransactionModal(null)}
            className="hidden h-10 items-center justify-center gap-2 rounded-lg bg-[#3B82F6] px-4 text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_18px_-6px_rgba(59,130,246,0.55)] transition-[background-color,transform] duration-150 hover:bg-[#2563EB] active:scale-[0.98] sm:inline-flex"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            Catat Transaksi
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <MonthCategoryFilter
        month={month}
        onMonthChange={setMonth}
        categoryId={categoryId}
        onCategoryChange={setCategoryId}
        categories={categories}
        dateMode={dateMode}
        onDateModeChange={setDateMode}
        startDate={startDate}
        endDate={endDate}
        onStartDateChange={setStartDate}
        onEndDateChange={setEndDate}
      />

      <div
        key={`${dateMode}-${month}-${startDate}-${endDate}-${categoryId}`}
        className="animate-field-in space-y-6"
      >
      {/* Alert Target Pengeluaran Melebihi Batas */}
      {budgetProgress && budgetProgress.status === "over" && (
        <div className="flex flex-col gap-3 rounded-xl border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] p-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-expense)]"
              strokeWidth={1.8}
            />
            <div>
              <p className="text-sm font-semibold text-[var(--color-expense)]">
                Pengeluaran rutin melebihi target bulanan
              </p>
              <p className="mt-0.5 font-mono text-xs text-[var(--color-text-primary)]">
                Terpakai {formatIDR(budgetProgress.used)} dari target{" "}
                {formatIDR(monthlyBudget)} (melebihi{" "}
                {formatIDR(budgetProgress.overBy)} / {budgetProgress.percent}%)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openBudgetModal}
            className="inline-flex h-9 w-full shrink-0 items-center justify-center rounded-lg border border-[var(--color-expense-border)] bg-[var(--color-card-top)] px-3 text-xs font-medium text-[var(--color-expense)] transition-colors hover:opacity-90 sm:w-auto"
          >
            Ubah Target
          </button>
        </div>
      )}

      {/* Alert Mendekati Target (>= 80%) */}
      {budgetProgress && budgetProgress.status === "warning" && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-500"
              strokeWidth={1.8}
            />
            <div>
              <p className="text-sm font-semibold text-amber-500">
                Pengeluaran rutin mendekati target ({budgetProgress.percent}%)
              </p>
              <p className="mt-0.5 font-mono text-xs text-[var(--color-text-primary)]">
                Sisa anggaran {formatIDR(monthlyBudget - budgetProgress.used)}{" "}
                dari target {formatIDR(monthlyBudget)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openBudgetModal}
            className="inline-flex h-9 w-full shrink-0 items-center justify-center rounded-lg border border-amber-500/35 bg-[var(--color-card-top)] px-3 text-xs font-medium text-amber-500 transition-colors hover:opacity-90 sm:w-auto"
          >
            Ubah Target
          </button>
        </div>
      )}

      {/* Unified KPI Grid (2 kolom di mobile + Total Saldo & Selisih full width) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <div
          className="animate-card-in tactile-card col-span-2 min-w-0 p-4 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[#3B82F6]/45 sm:col-span-1 sm:p-5"
          style={{ animationDelay: "0ms" }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="tactile-label truncate">Total Saldo</span>
            <div className="flex shrink-0 items-center gap-1.5">
              <BalanceToggle
                show={showBalance}
                onToggle={toggleShowBalance}
                compact
              />
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#3B82F6]/25 bg-[#3B82F6]/12 text-[#3B82F6]">
                <Wallet className="h-4 w-4" strokeWidth={1.6} />
              </span>
            </div>
          </div>
          <p className="tabular-nums mt-4 break-words font-mono text-lg font-semibold leading-tight tracking-tight text-[var(--color-text-primary)] sm:text-xl 2xl:text-2xl">
            <CountUpIDR value={totalAssets} masked={!showBalance} />
          </p>
          <p className="mt-2 truncate font-mono text-xs text-[var(--color-text-secondary)]">
            {activeAccounts.length} sumber dana aktif
          </p>
        </div>

        <div
          className="animate-card-in tactile-card min-w-0 p-4 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[var(--color-income-border)] sm:p-5"
          style={{ animationDelay: "50ms" }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="tactile-label truncate">Pemasukan</span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--color-income-border)] bg-[var(--color-income-bg)] text-[var(--color-income)]">
              <TrendingUp className="h-4 w-4" strokeWidth={1.6} />
            </span>
          </div>
          <p className="tabular-nums mt-4 break-words font-mono text-lg font-semibold leading-tight tracking-tight text-[var(--color-income)] sm:text-xl 2xl:text-2xl">
            <CountUpIDR value={kpi.income} />
          </p>
          <p className="mt-2 truncate font-mono text-xs text-[var(--color-text-secondary)]">
            {periodLabel}
          </p>
        </div>

        <div
          className="animate-card-in tactile-card min-w-0 p-4 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[var(--color-expense-border)] sm:p-5"
          style={{ animationDelay: "100ms" }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="tactile-label truncate">Pengeluaran</span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] text-[var(--color-expense)]">
              <TrendingDown className="h-4 w-4" strokeWidth={1.6} />
            </span>
          </div>
          <p className="tabular-nums mt-4 break-words font-mono text-lg font-semibold leading-tight tracking-tight text-[var(--color-expense)] sm:text-xl 2xl:text-2xl">
            <CountUpIDR value={kpi.routineExpense} />
          </p>
          <p className="mt-2 truncate font-mono text-xs text-[var(--color-text-secondary)]">
            {kpi.incidentalExpense > 0
              ? `Rutin · +Insidental ${formatIDR(kpi.incidentalExpense)}`
              : periodLabel}
          </p>
        </div>

        <div
          className="animate-card-in tactile-card col-span-2 min-w-0 p-4 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[var(--color-border-strong)] sm:col-span-1 sm:p-5"
          style={{ animationDelay: "150ms" }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="tactile-label truncate">Selisih</span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-primary)]">
              <Activity className="h-4 w-4" strokeWidth={1.6} />
            </span>
          </div>
          <p
            className={`tabular-nums mt-4 break-words font-mono text-lg font-semibold leading-tight tracking-tight sm:text-xl 2xl:text-2xl ${
              kpi.net >= 0
                ? "text-[var(--color-text-primary)]"
                : "text-[var(--color-expense)]"
            }`}
          >
            <CountUpIDR value={kpi.net} showPlus />
          </p>
          <p className="mt-2 truncate font-mono text-xs text-[var(--color-text-secondary)]">
            {kpi.savingsRate !== null
              ? `Rasio tabungan ${kpi.savingsRate}%`
              : "Tanpa pemasukan"}
          </p>
        </div>
      </div>

      {/* Widget Target Pengeluaran Bulanan */}
      {dateMode === "MONTH" && month !== "ALL" && (
        <section className="tactile-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[#3B82F6]">
                <Target className="h-4 w-4" strokeWidth={1.6} />
              </span>
              <div>
                <p className="text-sm font-medium text-[var(--color-text-primary)]">
                  Target Pengeluaran Rutin Bulanan
                </p>
                <p className="font-mono text-xs text-[var(--color-text-secondary)]">
                  {monthlyBudget > 0
                    ? `${formatIDR(kpi.routineExpense)} / ${formatIDR(monthlyBudget)} (tidak termasuk pengeluaran insidental)`
                    : "Belum diatur — tetapkan batas pengeluaran rutin agar mendapat peringatan"}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={openBudgetModal}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] px-3.5 text-xs font-medium text-[var(--color-text-primary)] transition-colors hover:border-[#3B82F6]/45 hover:text-[#3B82F6] sm:h-8 sm:px-3"
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={1.6} />
              {monthlyBudget > 0 ? "Edit Target" : "Atur Target"}
            </button>
          </div>

          {budgetProgress && (
            <div className="mt-4 space-y-1.5">
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-nested)]">
                <div
                  className={`h-full rounded-full transition-[width] duration-300 ${
                    budgetProgress.status === "over"
                      ? "bg-[var(--color-expense)]"
                      : budgetProgress.status === "warning"
                        ? "bg-amber-500"
                        : "bg-[var(--color-income)]"
                  }`}
                  style={{ width: `${Math.min(100, budgetProgress.percent)}%` }}
                />
              </div>
              <div className="flex items-center justify-between font-mono text-[11px] text-[var(--color-text-secondary)]">
                <span>{budgetProgress.percent}% terpakai</span>
                <span>
                  {budgetProgress.overBy > 0
                    ? `Lebih ${formatIDR(budgetProgress.overBy)}`
                    : `Sisa ${formatIDR(monthlyBudget - budgetProgress.used)}`}
                </span>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Main Analytics Panel + Category Breakdown */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Main Cash Flow Chart */}
        <section className="tactile-card p-6 lg:col-span-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[#3B82F6]">
                <BarChart3 className="h-4 w-4" strokeWidth={1.6} />
              </span>
              <div>
                <span className="tactile-label">Arus Kas Periode</span>
                <h2 className="mt-0.5 text-lg font-medium text-[var(--color-text-primary)]">
                  {periodLabel}
                </h2>
              </div>
            </div>
            <div className="flex items-center gap-4 font-mono text-xs text-[var(--color-text-secondary)]">
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-xs bg-[var(--color-income)]" />
                Pemasukan
              </span>
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-xs bg-[var(--color-expense)]" />
                Pengeluaran
              </span>
            </div>
          </div>

          {loading ? (
            <div className="h-[300px] animate-pulse rounded-lg bg-[var(--color-nested)]" />
          ) : trendData.length === 0 ? (
            <div className="flex h-[300px] flex-col items-center justify-center rounded-lg border border-dashed border-[var(--color-border-strong)] bg-[var(--color-nested)] text-center">
              <p className="text-sm font-medium text-[var(--color-text-primary)]">
                Belum ada data arus kas
              </p>
              <p className="mt-1 font-mono text-xs text-[var(--color-text-secondary)]">
                Catat pemasukan atau pengeluaran untuk menampilkan grafik
              </p>
            </div>
          ) : (
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={trendData}
                  margin={{ top: 8, right: 4, left: -8, bottom: 0 }}
                  barGap={4}
                >
                  <CartesianGrid
                    strokeDasharray="2 4"
                    vertical={false}
                    stroke={chartColors.grid}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{
                      fontSize: 11,
                      fill: chartColors.tick,
                      fontFamily: "var(--font-mono)",
                    }}
                    axisLine={false}
                    tickLine={false}
                    dy={8}
                  />
                  <YAxis
                    tickFormatter={(v) => formatCompactIDR(Number(v))}
                    tick={{
                      fontSize: 11,
                      fill: chartColors.tick,
                      fontFamily: "var(--font-mono)",
                    }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: chartColors.cursor }}
                    formatter={(value, name) => [
                      formatIDR(Number(value)),
                      name === "income" ? "Pemasukan" : "Pengeluaran",
                    ]}
                    contentStyle={{
                      backgroundColor: chartColors.tooltipBg,
                      borderRadius: "10px",
                      border: `1px solid ${chartColors.tooltipBorder}`,
                      boxShadow: "0 12px 32px rgba(2,6,23,0.18)",
                      fontSize: "12px",
                      fontFamily: "var(--font-mono)",
                      color: chartColors.tooltipText,
                    }}
                    labelStyle={{ color: chartColors.tick, marginBottom: "4px" }}
                  />
                  <Bar
                    dataKey="income"
                    fill={chartColors.income}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={26}
                  />
                  <Bar
                    dataKey="expense"
                    fill={chartColors.expense}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={26}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Ranked Category Breakdown */}
        <section className="tactile-card min-w-0 p-6 lg:col-span-4">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)]">
                <Layers className="h-4 w-4" strokeWidth={1.6} />
              </span>
              <div className="min-w-0">
                <span className="tactile-label">Distribusi</span>
                <h2 className="mt-0.5 truncate text-lg font-medium text-[var(--color-text-primary)]">
                  Per kategori
                </h2>
              </div>
            </div>

            {!selectedCategory && (
              <div className="relative grid w-full grid-cols-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] p-0.5 font-mono text-[11px] sm:w-auto">
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute bottom-0.5 left-0.5 top-0.5 w-[calc(50%-2px)] rounded-md transition-[transform,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    breakdownType === "EXPENSE"
                      ? "bg-[var(--color-expense-bg)]"
                      : "bg-[var(--color-income-bg)]"
                  }`}
                  style={{
                    transform:
                      breakdownType === "EXPENSE"
                        ? "translateX(0%)"
                        : "translateX(100%)",
                  }}
                />
                <button
                  type="button"
                  onClick={() => setBreakdownType("EXPENSE")}
                  className={`relative z-10 flex h-10 items-center justify-center gap-1.5 rounded-md px-2.5 text-center transition-colors duration-200 sm:h-8 ${
                    breakdownType === "EXPENSE"
                      ? "font-semibold text-[var(--color-expense)]"
                      : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                  }`}
                >
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                  <span>Pengeluaran</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBreakdownType("INCOME")}
                  className={`relative z-10 flex h-10 items-center justify-center gap-1.5 rounded-md px-2.5 text-center transition-colors duration-200 sm:h-8 ${
                    breakdownType === "INCOME"
                      ? "font-semibold text-[var(--color-income)]"
                      : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                  }`}
                >
                  <ArrowDownLeft className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                  <span>Pemasukan</span>
                </button>
              </div>
            )}
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-9 animate-pulse rounded-lg bg-[var(--color-nested)]"
                />
              ))}
            </div>
          ) : categoryBreakdown.length === 0 ? (
            <div className="flex h-[240px] flex-col items-center justify-center rounded-lg border border-dashed border-[var(--color-border-strong)] bg-[var(--color-nested)] text-center">
              <p className="text-sm font-medium text-[var(--color-text-primary)]">
                Belum ada data
              </p>
              <p className="mt-1 font-mono text-xs text-[var(--color-text-secondary)]">
                Ubah filter atau catat transaksi
              </p>
            </div>
          ) : (
            <div key={breakdownType} className="animate-field-in space-y-4">
              {categoryBreakdown.map((item, idx) => (
                <div
                  key={item.id}
                  className="animate-field-in space-y-2"
                  style={{ animationDelay: `${Math.min(idx * 45, 280)}ms` }}
                >
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
                        style={{
                          backgroundColor: `${item.color}1c`,
                          color: item.color,
                        }}
                      >
                        <DynamicIcon name={item.icon} className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate text-[var(--color-text-primary)]">
                        {item.name}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-baseline gap-2">
                      <span className="tabular-nums font-mono text-[11px] text-[var(--color-text-secondary)]">
                        {item.percent}%
                      </span>
                      <span className="tabular-nums font-mono text-xs font-semibold text-[var(--color-text-primary)]">
                        {formatIDR(item.total)}
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-nested)]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${item.percent}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Bottom Bento: Sumber Dana & Transaksi Terbaru */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Accounts */}
        <section className="tactile-card p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)]">
                <Landmark className="h-4 w-4" strokeWidth={1.6} />
              </span>
              <div>
                <h2 className="text-lg font-medium text-[var(--color-text-primary)]">
                  Sumber dana
                </h2>
              </div>
            </div>
            <Link
              href="/accounts"
              onClick={() => startNavigation("/accounts")}
              className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[var(--color-text-secondary)] transition-colors hover:text-[#3B82F6]"
            >
              Kelola
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} />
            </Link>
          </div>

          {activeAccounts.length === 0 ? (
            <p className="py-8 text-center font-mono text-xs text-[var(--color-text-secondary)]">
              Belum ada sumber dana aktif
            </p>
          ) : (
            <div className="space-y-2">
              {activeAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className="tactile-nested flex h-14 items-center justify-between gap-3 px-3.5 transition-colors hover:border-[var(--color-border-strong)]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                      style={{
                        backgroundColor: `${acc.color}1c`,
                        color: acc.color,
                      }}
                    >
                      <DynamicIcon name={acc.icon} className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--color-text-primary)]">
                        {acc.name}
                      </p>
                      <p className="font-mono text-[11px] text-[var(--color-text-secondary)]">
                        {ACCOUNT_TYPE_LABELS[acc.type]}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="hidden rounded-full border border-[var(--color-border)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--color-text-secondary)] sm:inline-block">
                      {ACCOUNT_TYPE_CODE[acc.type]}
                    </span>
                    <p
                      className={`tabular-nums font-mono text-sm font-semibold ${
                        acc.current_balance < 0 && showBalance
                          ? "text-[var(--color-expense)]"
                          : "text-[var(--color-text-primary)]"
                      }`}
                    >
                      {showBalance ? formatIDR(acc.current_balance) : "Rp ••••••"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Transactions */}
        <section className="tactile-card p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)]">
                <Clock className="h-4 w-4" strokeWidth={1.6} />
              </span>
              <div>
                <h2 className="text-lg font-medium text-[var(--color-text-primary)]">
                  Transaksi terbaru
                </h2>
              </div>
            </div>
            <Link
              href="/transactions"
              onClick={() => startNavigation("/transactions")}
              className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[var(--color-text-secondary)] transition-colors hover:text-[#3B82F6]"
            >
              Semua
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-12 animate-pulse rounded-lg bg-[var(--color-nested)]"
                />
              ))}
            </div>
          ) : recentTransactions.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[var(--color-border-strong)] bg-[var(--color-nested)] py-10 text-center">
              <p className="text-sm font-medium text-[var(--color-text-primary)]">
                Belum ada transaksi pada periode ini
              </p>
              <button
                type="button"
                onClick={() => openTransactionModal(null)}
                className="mt-3 inline-flex h-11 items-center gap-2 rounded-lg bg-[#3B82F6] px-4 text-xs font-medium text-white transition-colors hover:bg-[#2563EB] sm:h-9"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                Catat Transaksi
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {recentTransactions.map((tx) => {
                const isTransfer = tx.type === "TRANSFER";
                const isIncome = tx.type === "INCOME";
                const noteText = tx.note?.trim();
                const categoryName = tx.category?.name ?? "Tanpa kategori";
                const catColor = tx.category?.color ?? "#64748b";
                const title = isTransfer
                  ? noteText || `Transfer → ${tx.to_account?.name ?? "Akun"}`
                  : noteText || categoryName;
                const subtitle = isTransfer
                  ? `${formatShortDate(tx.date)} · ${tx.account?.name ?? "Sumber dana"} → ${tx.to_account?.name ?? "Tujuan"}`
                  : `${formatShortDate(tx.date)} · ${categoryName} · ${tx.account?.name ?? "Sumber dana"}`;

                return (
                  <SwipeToDeleteRow
                    key={tx.id}
                    deleteLabel={`Hapus ${title}`}
                    onDelete={(e) => handleQuickDelete(e, tx, title)}
                    className="rounded-xl"
                  >
                  <button
                    type="button"
                    onClick={() => openTransactionModal(tx)}
                    className="tactile-nested flex min-h-14 w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:border-[#3B82F6]/35 hover:bg-[var(--color-nested-hover)]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {isTransfer ? (
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-transfer-bg)] text-[var(--color-transfer)]">
                          <ArrowLeftRight className="h-4 w-4" strokeWidth={1.6} />
                        </span>
                      ) : (
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                          style={{
                            backgroundColor: `${catColor}1c`,
                            color: catColor,
                          }}
                        >
                          <DynamicIcon
                            name={tx.category?.icon ?? "tag"}
                            className="h-4 w-4"
                          />
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-medium text-[var(--color-text-primary)]">
                            {title}
                          </p>
                          {tx.is_incidental && (
                            <span className="shrink-0 rounded-full border border-amber-500/35 bg-amber-500/12 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-500">
                              Insidental
                            </span>
                          )}
                          {(tx.admin_fee ?? 0) > 0 && (
                            <span className="shrink-0 rounded-full border border-[var(--color-border)] bg-[var(--color-card-top)] px-2 py-0.5 font-mono text-[10px] text-[var(--color-text-secondary)]">
                              +{formatIDR(Number(tx.admin_fee))} admin
                            </span>
                          )}
                        </div>
                        <p className="truncate font-mono text-[11px] text-[var(--color-text-secondary)]">
                          {subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={`tabular-nums font-mono text-sm font-semibold ${
                          isIncome
                            ? "text-[var(--color-income)]"
                            : isTransfer
                              ? "text-[var(--color-transfer)]"
                              : "text-[var(--color-expense)]"
                        }`}
                      >
                        {isIncome ? "+" : isTransfer ? "" : "-"}
                        {formatIDR(tx.amount)}
                      </span>
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => handleQuickDelete(e, tx, title)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            void handleQuickDelete(
                              e as unknown as React.MouseEvent,
                              tx,
                              title
                            );
                          }
                        }}
                        className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-transparent text-[var(--color-text-muted)] transition-colors hover:border-[var(--color-expense-border)] hover:bg-[var(--color-expense-bg)] hover:text-[var(--color-expense)] sm:flex"
                        aria-label={`Hapus ${title}`}
                        title="Hapus transaksi"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} />
                      </span>
                    </div>
                  </button>
                  </SwipeToDeleteRow>
                );
              })}
            </div>
          )}
        </section>
      </div>
      </div>

      {/* Modal Atur Target Pengeluaran Bulanan */}
      <ModalPortal
        open={budgetModalOpen}
        onClose={() => setBudgetModalOpen(false)}
        align="center"
      >
        <div
          className="animate-panel-in tactile-card w-full max-w-sm p-6"
          onClick={(e) => e.stopPropagation()}
        >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-medium text-[var(--color-text-primary)]">
                Target Pengeluaran Bulanan
              </h2>
              <button
                type="button"
                onClick={() => setBudgetModalOpen(false)}
                className="rounded-lg p-1.5 text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-nested)] hover:text-[var(--color-text-primary)]"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>

            {budgetError && (
              <div className="mb-3 rounded-lg border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] px-3 py-2 text-sm text-[var(--color-expense)]">
                {budgetError}
              </div>
            )}

            <form onSubmit={handleSaveBudget} className="space-y-4">
              <div>
                <label
                  htmlFor="monthly-budget"
                  className="tactile-label mb-2 block"
                >
                  Batas Pengeluaran Rutin (Rp)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-[var(--color-text-secondary)]">
                    Rp
                  </span>
                  <input
                    id="monthly-budget"
                    type="text"
                    inputMode="numeric"
                    autoFocus
                    value={formatCurrencyInput(draftBudget)}
                    onChange={(e) =>
                      setDraftBudget(parseCurrencyInput(e.target.value))
                    }
                    placeholder="Contoh: 5.000.000"
                    className="tactile-input tabular-nums h-11 w-full pl-10 pr-3 font-mono text-base font-semibold"
                  />
                </div>
                <p className="mt-2 text-xs text-[var(--color-text-secondary)]">
                  Isi 0 untuk menonaktifkan peringatan target. Pengeluaran
                  insidental tidak dihitung dalam target ini.
                </p>
              </div>

              <button
                type="submit"
                disabled={savingBudget}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#3B82F6] text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition-colors hover:bg-[#2563EB] disabled:opacity-60"
              >
                {savingBudget && <Loader2 className="h-4 w-4 animate-spin" />}
                Simpan Target
              </button>
            </form>
          </div>
      </ModalPortal>
    </div>
  );
}
