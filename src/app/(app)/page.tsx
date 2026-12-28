"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Clock,
  Eye,
  EyeOff,
  Landmark,
  Layers,
  Plus,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Area,
  AreaChart,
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
import { MonthCategoryFilter } from "@/components/MonthCategoryFilter";
import { computeMonthlyTrends } from "@/lib/finance";
import {
  formatCompactIDR,
  formatIDR,
  formatMonthLabel,
  formatShortDate,
  getCurrentMonthISO,
  getMonthDateRange,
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
    allTransactions,
    loadingMeta,
    dataVersion,
    showBalance,
    toggleShowBalance,
    openTransactionModal,
  } = useAppData();
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const chartColors = useMemo(
    () => ({
      income: isDark ? "#22c55e" : "#16a34a",
      expense: isDark ? "#ef4444" : "#dc2626",
      balance: isDark ? "#3b82f6" : "#2563eb",
      grid: isDark ? "rgba(122,124,130,0.18)" : "rgba(15,23,42,0.08)",
      tick: isDark ? "#A1A1AA" : "#64748b",
      cursor: isDark ? "rgba(59,130,246,0.08)" : "rgba(15,23,42,0.04)",
      tooltipBg: isDark ? "#0b1120" : "#ffffff",
      tooltipBorder: isDark ? "rgba(122,124,130,0.35)" : "rgba(15,23,42,0.12)",
      tooltipText: isDark ? "#FFFFFF" : "#0f172a",
    }),
    [isDark]
  );

  const [month, setMonth] = useState<string>(getCurrentMonthISO());
  const [categoryId, setCategoryId] = useState<string>("");
  const [breakdownType, setBreakdownType] = useState<CategoryType>("EXPENSE");
  const [trendRange, setTrendRange] = useState<6 | 12>(6);
  const [rawTransactions, setRawTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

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

      if (month !== "ALL") {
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
  }, [month, categoryId, dataVersion]);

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
    let expense = 0;
    for (const tx of transactions) {
      if (tx.type === "INCOME") income += tx.amount;
      else if (tx.type === "EXPENSE") expense += tx.amount;
    }
    const net = income - expense;
    const savingsRate = income > 0 ? Math.round((net / income) * 100) : null;
    return { income, expense, net, savingsRate };
  }, [transactions]);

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
      if (tx.type === "TRANSFER") continue;
      const bucketKey = month === "ALL" ? tx.date.slice(0, 7) : tx.date;
      const label =
        month === "ALL"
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
      if (tx.type === "EXPENSE") existing.expense += tx.amount;
      map.set(bucketKey, existing);
    }

    return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
  }, [transactions, month]);

  const monthlyTrends = useMemo(() => {
    const anchor = month === "ALL" ? getCurrentMonthISO() : month;
    return computeMonthlyTrends(accounts, allTransactions, anchor, trendRange);
  }, [accounts, allTransactions, month, trendRange]);

  const latestMonthly = monthlyTrends[monthlyTrends.length - 1];

  const recentTransactions = useMemo(
    () => transactions.slice(0, 7),
    [transactions]
  );

  return (
    <div className="animate-tactile-in space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-nested)] px-3 py-1 font-mono text-[11px] font-semibold text-[var(--color-text-secondary)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#3B82F6]" />
            <span>{formatMonthLabel(month)}</span>
            <span className="opacity-50">/</span>
            <span className="text-[var(--color-income)]">LIVE</span>
          </div>
          <h1 className="text-[32px] font-medium leading-[1.08] tracking-tight text-[var(--color-text-primary)] sm:text-[40px]">
            Ringkasan
          </h1>
        </div>
        <button
          type="button"
          onClick={() => openTransactionModal(null)}
          className="hidden h-10 items-center justify-center gap-2 rounded-lg bg-[#3B82F6] px-4 text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_18px_-6px_rgba(59,130,246,0.55)] transition-[background-color,transform] duration-150 hover:bg-[#2563EB] active:translate-y-px sm:inline-flex"
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          Catat Transaksi
        </button>
      </div>

      {/* Filter Bar */}
      <MonthCategoryFilter
        month={month}
        onMonthChange={setMonth}
        categoryId={categoryId}
        onCategoryChange={setCategoryId}
        categories={categories}
      />

      {/* Tactile Bento KPI Grid */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="tactile-card col-span-2 p-6 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[#3B82F6]/45 sm:col-span-1">
          <div className="flex items-center justify-between">
            <span className="tactile-label">Total Saldo</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleShowBalance}
                aria-label={showBalance ? "Sembunyikan saldo" : "Tampilkan saldo"}
                title={showBalance ? "Sembunyikan saldo" : "Tampilkan saldo"}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] transition-colors hover:border-[#3B82F6]/45 hover:text-[#3B82F6]"
              >
                {showBalance ? (
                  <EyeOff className="h-4 w-4" strokeWidth={1.6} />
                ) : (
                  <Eye className="h-4 w-4" strokeWidth={1.6} />
                )}
              </button>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#3B82F6]/25 bg-[#3B82F6]/12 text-[#3B82F6]">
                <Wallet className="h-4 w-4" strokeWidth={1.6} />
              </span>
            </div>
          </div>
          <p className="tabular-nums mt-4 text-[26px] font-medium leading-none text-[var(--color-text-primary)]">
            {showBalance ? formatIDR(totalAssets) : "Rp ••••••"}
          </p>
          <p className="mt-2 font-mono text-xs text-[var(--color-text-secondary)]">
            {activeAccounts.length} sumber dana aktif
          </p>
        </div>

        <div className="tactile-card p-6 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[var(--color-income-border)]">
          <div className="flex items-center justify-between">
            <span className="tactile-label">Pemasukan</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-income-border)] bg-[var(--color-income-bg)] text-[var(--color-income)]">
              <TrendingUp className="h-4 w-4" strokeWidth={1.6} />
            </span>
          </div>
          <p className="tabular-nums mt-4 text-[20px] font-medium leading-none text-[var(--color-income)] sm:text-[24px]">
            {formatIDR(kpi.income)}
          </p>
          <p className="mt-2 truncate font-mono text-xs text-[var(--color-text-secondary)]">
            {formatMonthLabel(month)}
          </p>
        </div>

        <div className="tactile-card p-6 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[var(--color-expense-border)]">
          <div className="flex items-center justify-between">
            <span className="tactile-label">Pengeluaran</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] text-[var(--color-expense)]">
              <TrendingDown className="h-4 w-4" strokeWidth={1.6} />
            </span>
          </div>
          <p className="tabular-nums mt-4 text-[20px] font-medium leading-none text-[var(--color-expense)] sm:text-[24px]">
            {formatIDR(kpi.expense)}
          </p>
          <p className="mt-2 truncate font-mono text-xs text-[var(--color-text-secondary)]">
            {formatMonthLabel(month)}
          </p>
        </div>

        <div className="tactile-card col-span-2 p-6 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[var(--color-border-strong)] sm:col-span-1">
          <div className="flex items-center justify-between">
            <span className="tactile-label">Arus Kas</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-primary)]">
              <Activity className="h-4 w-4" strokeWidth={1.6} />
            </span>
          </div>
          <p
            className={`tabular-nums mt-4 text-[22px] font-medium leading-none sm:text-[24px] ${
              kpi.net >= 0
                ? "text-[var(--color-text-primary)]"
                : "text-[var(--color-expense)]"
            }`}
          >
            {kpi.net > 0 ? "+" : ""}
            {formatIDR(kpi.net)}
          </p>
          <p className="mt-2 font-mono text-xs text-[var(--color-text-secondary)]">
            {kpi.savingsRate !== null
              ? `TABUNGAN ${kpi.savingsRate}%`
              : "TANPA PEMASUKAN"}
          </p>
        </div>
      </div>

      {/* 3 Grafik Tren Bulanan: Pengeluaran, Pemasukan, Jumlah Saldo */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <span className="tactile-label">Tren Bulanan</span>
            <h2 className="mt-0.5 text-lg font-medium text-[var(--color-text-primary)]">
              Perkembangan {trendRange} bulan terakhir
            </h2>
          </div>
          <div className="flex rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] p-0.5 font-mono text-[11px]">
            <button
              type="button"
              onClick={() => setTrendRange(6)}
              className={`rounded-md px-3 py-1 font-semibold transition-colors ${
                trendRange === 6
                  ? "bg-[#3B82F6]/15 text-[#3B82F6]"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              6B
            </button>
            <button
              type="button"
              onClick={() => setTrendRange(12)}
              className={`rounded-md px-3 py-1 font-semibold transition-colors ${
                trendRange === 12
                  ? "bg-[#3B82F6]/15 text-[#3B82F6]"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              12B
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Tren Pengeluaran */}
          <section className="tactile-card p-5">
            <div className="mb-4 flex items-start justify-between gap-2">
              <div>
                <span className="tactile-label">Tren Pengeluaran</span>
                <p className="tabular-nums mt-1.5 font-mono text-lg font-semibold text-[var(--color-expense)]">
                  {formatIDR(latestMonthly?.expense ?? 0)}
                </p>
              </div>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] text-[var(--color-expense)]">
                <TrendingDown className="h-4 w-4" strokeWidth={1.6} />
              </span>
            </div>

            {loadingMeta ? (
              <div className="h-44 animate-pulse rounded-lg bg-[var(--color-nested)]" />
            ) : (
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={monthlyTrends}
                    margin={{ top: 6, right: 4, left: -14, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient
                        id="gradExpense"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor={chartColors.expense}
                          stopOpacity={0.28}
                        />
                        <stop
                          offset="100%"
                          stopColor={chartColors.expense}
                          stopOpacity={0.02}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="2 4"
                      vertical={false}
                      stroke={chartColors.grid}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{
                        fontSize: 10,
                        fill: chartColors.tick,
                        fontFamily: "var(--font-mono)",
                      }}
                      axisLine={false}
                      tickLine={false}
                      dy={4}
                    />
                    <YAxis
                      tickFormatter={(v) => formatCompactIDR(Number(v))}
                      tick={{
                        fontSize: 10,
                        fill: chartColors.tick,
                        fontFamily: "var(--font-mono)",
                      }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(value) => [
                        formatIDR(Number(value)),
                        "Pengeluaran",
                      ]}
                      labelFormatter={(_label, payload) =>
                        payload?.[0]?.payload?.fullLabel ?? _label
                      }
                      contentStyle={{
                        backgroundColor: chartColors.tooltipBg,
                        borderRadius: "10px",
                        border: `1px solid ${chartColors.tooltipBorder}`,
                        fontSize: "12px",
                        fontFamily: "var(--font-mono)",
                        color: chartColors.tooltipText,
                      }}
                      labelStyle={{ color: chartColors.tick }}
                    />
                    <Area
                      type="monotone"
                      dataKey="expense"
                      stroke={chartColors.expense}
                      strokeWidth={2}
                      fill="url(#gradExpense)"
                      dot={{ r: 2.5, fill: chartColors.expense, strokeWidth: 0 }}
                      activeDot={{ r: 4, fill: chartColors.expense }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* Tren Pemasukan */}
          <section className="tactile-card p-5">
            <div className="mb-4 flex items-start justify-between gap-2">
              <div>
                <span className="tactile-label">Tren Pemasukan</span>
                <p className="tabular-nums mt-1.5 font-mono text-lg font-semibold text-[var(--color-income)]">
                  {formatIDR(latestMonthly?.income ?? 0)}
                </p>
              </div>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-income-border)] bg-[var(--color-income-bg)] text-[var(--color-income)]">
                <TrendingUp className="h-4 w-4" strokeWidth={1.6} />
              </span>
            </div>

            {loadingMeta ? (
              <div className="h-44 animate-pulse rounded-lg bg-[var(--color-nested)]" />
            ) : (
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={monthlyTrends}
                    margin={{ top: 6, right: 4, left: -14, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient
                        id="gradIncome"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor={chartColors.income}
                          stopOpacity={0.28}
                        />
                        <stop
                          offset="100%"
                          stopColor={chartColors.income}
                          stopOpacity={0.02}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="2 4"
                      vertical={false}
                      stroke={chartColors.grid}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{
                        fontSize: 10,
                        fill: chartColors.tick,
                        fontFamily: "var(--font-mono)",
                      }}
                      axisLine={false}
                      tickLine={false}
                      dy={4}
                    />
                    <YAxis
                      tickFormatter={(v) => formatCompactIDR(Number(v))}
                      tick={{
                        fontSize: 10,
                        fill: chartColors.tick,
                        fontFamily: "var(--font-mono)",
                      }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(value) => [
                        formatIDR(Number(value)),
                        "Pemasukan",
                      ]}
                      labelFormatter={(_label, payload) =>
                        payload?.[0]?.payload?.fullLabel ?? _label
                      }
                      contentStyle={{
                        backgroundColor: chartColors.tooltipBg,
                        borderRadius: "10px",
                        border: `1px solid ${chartColors.tooltipBorder}`,
                        fontSize: "12px",
                        fontFamily: "var(--font-mono)",
                        color: chartColors.tooltipText,
                      }}
                      labelStyle={{ color: chartColors.tick }}
                    />
                    <Area
                      type="monotone"
                      dataKey="income"
                      stroke={chartColors.income}
                      strokeWidth={2}
                      fill="url(#gradIncome)"
                      dot={{ r: 2.5, fill: chartColors.income, strokeWidth: 0 }}
                      activeDot={{ r: 4, fill: chartColors.income }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* Tren Jumlah Saldo */}
          <section className="tactile-card p-5">
            <div className="mb-4 flex items-start justify-between gap-2">
              <div>
                <span className="tactile-label">Tren Jumlah Saldo</span>
                <p className="tabular-nums mt-1.5 font-mono text-lg font-semibold text-[#3B82F6]">
                  {showBalance
                    ? formatIDR(latestMonthly?.balance ?? totalAssets)
                    : "Rp ••••••"}
                </p>
              </div>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#3B82F6]/25 bg-[#3B82F6]/12 text-[#3B82F6]">
                <Wallet className="h-4 w-4" strokeWidth={1.6} />
              </span>
            </div>

            {loadingMeta ? (
              <div className="h-44 animate-pulse rounded-lg bg-[var(--color-nested)]" />
            ) : (
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={monthlyTrends}
                    margin={{ top: 6, right: 4, left: -14, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient
                        id="gradBalance"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor={chartColors.balance}
                          stopOpacity={0.28}
                        />
                        <stop
                          offset="100%"
                          stopColor={chartColors.balance}
                          stopOpacity={0.02}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="2 4"
                      vertical={false}
                      stroke={chartColors.grid}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{
                        fontSize: 10,
                        fill: chartColors.tick,
                        fontFamily: "var(--font-mono)",
                      }}
                      axisLine={false}
                      tickLine={false}
                      dy={4}
                    />
                    <YAxis
                      tickFormatter={(v) => formatCompactIDR(Number(v))}
                      tick={{
                        fontSize: 10,
                        fill: chartColors.tick,
                        fontFamily: "var(--font-mono)",
                      }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(value) => [
                        formatIDR(Number(value)),
                        "Total Saldo",
                      ]}
                      labelFormatter={(_label, payload) =>
                        payload?.[0]?.payload?.fullLabel ?? _label
                      }
                      contentStyle={{
                        backgroundColor: chartColors.tooltipBg,
                        borderRadius: "10px",
                        border: `1px solid ${chartColors.tooltipBorder}`,
                        fontSize: "12px",
                        fontFamily: "var(--font-mono)",
                        color: chartColors.tooltipText,
                      }}
                      labelStyle={{ color: chartColors.tick }}
                    />
                    <Area
                      type="monotone"
                      dataKey="balance"
                      stroke={chartColors.balance}
                      strokeWidth={2}
                      fill="url(#gradBalance)"
                      dot={{ r: 2.5, fill: chartColors.balance, strokeWidth: 0 }}
                      activeDot={{ r: 4, fill: chartColors.balance }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>
        </div>
      </div>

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
                <span className="tactile-label">Telemetry</span>
                <h2 className="mt-0.5 text-lg font-medium text-[var(--color-text-primary)]">
                  Arus kas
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
        <section className="tactile-card p-6 lg:col-span-4">
          <div className="mb-5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)]">
                <Layers className="h-4 w-4" strokeWidth={1.6} />
              </span>
              <div>
                <span className="tactile-label">Distribusi</span>
                <h2 className="mt-0.5 text-lg font-medium text-[var(--color-text-primary)]">
                  Per kategori
                </h2>
              </div>
            </div>

            {!selectedCategory && (
              <div className="flex rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] p-0.5 font-mono text-[11px]">
                <button
                  type="button"
                  onClick={() => setBreakdownType("EXPENSE")}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    breakdownType === "EXPENSE"
                      ? "bg-[var(--color-expense-bg)] font-semibold text-[var(--color-expense)]"
                      : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                  }`}
                >
                  Pengeluaran
                </button>
                <button
                  type="button"
                  onClick={() => setBreakdownType("INCOME")}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    breakdownType === "INCOME"
                      ? "bg-[var(--color-income-bg)] font-semibold text-[var(--color-income)]"
                      : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                  }`}
                >
                  Pemasukan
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
            <div className="space-y-4">
              {categoryBreakdown.map((item) => (
                <div key={item.id} className="space-y-2">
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

      {/* Bottom Bento: Nodes (Accounts) & Recent Feed */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Accounts */}
        <section className="tactile-card p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)]">
                <Landmark className="h-4 w-4" strokeWidth={1.6} />
              </span>
              <div>
                <span className="tactile-label">Nodes</span>
                <h2 className="mt-0.5 text-lg font-medium text-[var(--color-text-primary)]">
                  Sumber dana
                </h2>
              </div>
            </div>
            <Link
              href="/accounts"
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
                <span className="tactile-label">Stream</span>
                <h2 className="mt-0.5 text-lg font-medium text-[var(--color-text-primary)]">
                  Transaksi terbaru
                </h2>
              </div>
            </div>
            <Link
              href="/transactions"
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
                className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg bg-[#3B82F6] px-4 text-xs font-medium text-white transition-colors hover:bg-[#2563EB]"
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
                  <button
                    key={tx.id}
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
                        <p className="truncate text-sm font-medium text-[var(--color-text-primary)]">
                          {title}
                        </p>
                        <p className="truncate font-mono text-[11px] text-[var(--color-text-secondary)]">
                          {subtitle}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`tabular-nums shrink-0 font-mono text-sm font-semibold ${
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
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
