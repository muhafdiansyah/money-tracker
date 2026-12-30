"use client";

import { useMemo, useState } from "react";
import {
  LineChart,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { BalanceToggle } from "@/components/ui/BalanceToggle";
import { CountUpIDR } from "@/components/ui/CountUpIDR";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAppData } from "@/components/AppShell";
import { useTheme } from "@/components/ThemeProvider";
import { computeMonthlyTrends, getMonthsSpan } from "@/lib/finance";
import {
  formatCompactIDR,
  formatIDR,
  getCurrentMonthISO,
} from "@/lib/format";

type RangeOption = 3 | 6 | 12 | 24 | 36 | "ALL";

const RANGE_OPTIONS: { value: RangeOption; label: string }[] = [
  { value: 3, label: "3 Bulan" },
  { value: 6, label: "6 Bulan" },
  { value: 12, label: "1 Tahun" },
  { value: 24, label: "2 Tahun" },
  { value: 36, label: "3 Tahun" },
  { value: "ALL", label: "Semua" },
];

export default function TrendsPage() {
  const {
    accounts,
    allTransactions,
    loadingMeta,
    showBalance,
    toggleShowBalance,
  } = useAppData();
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [range, setRange] = useState<RangeOption>(12);
  const [includeIncidental, setIncludeIncidental] = useState(false);
  const [chartAnimPhase, setChartAnimPhase] = useState(0);

  function handleRangeChange(next: RangeOption) {
    if (next === range) return;
    setRange(next);
    setChartAnimPhase((p) => p + 1);
  }

  function handleIncidentalChange(checked: boolean) {
    setIncludeIncidental(checked);
    setChartAnimPhase((p) => p + 1);
  }

  const chartCardAnim =
    chartAnimPhase % 2 === 0 ? "animate-card-in" : "animate-card-in-alt";

  const chartColors = useMemo(
    () => ({
      income: isDark ? "#22c55e" : "#16a34a",
      expense: isDark ? "#ef4444" : "#dc2626",
      balance: isDark ? "#3b82f6" : "#2563eb",
      grid: isDark ? "rgba(122,124,130,0.18)" : "rgba(15,23,42,0.08)",
      tick: isDark ? "#A1A1AA" : "#64748b",
      tooltipBg: isDark ? "#0b1120" : "#ffffff",
      tooltipBorder: isDark ? "rgba(122,124,130,0.35)" : "rgba(15,23,42,0.12)",
      tooltipText: isDark ? "#FFFFFF" : "#0f172a",
    }),
    [isDark]
  );

  const anchorMonth = getCurrentMonthISO();

  const monthlyTrends = useMemo(() => {
    const monthsCount =
      range === "ALL" ? getMonthsSpan(allTransactions, anchorMonth) : range;
    return computeMonthlyTrends(
      accounts,
      allTransactions,
      anchorMonth,
      monthsCount
    );
  }, [accounts, allTransactions, anchorMonth, range]);

  const summary = useMemo(() => {
    const count = Math.max(1, monthlyTrends.length);
    const totalIncome = monthlyTrends.reduce((s, m) => s + m.income, 0);
    const totalExpense = monthlyTrends.reduce(
      (s, m) => s + (includeIncidental ? m.expense : m.routineExpense),
      0
    );
    const totalIncidental = monthlyTrends.reduce(
      (s, m) => s + m.incidentalExpense,
      0
    );
    const latestBalance =
      monthlyTrends[monthlyTrends.length - 1]?.balance ?? 0;

    return {
      totalIncome,
      totalExpense,
      totalIncidental,
      avgIncome: Math.round(totalIncome / count),
      avgExpense: Math.round(totalExpense / count),
      latestBalance,
    };
  }, [monthlyTrends, includeIncidental]);

  const expenseDataKey = includeIncidental ? "expense" : "routineExpense";

  return (
    <div className="animate-tactile-in space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[32px] font-medium leading-[1.08] tracking-tight text-[var(--color-text-primary)]">
            Tren Keuangan
          </h1>
        </div>
      </div>

      {/* Filter Rentang Waktu & Mode Insidental */}
      <div className="tactile-card flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative grid grid-cols-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] p-1 font-mono text-[11px] sm:grid-cols-6">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1 left-1 top-1 hidden w-[calc(16.666%-1.33px)] rounded-md bg-[#3B82F6]/15 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] sm:block"
            style={{
              transform: `translateX(${Math.max(0, RANGE_OPTIONS.findIndex((o) => o.value === range)) * 100}%)`,
            }}
          />
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => handleRangeChange(opt.value)}
              className={`relative z-10 h-10 rounded-md px-3 font-semibold transition-colors duration-200 sm:h-8 ${
                range === opt.value
                  ? "bg-[#3B82F6]/15 text-[#3B82F6] sm:bg-transparent"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2.5 px-2 text-xs font-medium text-[var(--color-text-secondary)]">
          <input
            type="checkbox"
            checked={includeIncidental}
            onChange={(e) => handleIncidentalChange(e.target.checked)}
            className="h-4 w-4 rounded border-[var(--color-border)] accent-[#f59e0b]"
          />
          <span>Sertakan pengeluaran insidental</span>
        </label>
      </div>

      {/* Unified Summary Cards (muat ulang ringan saat ganti filter; grafik tetap mounted agar Recharts transisi halus) */}
      <div
        key={`${range}-${includeIncidental}`}
        className="animate-field-in grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        <div
          className="animate-card-in tactile-card min-w-0 p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[#3B82F6]/45"
          style={{ animationDelay: "0ms" }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="tactile-label truncate">Saldo Akhir</span>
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
            <CountUpIDR value={summary.latestBalance} masked={!showBalance} />
          </p>
          <p className="mt-2 truncate font-mono text-xs text-[var(--color-text-secondary)]">
            Rentang {monthlyTrends.length} bulan
          </p>
        </div>

        <div
          className="animate-card-in tactile-card min-w-0 p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[var(--color-income-border)]"
          style={{ animationDelay: "50ms" }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="tactile-label truncate">Rata-rata Pemasukan</span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--color-income-border)] bg-[var(--color-income-bg)] text-[var(--color-income)]">
              <TrendingUp className="h-4 w-4" strokeWidth={1.6} />
            </span>
          </div>
          <p className="tabular-nums mt-4 break-words font-mono text-lg font-semibold leading-tight tracking-tight text-[var(--color-income)] sm:text-xl 2xl:text-2xl">
            <CountUpIDR value={summary.avgIncome} />
          </p>
          <p className="mt-2 truncate font-mono text-xs text-[var(--color-text-secondary)]">
            Total {formatIDR(summary.totalIncome)}
          </p>
        </div>

        <div
          className="animate-card-in tactile-card min-w-0 p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[var(--color-expense-border)]"
          style={{ animationDelay: "100ms" }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="tactile-label truncate">Rata-rata Pengeluaran</span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] text-[var(--color-expense)]">
              <TrendingDown className="h-4 w-4" strokeWidth={1.6} />
            </span>
          </div>
          <p className="tabular-nums mt-4 break-words font-mono text-lg font-semibold leading-tight tracking-tight text-[var(--color-expense)] sm:text-xl 2xl:text-2xl">
            <CountUpIDR value={summary.avgExpense} />
          </p>
          <p className="mt-2 truncate font-mono text-xs text-[var(--color-text-secondary)]">
            {includeIncidental
              ? "Termasuk pengeluaran khusus"
              : summary.totalIncidental > 0
                ? `Diluar insidental (${formatIDR(summary.totalIncidental)})`
                : "Hanya pengeluaran rutin"}
          </p>
        </div>
      </div>

      {/* Grafik 1: Tren Pengeluaran */}
      <section
        className={`${chartCardAnim} tactile-card p-6`}
        style={{ animationDelay: "120ms" }}
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] text-[var(--color-expense)]">
              <TrendingDown className="h-4 w-4" strokeWidth={1.6} />
            </span>
            <div>
              <h2 className="text-base font-medium text-[var(--color-text-primary)]">
                Tren Pengeluaran
              </h2>
              <p className="font-mono text-xs text-[var(--color-text-secondary)]">
                {includeIncidental
                  ? "Rutin + pengeluaran khusus (insidental)"
                  : "Pengeluaran rutin bulanan (tanpa insidental)"}
              </p>
            </div>
          </div>
          <span className="tabular-nums font-mono text-sm font-semibold text-[var(--color-expense)]">
            {formatIDR(summary.totalExpense)}
          </span>
        </div>

        {loadingMeta ? (
          <div className="h-64 animate-pulse rounded-lg bg-[var(--color-nested)]" />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={monthlyTrends}
                margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="trExpense" x1="0" y1="0" x2="0" y2="1">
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
                    fontSize: 11,
                    fill: chartColors.tick,
                    fontFamily: "var(--font-mono)",
                  }}
                  axisLine={false}
                  tickLine={false}
                  dy={6}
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
                  formatter={(value) => [
                    formatIDR(Number(value)),
                    includeIncidental
                      ? "Total Pengeluaran"
                      : "Pengeluaran Rutin",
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
                  dataKey={expenseDataKey}
                  stroke={chartColors.expense}
                  strokeWidth={2}
                  fill="url(#trExpense)"
                  dot={{ r: 3, fill: chartColors.expense, strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: chartColors.expense }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Grafik 2: Tren Pemasukan */}
      <section
        className={`${chartCardAnim} tactile-card p-6`}
        style={{ animationDelay: "180ms" }}
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--color-income-border)] bg-[var(--color-income-bg)] text-[var(--color-income)]">
              <TrendingUp className="h-4 w-4" strokeWidth={1.6} />
            </span>
            <div>
              <h2 className="text-base font-medium text-[var(--color-text-primary)]">
                Tren Pemasukan
              </h2>
              <p className="font-mono text-xs text-[var(--color-text-secondary)]">
                Total pemasukan per bulan
              </p>
            </div>
          </div>
          <span className="tabular-nums font-mono text-sm font-semibold text-[var(--color-income)]">
            {formatIDR(summary.totalIncome)}
          </span>
        </div>

        {loadingMeta ? (
          <div className="h-64 animate-pulse rounded-lg bg-[var(--color-nested)]" />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={monthlyTrends}
                margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="trIncome" x1="0" y1="0" x2="0" y2="1">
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
                    fontSize: 11,
                    fill: chartColors.tick,
                    fontFamily: "var(--font-mono)",
                  }}
                  axisLine={false}
                  tickLine={false}
                  dy={6}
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
                  fill="url(#trIncome)"
                  dot={{ r: 3, fill: chartColors.income, strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: chartColors.income }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Grafik 3: Tren Jumlah Saldo */}
      <section
        className={`${chartCardAnim} tactile-card p-6`}
        style={{ animationDelay: "240ms" }}
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#3B82F6]/25 bg-[#3B82F6]/12 text-[#3B82F6]">
              <Wallet className="h-4 w-4" strokeWidth={1.6} />
            </span>
            <div>
              <h2 className="text-base font-medium text-[var(--color-text-primary)]">
                Tren Jumlah Saldo
              </h2>
              <p className="font-mono text-xs text-[var(--color-text-secondary)]">
                Saldo kumulatif akhir bulan seluruh sumber dana aktif
              </p>
            </div>
          </div>
          <span className="tabular-nums font-mono text-sm font-semibold text-[#3B82F6]">
            {showBalance ? formatIDR(summary.latestBalance) : "Rp ••••••"}
          </span>
        </div>

        {loadingMeta ? (
          <div className="h-64 animate-pulse rounded-lg bg-[var(--color-nested)]" />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={monthlyTrends}
                margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="trBalance" x1="0" y1="0" x2="0" y2="1">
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
                    fontSize: 11,
                    fill: chartColors.tick,
                    fontFamily: "var(--font-mono)",
                  }}
                  axisLine={false}
                  tickLine={false}
                  dy={6}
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
                  formatter={(value) => [
                    showBalance ? formatIDR(Number(value)) : "Rp ••••••",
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
                  fill="url(#trBalance)"
                  dot={{ r: 3, fill: chartColors.balance, strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: chartColors.balance }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}
