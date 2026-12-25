"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  PiggyBank,
  Plus,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { createClient } from "@/lib/supabase/client";
import { useAppData } from "@/components/AppShell";
import { MonthCategoryFilter } from "@/components/MonthCategoryFilter";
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
  type CategoryType,
  type Transaction,
  type TransactionWithRelations,
} from "@/types/database";

export default function DashboardPage() {
  const { accounts, categories, dataVersion, openTransactionModal } =
    useAppData();

  const [month, setMonth] = useState<string>(getCurrentMonthISO());
  const [categoryId, setCategoryId] = useState<string>("");
  const [breakdownType, setBreakdownType] = useState<CategoryType>("EXPENSE");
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

  // Jika user memilih filter kategori spesifik, selaraskan tab breakdown secara otomatis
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

  // Data grafik komposisi per kategori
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
          name: tx.category?.name ?? "Tanpa Kategori",
          color: tx.category?.color ?? "#94a3b8",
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

  // Data grafik tren (per tanggal saat filter bulan aktif, per bulan saat "Semua Bulan")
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

  const recentTransactions = useMemo(
    () => transactions.slice(0, 6),
    [transactions]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Dashboard Keuangan
          </h1>
          <p className="text-sm text-slate-500">
            Ringkasan arus kas, kategori, dan saldo seluruh sumber dana Anda.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openTransactionModal(null)}
          className="hidden items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.98] sm:inline-flex"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          Catat Transaksi
        </button>
      </div>

      {/* Filter Bulan & Kategori */}
      <MonthCategoryFilter
        month={month}
        onMonthChange={setMonth}
        categoryId={categoryId}
        onCategoryChange={setCategoryId}
        categories={categories}
      />

      {/* 4 Kartu KPI */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="col-span-2 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 p-5 text-white shadow-md shadow-emerald-900/10 sm:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-100">
              Total Saldo Aktif
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="tabular-nums mt-3 text-2xl font-extrabold tracking-tight">
            {formatIDR(totalAssets)}
          </p>
          <p className="mt-1 text-xs text-emerald-100">
            Dari {activeAccounts.length} sumber dana
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Pemasukan
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p className="tabular-nums mt-3 text-lg font-extrabold text-emerald-600 sm:text-2xl">
            {formatIDR(kpi.income)}
          </p>
          <p className="mt-1 truncate text-xs text-slate-400">
            {formatMonthLabel(month)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Pengeluaran
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <TrendingDown className="h-4 w-4" />
            </span>
          </div>
          <p className="tabular-nums mt-3 text-lg font-extrabold text-rose-600 sm:text-2xl">
            {formatIDR(kpi.expense)}
          </p>
          <p className="mt-1 truncate text-xs text-slate-400">
            {formatMonthLabel(month)}
          </p>
        </div>

        <div className="col-span-2 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:col-span-1 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Arus Kas Bersih
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <PiggyBank className="h-4 w-4" />
            </span>
          </div>
          <p
            className={`tabular-nums mt-3 text-xl font-extrabold sm:text-2xl ${
              kpi.net >= 0 ? "text-slate-900" : "text-rose-600"
            }`}
          >
            {kpi.net > 0 ? "+" : ""}
            {formatIDR(kpi.net)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {kpi.savingsRate !== null
              ? `Rasio tabungan: ${kpi.savingsRate}%`
              : "Belum ada pemasukan"}
          </p>
        </div>
      </div>

      {/* Grafik Tren & Komposisi Kategori */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Grafik Tren Arus Kas */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Tren Arus Kas
              </h2>
              <p className="text-xs text-slate-500">
                Perbandingan pemasukan &amp; pengeluaran (
                {formatMonthLabel(month)})
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                Masuk
              </span>
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                Keluar
              </span>
            </div>
          </div>

          {loading ? (
            <div className="h-64 animate-pulse rounded-xl bg-slate-100" />
          ) : trendData.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 text-center">
              <p className="text-sm font-semibold text-slate-600">
                Belum ada data arus kas
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Catat pemasukan atau pengeluaran untuk melihat grafik tren.
              </p>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={trendData}
                  margin={{ top: 8, right: 4, left: -12, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#e2e8f0"
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => formatCompactIDR(Number(v))}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value, name) => [
                      formatIDR(Number(value)),
                      name === "income" ? "Pemasukan" : "Pengeluaran",
                    ]}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #e2e8f0",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="income"
                    fill="#10b981"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                  />
                  <Bar
                    dataKey="expense"
                    fill="#f43f5e"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Grafik Komposisi Kategori */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Per Kategori
              </h2>
              <p className="text-xs text-slate-500">
                Distribusi{" "}
                {effectiveBreakdownType === "EXPENSE"
                  ? "pengeluaran"
                  : "pemasukan"}
              </p>
            </div>

            {!selectedCategory && (
              <div className="flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setBreakdownType("EXPENSE")}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    breakdownType === "EXPENSE"
                      ? "bg-white text-rose-600 shadow-xs"
                      : "text-slate-500"
                  }`}
                >
                  Keluar
                </button>
                <button
                  type="button"
                  onClick={() => setBreakdownType("INCOME")}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    breakdownType === "INCOME"
                      ? "bg-white text-emerald-600 shadow-xs"
                      : "text-slate-500"
                  }`}
                >
                  Masuk
                </button>
              </div>
            )}
          </div>

          {loading ? (
            <div className="h-64 animate-pulse rounded-xl bg-slate-100" />
          ) : categoryBreakdown.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 text-center">
              <p className="text-sm font-semibold text-slate-600">
                Belum ada data kategori
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Ubah filter bulan atau tambahkan transaksi baru.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown}
                      dataKey="total"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={74}
                      paddingAngle={2}
                    >
                      {categoryBreakdown.map((entry) => (
                        <Cell key={entry.id} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => formatIDR(Number(value))}
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #e2e8f0",
                        fontSize: "12px",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="max-h-44 space-y-2.5 overflow-y-auto pr-1">
                {categoryBreakdown.map((item) => (
                  <div key={item.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate font-semibold text-slate-700">
                          {item.name}
                        </span>
                      </div>
                      <span className="tabular-nums shrink-0 font-bold text-slate-900">
                        {formatIDR(item.total)}{" "}
                        <span className="font-medium text-slate-400">
                          ({item.percent}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${item.percent}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Ringkasan Sumber Dana & Transaksi Terbaru */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Ringkasan Sumber Dana */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Sumber Dana</h2>
            <Link
              href="/accounts"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
            >
              Kelola
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {activeAccounts.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">
              Belum ada sumber dana aktif.
            </p>
          ) : (
            <div className="space-y-2.5">
              {activeAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                      style={{
                        backgroundColor: `${acc.color}18`,
                        color: acc.color,
                      }}
                    >
                      <DynamicIcon name={acc.icon} className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {acc.name}
                      </p>
                      <p className="text-[11px] font-medium text-slate-400">
                        {ACCOUNT_TYPE_LABELS[acc.type]}
                      </p>
                    </div>
                  </div>
                  <p
                    className={`tabular-nums shrink-0 text-sm font-extrabold ${
                      acc.current_balance < 0
                        ? "text-rose-600"
                        : "text-slate-900"
                    }`}
                  >
                    {formatIDR(acc.current_balance)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Transaksi Terbaru */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Transaksi Terbaru
            </h2>
            <Link
              href="/transactions"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
            >
              Lihat Semua
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-14 animate-pulse rounded-xl bg-slate-100"
                />
              ))}
            </div>
          ) : recentTransactions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <p className="text-sm font-semibold text-slate-600">
                Belum ada transaksi pada periode ini
              </p>
              <button
                type="button"
                onClick={() => openTransactionModal(null)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Catat Sekarang
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentTransactions.map((tx) => {
                const isTransfer = tx.type === "TRANSFER";
                const isIncome = tx.type === "INCOME";
                const color = isTransfer
                  ? "#4f46e5"
                  : tx.category?.color ?? "#64748b";
                const label = isTransfer
                  ? `Transfer → ${tx.to_account?.name ?? "Akun"}`
                  : tx.category?.name ?? "Tanpa Kategori";

                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => openTransactionModal(tx)}
                    className="flex w-full items-center justify-between gap-3 py-3 text-left transition hover:bg-slate-50/80"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                        style={{
                          backgroundColor: `${color}18`,
                          color,
                        }}
                      >
                        {isTransfer ? (
                          <ArrowLeftRight className="h-4 w-4" />
                        ) : (
                          <DynamicIcon
                            name={tx.category?.icon ?? "tag"}
                            className="h-4 w-4"
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {label}
                        </p>
                        <p className="truncate text-xs text-slate-400">
                          {formatShortDate(tx.date)} •{" "}
                          {tx.account?.name ?? "Sumber Dana"}
                          {tx.note ? ` • ${tx.note}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <span
                        className={`tabular-nums text-sm font-extrabold ${
                          isIncome
                            ? "text-emerald-600"
                            : isTransfer
                              ? "text-indigo-600"
                              : "text-rose-600"
                        }`}
                      >
                        {isIncome ? "+" : isTransfer ? "" : "-"}
                        {formatIDR(tx.amount)}
                      </span>
                      {isIncome ? (
                        <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-500" />
                      ) : isTransfer ? (
                        <ArrowLeftRight className="h-3.5 w-3.5 text-indigo-400" />
                      ) : (
                        <ArrowUpRight className="h-3.5 w-3.5 text-rose-400" />
                      )}
                    </div>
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
