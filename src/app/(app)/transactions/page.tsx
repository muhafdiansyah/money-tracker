"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Plus,
  Search,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAppData } from "@/components/AppShell";
import { MonthCategoryFilter } from "@/components/MonthCategoryFilter";
import {
  formatDateHeading,
  formatIDR,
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
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Transaksi
          </h1>
          <p className="text-sm text-slate-500">
            Catat dan pantau seluruh pemasukan, pengeluaran, serta transfer.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openTransactionModal(null)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.98]"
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

      {/* Filter Tipe + Search */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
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
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                typeFilter === item.value
                  ? "bg-slate-900 text-white shadow-xs"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari catatan, kategori, akun..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Ringkasan Periode */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs sm:p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Pemasukan
          </p>
          <p className="tabular-nums mt-1 text-sm font-extrabold text-emerald-600 sm:text-lg">
            +{formatIDR(totals.income)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs sm:p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Pengeluaran
          </p>
          <p className="tabular-nums mt-1 text-sm font-extrabold text-rose-600 sm:text-lg">
            -{formatIDR(totals.expense)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs sm:p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Selisih
          </p>
          <p
            className={`tabular-nums mt-1 text-sm font-extrabold sm:text-lg ${
              totals.net >= 0 ? "text-slate-900" : "text-rose-600"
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
              className="h-20 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : groupedByDate.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="font-semibold text-slate-700">
            Belum ada transaksi untuk filter ini
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Klik tombol di bawah atau tombol + untuk mulai mencatat transaksi.
          </p>
          <button
            type="button"
            onClick={() => openTransactionModal(null)}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Catat Transaksi
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByDate.map((group) => (
            <section
              key={group.date}
              className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs"
            >
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
                <span className="text-xs font-bold text-slate-600">
                  {formatDateHeading(group.date)}
                </span>
                <span
                  className={`tabular-nums text-xs font-bold ${
                    group.dayNet > 0
                      ? "text-emerald-600"
                      : group.dayNet < 0
                        ? "text-rose-600"
                        : "text-slate-400"
                  }`}
                >
                  {group.dayNet > 0 ? "+" : ""}
                  {formatIDR(group.dayNet)}
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {group.items.map((tx) => {
                  const isTransfer = tx.type === "TRANSFER";
                  const isIncome = tx.type === "INCOME";
                  const badgeColor = isTransfer
                    ? "#4f46e5"
                    : tx.category?.color ?? "#64748b";
                  const title = isTransfer
                    ? `Transfer ke ${tx.to_account?.name ?? "Akun"}`
                    : tx.category?.name ?? "Tanpa Kategori";

                  return (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => openTransactionModal(tx)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-slate-50 active:bg-slate-100"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                          style={{
                            backgroundColor: `${badgeColor}18`,
                            color: badgeColor,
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
                            {title}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">
                              {tx.account?.name ?? "Sumber Dana"}
                            </span>
                            {tx.note && (
                              <span className="truncate text-slate-400">
                                • {tx.note}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span
                          className={`tabular-nums text-sm font-extrabold sm:text-base ${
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
                          <ArrowDownLeft className="hidden h-4 w-4 text-emerald-500 sm:block" />
                        ) : isTransfer ? (
                          <ArrowLeftRight className="hidden h-4 w-4 text-indigo-400 sm:block" />
                        ) : (
                          <ArrowUpRight className="hidden h-4 w-4 text-rose-400 sm:block" />
                        )}
                      </div>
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
