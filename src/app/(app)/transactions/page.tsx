"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAppData } from "@/components/AppShell";
import { MonthCategoryFilter } from "@/components/MonthCategoryFilter";
import {
  formatDateHeading,
  formatIDR,
  formatMonthLabel,
  getCurrentMonthISO,
  getMonthDateRange,
} from "@/lib/format";
import type {
  Transaction,
  TransactionType,
  TransactionWithRelations,
} from "@/types/database";

export default function TransactionsPage() {
  const { accounts, categories, dataVersion, openTransactionModal } =
    useAppData();

  const [month, setMonth] = useState<string>(getCurrentMonthISO());
  const [categoryId, setCategoryId] = useState<string>("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | TransactionType>("ALL");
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

      if (month !== "ALL") {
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
  }, [month, categoryId, typeFilter, dataVersion]);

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
  }, [rawTransactions, accountMap, categoryMap, search]);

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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs text-[#737373]">
            {formatMonthLabel(month)}
          </p>
          <h1 className="mt-1 text-[28px] font-medium leading-[1.15] text-[#171717]">
            Transaksi
          </h1>
        </div>
        <button
          type="button"
          onClick={() => openTransactionModal(null)}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-[#047857] px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#065f46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]/40 focus-visible:ring-offset-2"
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

      {/* Filter Tipe + Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1 rounded-lg border border-black/[0.08] bg-[#f4f4f5] p-1">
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
              className={`h-8 rounded-md px-3 text-xs transition-colors duration-150 ${
                typeFilter === item.value
                  ? "bg-white font-medium text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
                  : "text-[#525252] hover:text-[#171717]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373]"
            strokeWidth={1.5}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari transaksi"
            className="h-9 w-full rounded-lg border border-black/[0.08] bg-white pl-9 pr-3 text-sm text-[#171717] placeholder:text-[#737373] outline-none transition-colors focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
          />
        </div>
      </div>

      {/* Ringkasan Periode */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-xl border border-black/[0.08] bg-white p-4">
          <p className="text-xs text-[#737373]">Pemasukan</p>
          <p className="tabular-nums mt-2 text-base font-medium text-[#15803d] sm:text-xl">
            +{formatIDR(totals.income)}
          </p>
        </div>
        <div className="rounded-xl border border-black/[0.08] bg-white p-4">
          <p className="text-xs text-[#737373]">Pengeluaran</p>
          <p className="tabular-nums mt-2 text-base font-medium text-[#dc2626] sm:text-xl">
            -{formatIDR(totals.expense)}
          </p>
        </div>
        <div className="rounded-xl border border-black/[0.08] bg-white p-4">
          <p className="text-xs text-[#737373]">Selisih</p>
          <p
            className={`tabular-nums mt-2 text-base font-medium sm:text-xl ${
              totals.net >= 0 ? "text-[#171717]" : "text-[#dc2626]"
            }`}
          >
            {totals.net > 0 ? "+" : ""}
            {formatIDR(totals.net)}
          </p>
        </div>
      </div>

      {/* Daftar Transaksi Dikelompokkan per Tanggal */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-16 animate-pulse rounded-xl border border-black/[0.08] bg-white"
            />
          ))}
        </div>
      ) : groupedByDate.length === 0 ? (
        <div className="rounded-xl border border-dashed border-black/[0.12] bg-white p-10 text-center">
          <p className="text-sm font-medium text-[#171717]">
            Belum ada transaksi untuk filter ini
          </p>
          <p className="mt-1 text-xs text-[#737373]">
            Ubah filter bulan atau catat transaksi baru
          </p>
          <button
            type="button"
            onClick={() => openTransactionModal(null)}
            className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-[#047857] px-4 text-sm font-medium text-white transition-colors hover:bg-[#065f46]"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            Catat transaksi
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByDate.map((group) => (
            <section
              key={group.date}
              className="overflow-hidden rounded-xl border border-black/[0.08] bg-white"
            >
              <div className="flex h-10 items-center justify-between border-b border-black/[0.06] bg-[#fafafa] px-4">
                <span className="text-xs font-medium text-[#525252]">
                  {formatDateHeading(group.date)}
                </span>
                <span
                  className={`tabular-nums font-mono text-xs ${
                    group.dayNet > 0
                      ? "text-[#15803d]"
                      : group.dayNet < 0
                        ? "text-[#dc2626]"
                        : "text-[#737373]"
                  }`}
                >
                  {group.dayNet > 0 ? "+" : ""}
                  {formatIDR(group.dayNet)}
                </span>
              </div>

              <div className="divide-y divide-black/[0.06]">
                {group.items.map((tx) => {
                  const isTransfer = tx.type === "TRANSFER";
                  const isIncome = tx.type === "INCOME";
                  const dotColor = isTransfer
                    ? "#737373"
                    : tx.category?.color ?? "#737373";
                  const title = isTransfer
                    ? `Transfer ke ${tx.to_account?.name ?? "Akun"}`
                    : tx.category?.name ?? "Tanpa kategori";

                  return (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => openTransactionModal(tx)}
                      className="flex min-h-14 w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors duration-150 hover:bg-[#f4f4f5]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#047857]/40"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: dotColor }}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#171717]">
                            {title}
                          </p>
                          <p className="truncate text-xs text-[#737373]">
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
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
