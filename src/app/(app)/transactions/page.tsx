"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowLeftRight,
  Plus,
  Search,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAppData } from "@/components/AppShell";
import {
  MonthCategoryFilter,
  type DateFilterMode,
} from "@/components/MonthCategoryFilter";
import { CountUpIDR } from "@/components/ui/CountUpIDR";
import {
  formatDateHeading,
  formatDateRangeLabel,
  formatIDR,
  formatMonthLabel,
  getCurrentMonthISO,
  getMonthDateRange,
} from "@/lib/format";
import { DynamicIcon } from "@/lib/icons";
import type {
  Transaction,
  TransactionType,
  TransactionWithRelations,
} from "@/types/database";

export default function TransactionsPage() {
  const { accounts, categories, dataVersion, openTransactionModal } =
    useAppData();

  const initialRange = getMonthDateRange(getCurrentMonthISO());
  const [dateMode, setDateMode] = useState<DateFilterMode>("MONTH");
  const [month, setMonth] = useState<string>(getCurrentMonthISO());
  const [startDate, setStartDate] = useState<string>(initialRange.start);
  const [endDate, setEndDate] = useState<string>(initialRange.end);
  const [categoryId, setCategoryId] = useState<string>("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | TransactionType>("ALL");
  const [incidentalFilter, setIncidentalFilter] = useState<
    "ALL" | "ROUTINE" | "INCIDENTAL"
  >("ALL");
  const [search, setSearch] = useState("");
  const [rawTransactions, setRawTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function fetchTransactions() {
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

      if (typeFilter !== "ALL") {
        query = query.eq("type", typeFilter);
      }

      const { data } = await query;
      if (!cancelled) {
        setRawTransactions((data ?? []) as Transaction[]);
        setLoading(false);
      }
    }

    fetchTransactions();
    return () => {
      cancelled = true;
    };
  }, [dateMode, month, startDate, endDate, categoryId, typeFilter, dataVersion]);

  const periodLabel =
    dateMode === "RANGE"
      ? formatDateRangeLabel(startDate, endDate)
      : formatMonthLabel(month);

  const accountMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts]
  );
  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const transactions = useMemo<TransactionWithRelations[]>(() => {
    const q = search.trim().toLowerCase();
    return rawTransactions
      .map((tx) => ({
        ...tx,
        amount: Number(tx.amount),
        account: accountMap.get(tx.account_id) ?? null,
        to_account: tx.to_account_id
          ? accountMap.get(tx.to_account_id) ?? null
          : null,
        category: tx.category_id ? categoryMap.get(tx.category_id) ?? null : null,
      }))
      .filter((tx) => {
        if (incidentalFilter === "ROUTINE" && tx.is_incidental) return false;
        if (incidentalFilter === "INCIDENTAL" && !tx.is_incidental) return false;
        if (!q) return true;
        const haystack = [
          tx.note,
          tx.category?.name ?? "",
          tx.account?.name ?? "",
          tx.to_account?.name ?? "",
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      });
  }, [rawTransactions, accountMap, categoryMap, search, incidentalFilter]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of transactions) {
      if (tx.type === "INCOME") income += tx.amount;
      else if (tx.type === "EXPENSE") expense += tx.amount;
    }
    return { income, expense, net: income - expense };
  }, [transactions]);

  const groupedByDate = useMemo(() => {
    const groups = new Map<
      string,
      { date: string; items: TransactionWithRelations[]; dayNet: number }
    >();

    for (const tx of transactions) {
      const existing = groups.get(tx.date);
      const delta =
        tx.type === "INCOME"
          ? tx.amount
          : tx.type === "EXPENSE"
            ? -tx.amount
            : 0;

      if (existing) {
        existing.items.push(tx);
        existing.dayNet += delta;
      } else {
        groups.set(tx.date, {
          date: tx.date,
          items: [tx],
          dayNet: delta,
        });
      }
    }

    return Array.from(groups.values());
  }, [transactions]);

  return (
    <div className="animate-tactile-in space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-nested)] px-3 py-1 font-mono text-[11px] font-semibold text-[var(--color-text-secondary)]">
            <span>{periodLabel}</span>
            <span className="opacity-50">/</span>
            <span className="text-[#3B82F6]">TXN</span>
          </div>
          <h1 className="text-[32px] font-medium leading-[1.08] tracking-tight text-[var(--color-text-primary)]">
            Transaksi
          </h1>
        </div>
        <button
          type="button"
          onClick={() => openTransactionModal(null)}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#3B82F6] px-4 text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_18px_-6px_rgba(59,130,246,0.55)] transition-[background-color,transform] duration-150 hover:bg-[#2563EB] active:translate-y-px"
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          Catat Transaksi
        </button>
      </div>

      {/* Filter Bulan / Rentang & Kategori */}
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

      {/* Filter Tipe + Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] p-1 font-mono text-[11px]">
            {(
              [
                { value: "ALL", label: "Semua" },
                { value: "EXPENSE", label: "Pengeluaran" },
                { value: "INCOME", label: "Pemasukan" },
                { value: "TRANSFER", label: "Transfer" },
              ] as const
            ).map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setTypeFilter(item.value)}
                className={`h-8 rounded-md px-3.5 font-semibold transition-colors ${
                  typeFilter === item.value
                    ? item.value === "EXPENSE"
                      ? "bg-[var(--color-expense-bg)] text-[var(--color-expense)]"
                      : item.value === "INCOME"
                        ? "bg-[var(--color-income-bg)] text-[var(--color-income)]"
                        : "bg-[#3B82F6]/15 text-[#3B82F6]"
                    : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] p-1 font-mono text-[11px]">
            {(
              [
                { value: "ALL", label: "Semua Sifat" },
                { value: "ROUTINE", label: "Rutin" },
                { value: "INCIDENTAL", label: "Insidental" },
              ] as const
            ).map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setIncidentalFilter(item.value)}
                className={`h-8 rounded-md px-2.5 font-semibold transition-colors ${
                  incidentalFilter === item.value
                    ? item.value === "INCIDENTAL"
                      ? "bg-amber-500/15 text-amber-500"
                      : "bg-[#3B82F6]/15 text-[#3B82F6]"
                    : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative sm:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
            strokeWidth={1.6}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari keterangan, kategori..."
            className="tactile-input h-10 w-full pl-9 pr-3 text-sm"
          />
        </div>
      </div>

      {/* Unified Summary Cards — matching Dashboard */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div
          className="animate-card-in tactile-card p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[var(--color-income-border)] sm:p-6"
          style={{ animationDelay: "0ms" }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="tactile-label">Pemasukan</span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--color-income-border)] bg-[var(--color-income-bg)] text-[var(--color-income)]">
              <TrendingUp className="h-4 w-4" strokeWidth={1.6} />
            </span>
          </div>
          <p className="tabular-nums mt-4 break-words font-mono text-lg font-semibold leading-tight tracking-tight text-[var(--color-income)] sm:text-xl 2xl:text-2xl">
            <CountUpIDR value={totals.income} />
          </p>
        </div>

        <div
          className="animate-card-in tactile-card p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[var(--color-expense-border)] sm:p-6"
          style={{ animationDelay: "50ms" }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="tactile-label">Pengeluaran</span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] text-[var(--color-expense)]">
              <TrendingDown className="h-4 w-4" strokeWidth={1.6} />
            </span>
          </div>
          <p className="tabular-nums mt-4 break-words font-mono text-lg font-semibold leading-tight tracking-tight text-[var(--color-expense)] sm:text-xl 2xl:text-2xl">
            <CountUpIDR value={totals.expense} />
          </p>
        </div>

        <div
          className="animate-card-in tactile-card p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[var(--color-border-strong)] sm:p-6"
          style={{ animationDelay: "100ms" }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="tactile-label">Selisih</span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-primary)]">
              <Activity className="h-4 w-4" strokeWidth={1.6} />
            </span>
          </div>
          <p
            className={`tabular-nums mt-4 break-words font-mono text-lg font-semibold leading-tight tracking-tight sm:text-xl 2xl:text-2xl ${
              totals.net >= 0
                ? "text-[var(--color-text-primary)]"
                : "text-[var(--color-expense)]"
            }`}
          >
            <CountUpIDR value={totals.net} showPlus />
          </p>
        </div>
      </div>

      {/* Daftar Transaksi Dikelompokkan per Tanggal */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="tactile-card h-16 animate-pulse" />
          ))}
        </div>
      ) : groupedByDate.length === 0 ? (
        <div className="tactile-card border-dashed p-10 text-center">
          <p className="text-sm font-medium text-[var(--color-text-primary)]">
            Belum ada transaksi untuk filter ini
          </p>
          <p className="mt-1 font-mono text-xs text-[var(--color-text-secondary)]">
            Ubah filter bulan atau catat transaksi baru
          </p>
          <button
            type="button"
            onClick={() => openTransactionModal(null)}
            className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-[#3B82F6] px-4 text-sm font-medium text-white hover:bg-[#2563EB]"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            Catat Transaksi
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByDate.map((group) => (
            <section key={group.date} className="tactile-card overflow-hidden">
              <div className="flex h-10 items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-nested)] px-4">
                <span className="font-mono text-xs font-semibold text-[var(--color-text-secondary)]">
                  {formatDateHeading(group.date)}
                </span>
                <span
                  className={`tabular-nums font-mono text-xs font-semibold ${
                    group.dayNet > 0
                      ? "text-[var(--color-income)]"
                      : group.dayNet < 0
                        ? "text-[var(--color-expense)]"
                        : "text-[var(--color-text-secondary)]"
                  }`}
                >
                  {group.dayNet > 0 ? "+" : ""}
                  {formatIDR(group.dayNet)}
                </span>
              </div>

              <div className="divide-y divide-[var(--color-border)]">
                {group.items.map((tx) => {
                  const isTransfer = tx.type === "TRANSFER";
                  const isIncome = tx.type === "INCOME";
                  const noteText = tx.note?.trim();
                  const categoryName = tx.category?.name ?? "Tanpa kategori";
                  const catColor = tx.category?.color ?? "#64748b";
                  const title = isTransfer
                    ? noteText || `Transfer → ${tx.to_account?.name ?? "Akun"}`
                    : noteText || categoryName;
                  const subtitle = isTransfer
                    ? `${tx.account?.name ?? "Sumber dana"} → ${tx.to_account?.name ?? "Tujuan"}`
                    : `${categoryName} · ${tx.account?.name ?? "Sumber dana"}`;

                  return (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => openTransactionModal(tx)}
                      className="flex min-h-14 w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-[var(--color-nested-hover)]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {isTransfer ? (
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-transfer-bg)] text-[var(--color-transfer)]">
                            <ArrowLeftRight
                              className="h-4 w-4"
                              strokeWidth={1.6}
                            />
                          </span>
                        ) : (
                          <span
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                            style={{
                              backgroundColor: `${catColor}1c`,
                              color: catColor,
                            }}
                          >
                            <DynamicIcon
                              name={tx.category?.icon ?? "tag"}
                              className="h-4.5 w-4.5"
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
                          </div>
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
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
