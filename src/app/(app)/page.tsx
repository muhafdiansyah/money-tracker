"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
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
import { MonthCategoryFilter } from "@/components/MonthCategoryFilter";
import {
  formatCompactIDR,
  formatIDR,
  formatMonthLabel,
  formatShortDate,
  getCurrentMonthISO,
  getMonthDateRange,
} from "@/lib/format";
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
      { id: string; name: string; color: string; total: number }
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
          color: tx.category?.color ?? "#737373",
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

  const recentTransactions = useMemo(
    () => transactions.slice(0, 7),
    [transactions]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs text-[#737373]">
            {formatMonthLabel(month)}
          </p>
          <h1 className="mt-1 text-[28px] font-medium leading-[1.15] text-[#171717]">
            Ringkasan
          </h1>
        </div>
        <button
          type="button"
          onClick={() => openTransactionModal(null)}
          className="hidden h-9 items-center justify-center gap-2 rounded-lg bg-[#047857] px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#065f46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]/40 focus-visible:ring-offset-2 sm:inline-flex"
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          Catat transaksi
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

      {/* 4 Kartu KPI — angka saja, tanpa ikon dekoratif atau gradien */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="col-span-2 rounded-xl border border-black/[0.08] bg-white p-5 sm:col-span-1">
          <p className="text-xs text-[#737373]">Total saldo aktif</p>
          <p className="tabular-nums mt-3 text-[26px] font-medium leading-none text-[#171717]">
            {formatIDR(totalAssets)}
          </p>
          <p className="mt-2 text-xs text-[#737373]">
            {activeAccounts.length} sumber dana
          </p>
        </div>

        <div className="rounded-xl border border-black/[0.08] bg-white p-5">
          <p className="text-xs text-[#737373]">Pemasukan</p>
          <p className="tabular-nums mt-3 text-[22px] font-medium leading-none text-[#15803d] sm:text-[26px]">
            {formatIDR(kpi.income)}
          </p>
          <p className="mt-2 truncate text-xs text-[#737373]">
            {formatMonthLabel(month)}
          </p>
        </div>

        <div className="rounded-xl border border-black/[0.08] bg-white p-5">
          <p className="text-xs text-[#737373]">Pengeluaran</p>
          <p className="tabular-nums mt-3 text-[22px] font-medium leading-none text-[#dc2626] sm:text-[26px]">
            {formatIDR(kpi.expense)}
          </p>
          <p className="mt-2 truncate text-xs text-[#737373]">
            {formatMonthLabel(month)}
          </p>
        </div>

        <div className="col-span-2 rounded-xl border border-black/[0.08] bg-white p-5 sm:col-span-1">
          <p className="text-xs text-[#737373]">Arus kas bersih</p>
          <p
            className={`tabular-nums mt-3 text-[22px] font-medium leading-none sm:text-[26px] ${
              kpi.net >= 0 ? "text-[#171717]" : "text-[#dc2626]"
            }`}
          >
            {kpi.net > 0 ? "+" : ""}
            {formatIDR(kpi.net)}
          </p>
          <p className="mt-2 text-xs text-[#737373]">
            {kpi.savingsRate !== null
              ? `Rasio tabungan ${kpi.savingsRate}%`
              : "Belum ada pemasukan"}
          </p>
        </div>
      </div>

      {/* Grafik Utama (Arus Kas) + Daftar Peringkat Kategori */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Main Chart */}
        <section className="rounded-xl border border-black/[0.08] bg-white p-5 lg:col-span-8">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-medium text-[#171717]">
                Arus kas
              </h2>
              <p className="mt-1 text-xs text-[#737373]">
                Pemasukan dan pengeluaran pada {formatMonthLabel(month)}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#525252]">
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-xs bg-[#047857]" />
                Masuk
              </span>
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-xs bg-[#a3a3a3]" />
                Keluar
              </span>
            </div>
          </div>

          {loading ? (
            <div className="h-[300px] animate-pulse rounded-lg bg-[#f4f4f5]" />
          ) : trendData.length === 0 ? (
            <div className="flex h-[300px] flex-col items-center justify-center rounded-lg border border-dashed border-black/[0.12] text-center">
              <p className="text-sm font-medium text-[#525252]">
                Belum ada data arus kas
              </p>
              <p className="mt-1 text-xs text-[#737373]">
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
                    strokeDasharray="2 3"
                    vertical={false}
                    stroke="rgba(23,23,23,0.08)"
                  />
                  <XAxis
                    dataKey="label"
                    tick={{
                      fontSize: 11,
                      fill: "#737373",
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
                      fill: "#737373",
                      fontFamily: "var(--font-mono)",
                    }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(23,23,23,0.03)" }}
                    formatter={(value, name) => [
                      formatIDR(Number(value)),
                      name === "income" ? "Pemasukan" : "Pengeluaran",
                    ]}
                    contentStyle={{
                      borderRadius: "8px",
                      border: "1px solid rgba(23,23,23,0.08)",
                      boxShadow: "0 8px 24px rgba(0,0,0,0.06)",
                      fontSize: "12px",
                      fontFamily: "var(--font-sans)",
                      color: "#171717",
                    }}
                  />
                  <Bar
                    dataKey="income"
                    fill="#047857"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={24}
                  />
                  <Bar
                    dataKey="expense"
                    fill="#a3a3a3"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={24}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Ranked Category Breakdown List */}
        <section className="rounded-xl border border-black/[0.08] bg-white p-5 lg:col-span-4">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-medium text-[#171717]">
                Per kategori
              </h2>
              <p className="mt-1 text-xs text-[#737373]">
                {effectiveBreakdownType === "EXPENSE"
                  ? "Pengeluaran"
                  : "Pemasukan"}
              </p>
            </div>

            {!selectedCategory && (
              <div className="flex rounded-lg border border-black/[0.08] bg-[#f4f4f5] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setBreakdownType("EXPENSE")}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    breakdownType === "EXPENSE"
                      ? "bg-white font-medium text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
                      : "text-[#737373] hover:text-[#171717]"
                  }`}
                >
                  Keluar
                </button>
                <button
                  type="button"
                  onClick={() => setBreakdownType("INCOME")}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    breakdownType === "INCOME"
                      ? "bg-white font-medium text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
                      : "text-[#737373] hover:text-[#171717]"
                  }`}
                >
                  Masuk
                </button>
              </div>
            )}
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-8 animate-pulse rounded-md bg-[#f4f4f5]"
                />
              ))}
            </div>
          ) : categoryBreakdown.length === 0 ? (
            <div className="flex h-[240px] flex-col items-center justify-center rounded-lg border border-dashed border-black/[0.12] text-center">
              <p className="text-sm font-medium text-[#525252]">
                Belum ada data
              </p>
              <p className="mt-1 text-xs text-[#737373]">
                Ubah filter atau catat transaksi baru
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {categoryBreakdown.map((item) => (
                <div key={item.id} className="space-y-2">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate text-[#171717]">
                        {item.name}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-baseline gap-2">
                      <span className="tabular-nums font-mono text-xs text-[#737373]">
                        {item.percent}%
                      </span>
                      <span className="tabular-nums text-sm font-medium text-[#171717]">
                        {formatIDR(item.total)}
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#f4f4f5]">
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

      {/* Ringkasan Sumber Dana & Transaksi Terbaru */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Sumber Dana */}
        <section className="rounded-xl border border-black/[0.08] bg-white p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[15px] font-medium text-[#171717]">
              Sumber dana
            </h2>
            <Link
              href="/accounts"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#525252] transition-colors hover:text-[#171717]"
            >
              Kelola
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>

          {activeAccounts.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#737373]">
              Belum ada sumber dana aktif
            </p>
          ) : (
            <div className="divide-y divide-black/[0.06]">
              {activeAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex h-12 items-center justify-between gap-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: acc.color }}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#171717]">
                        {acc.name}
                      </p>
                      <p className="text-xs text-[#737373]">
                        {ACCOUNT_TYPE_LABELS[acc.type]}
                      </p>
                    </div>
                  </div>
                  <p
                    className={`tabular-nums shrink-0 text-sm font-medium ${
                      acc.current_balance < 0
                        ? "text-[#dc2626]"
                        : "text-[#171717]"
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
        <section className="rounded-xl border border-black/[0.08] bg-white p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[15px] font-medium text-[#171717]">
              Transaksi terbaru
            </h2>
            <Link
              href="/transactions"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#525252] transition-colors hover:text-[#171717]"
            >
              Lihat semua
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-12 animate-pulse rounded-lg bg-[#f4f4f5]"
                />
              ))}
            </div>
          ) : recentTransactions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <p className="text-sm font-medium text-[#525252]">
                Belum ada transaksi pada periode ini
              </p>
              <button
                type="button"
                onClick={() => openTransactionModal(null)}
                className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg bg-[#047857] px-3 text-xs font-medium text-white transition-colors hover:bg-[#065f46]"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                Catat transaksi
              </button>
            </div>
          ) : (
            <div className="divide-y divide-black/[0.06]">
              {recentTransactions.map((tx) => {
                const isTransfer = tx.type === "TRANSFER";
                const isIncome = tx.type === "INCOME";
                const dotColor = isTransfer
                  ? "#737373"
                  : tx.category?.color ?? "#737373";
                const label = isTransfer
                  ? `Transfer ke ${tx.to_account?.name ?? "Akun"}`
                  : tx.category?.name ?? "Tanpa kategori";

                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => openTransactionModal(tx)}
                    className="flex h-12 w-full items-center justify-between gap-3 rounded-md px-2 text-left transition-colors duration-150 hover:bg-[#f4f4f5]/70"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: dotColor }}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#171717]">
                          {label}
                        </p>
                        <p className="truncate text-xs text-[#737373]">
                          {formatShortDate(tx.date)} —{" "}
                          {tx.account?.name ?? "Sumber dana"}
                          {tx.note ? ` — ${tx.note}` : ""}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`tabular-nums shrink-0 text-sm font-medium ${
                        isIncome
                          ? "text-[#15803d]"
                          : isTransfer
                            ? "text-[#525252]"
                            : "text-[#dc2626]"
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
