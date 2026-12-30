"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  CheckSquare,
  Download,
  FileSpreadsheet,
  FileText,
  Layers,
  LayoutGrid,
  Loader2,
  Plus,
  Repeat,
  Search,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAppData } from "@/components/AppShell";
import {
  exportTransactionsToPDF,
  exportTransactionsToXLSX,
} from "@/lib/export";
import {
  MonthCategoryFilter,
  type DateFilterMode,
} from "@/components/MonthCategoryFilter";
import { CountUpIDR } from "@/components/ui/CountUpIDR";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { SwipeToDeleteRow } from "@/components/ui/SwipeToDeleteRow";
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
  const {
    accounts,
    categories,
    dataVersion,
    userName,
    openTransactionModal,
    refreshAll,
    confirm,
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
  const [exportSheetOpen, setExportSheetOpen] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleting, setBulkDeleting] = useState(false);

  function toggleSelectId(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function exitSelectMode() {
    setSelectMode(false);
    setSelectedIds(new Set());
  }

  async function handleBulkDelete() {
    if (selectedIds.size === 0) return;
    const ids = Array.from(selectedIds);
    const ok = await confirm({
      title: `Hapus ${ids.length} Transaksi`,
      message: `Hapus ${ids.length} transaksi terpilih secara permanen? Saldo sumber dana terkait akan otomatis disesuaikan.`,
      confirmLabel: `Hapus ${ids.length} Transaksi`,
      cancelLabel: "Batal",
      variant: "danger",
    });
    if (!ok) return;

    setBulkDeleting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("transactions")
        .delete()
        .in("id", ids);
      if (error) {
        toast(error.message || "Gagal menghapus transaksi terpilih", "error");
        return;
      }
      toast(`${ids.length} transaksi berhasil dihapus`, "success");
      exitSelectMode();
      await refreshAll();
    } finally {
      setBulkDeleting(false);
    }
  }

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

  function handleTypeFilterChange(next: "ALL" | TransactionType) {
    setTypeFilter(next);
    if (next === "INCOME" || next === "TRANSFER") {
      setIncidentalFilter("ALL");
    }
    if (next === "TRANSFER") {
      setCategoryId("");
    } else if (next !== "ALL" && categoryId) {
      const cat = categoryMap.get(categoryId);
      if (cat && cat.type !== next) {
        setCategoryId("");
      }
    }
  }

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
        if (incidentalFilter === "ROUTINE" && tx.type === "EXPENSE" && tx.is_incidental) {
          return false;
        }
        if (incidentalFilter === "INCIDENTAL" && (tx.type !== "EXPENSE" || !tx.is_incidental)) {
          return false;
        }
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
    let transferAdminFee = 0;
    for (const tx of transactions) {
      const fee = tx.type === "INCOME" ? 0 : Math.max(0, Number(tx.admin_fee ?? 0));
      if (tx.type === "INCOME") income += tx.amount;
      else if (tx.type === "EXPENSE") expense += tx.amount + fee;
      else if (tx.type === "TRANSFER") {
        expense += fee;
        transferAdminFee += fee;
      }
    }
    return { income, expense, transferAdminFee, net: income - expense };
  }, [transactions]);

  const filterSummary = useMemo(() => {
    const parts: string[] = [];
    if (typeFilter !== "ALL") {
      parts.push(
        typeFilter === "INCOME"
          ? "Pemasukan"
          : typeFilter === "EXPENSE"
            ? "Pengeluaran"
            : "Transfer"
      );
    }
    if (incidentalFilter !== "ALL") {
      parts.push(incidentalFilter === "ROUTINE" ? "Rutin" : "Insidental");
    }
    if (categoryId) {
      parts.push(categoryMap.get(categoryId)?.name ?? "Kategori");
    }
    if (search.trim()) {
      parts.push(`Cari: "${search.trim()}"`);
    }
    return parts.length > 0 ? parts.join(", ") : "Semua transaksi";
  }, [typeFilter, incidentalFilter, categoryId, categoryMap, search]);

  function handleExport(format: "xlsx" | "pdf") {
    if (transactions.length === 0) {
      toast("Tidak ada transaksi untuk diekspor", "info");
      return;
    }
    const meta = { periodLabel, userName, filterSummary };
    try {
      if (format === "xlsx") {
        exportTransactionsToXLSX(transactions, meta);
        toast("Export Excel (.xlsx) berhasil diunduh", "success");
      } else {
        exportTransactionsToPDF(transactions, meta);
        toast("Export PDF berhasil diunduh", "success");
      }
    } catch {
      toast("Gagal mengekspor data, coba lagi", "error");
    }
  }

  const groupedByDate = useMemo(() => {
    const groups = new Map<
      string,
      { date: string; items: TransactionWithRelations[]; dayNet: number }
    >();

    for (const tx of transactions) {
      const existing = groups.get(tx.date);
      const fee = tx.type === "INCOME" ? 0 : Math.max(0, Number(tx.admin_fee ?? 0));
      const delta =
        tx.type === "INCOME"
          ? tx.amount
          : tx.type === "EXPENSE"
            ? -(tx.amount + fee)
            : -fee;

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
          <h1 className="text-[32px] font-medium leading-[1.08] tracking-tight text-[var(--color-text-primary)]">
            Transaksi
          </h1>
        </div>
        <button
          type="button"
          onClick={() => openTransactionModal(null)}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#3B82F6] px-4 text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_18px_-6px_rgba(59,130,246,0.55)] transition-[background-color,transform] duration-150 hover:bg-[#2563EB] active:scale-[0.98] sm:w-auto"
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          Catat Transaksi
        </button>
      </div>

      {/* Filter Bulan / Rentang, Kategori, Tipe & Sifat dalam satu card (Bottom Sheet di mobile) */}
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
        extraActiveFilterCount={
          (typeFilter !== "ALL" ? 1 : 0) +
          (incidentalFilter !== "ALL" ? 1 : 0)
        }
        onResetExtraFilters={() => {
          setTypeFilter("ALL");
          setIncidentalFilter("ALL");
        }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2">
          <div className="relative grid grid-cols-2 gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] p-1 font-mono text-[11px] sm:grid-cols-4 sm:gap-0 sm:p-0.5 sm:text-[10.5px]">
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute bottom-0.5 left-0.5 top-0.5 hidden w-[calc(25%-1px)] rounded-md transition-[transform,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] sm:block ${
                typeFilter === "EXPENSE"
                  ? "bg-[var(--color-expense-bg)]"
                  : typeFilter === "INCOME"
                    ? "bg-[var(--color-income-bg)]"
                    : "bg-[#3B82F6]/15"
              }`}
              style={{
                transform:
                  typeFilter === "ALL"
                    ? "translateX(0%)"
                    : typeFilter === "EXPENSE"
                      ? "translateX(100%)"
                      : typeFilter === "INCOME"
                        ? "translateX(200%)"
                        : "translateX(300%)",
              }}
            />
            {(
              [
                { value: "ALL", label: "Semua", icon: LayoutGrid },
                { value: "EXPENSE", label: "Pengeluaran", icon: ArrowUpRight },
                { value: "INCOME", label: "Pemasukan", icon: ArrowDownLeft },
                { value: "TRANSFER", label: "Transfer", icon: ArrowLeftRight },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = typeFilter === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => handleTypeFilterChange(item.value)}
                  className={`relative z-10 flex h-10 items-center justify-center gap-1.5 rounded-md px-2 font-semibold transition-colors duration-200 sm:h-8 sm:gap-1 ${
                    active
                      ? item.value === "EXPENSE"
                        ? "bg-[var(--color-expense-bg)] text-[var(--color-expense)] sm:bg-transparent"
                        : item.value === "INCOME"
                          ? "bg-[var(--color-income-bg)] text-[var(--color-income)] sm:bg-transparent"
                          : "bg-[#3B82F6]/15 text-[#3B82F6] sm:bg-transparent"
                      : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 sm:h-3 sm:w-3" strokeWidth={1.75} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          {(typeFilter === "ALL" || typeFilter === "EXPENSE") && (
            <div className="animate-field-in relative grid grid-cols-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] p-0.5 font-mono text-[10.5px]">
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute bottom-0.5 left-0.5 top-0.5 w-[calc(33.333%-1.33px)] rounded-md transition-[transform,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  incidentalFilter === "INCIDENTAL"
                    ? "bg-amber-500/15"
                    : "bg-[#3B82F6]/15"
                }`}
                style={{
                  transform:
                    incidentalFilter === "ALL"
                      ? "translateX(0%)"
                      : incidentalFilter === "ROUTINE"
                        ? "translateX(100%)"
                        : "translateX(200%)",
                }}
              />
              {(
                [
                  { value: "ALL", label: "Semua Sifat", icon: Layers },
                  { value: "ROUTINE", label: "Rutin", icon: Repeat },
                  { value: "INCIDENTAL", label: "Insidental", icon: Sparkles },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setIncidentalFilter(item.value)}
                    className={`relative z-10 flex h-10 items-center justify-center gap-1 rounded-md px-2 font-semibold transition-colors duration-200 sm:h-8 ${
                      incidentalFilter === item.value
                        ? item.value === "INCIDENTAL"
                          ? "text-amber-500"
                          : "text-[#3B82F6]"
                        : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                    }`}
                  >
                    <Icon className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </MonthCategoryFilter>

      {/* Konten Ringkasan + Daftar Transaksi (muat ulang animasi saat ganti pills/filter) */}
      <div
        key={`${dateMode}-${month}-${startDate}-${endDate}-${categoryId}-${typeFilter}-${incidentalFilter}`}
        className="animate-field-in space-y-6"
      >
      {/* Compact Summary Cards (2 kolom di mobile + Selisih full width) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div
          className="animate-card-in tactile-card p-3.5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[var(--color-income-border)] sm:p-4"
          style={{ animationDelay: "0ms" }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="tactile-label">Pemasukan</span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--color-income-border)] bg-[var(--color-income-bg)] text-[var(--color-income)]">
              <TrendingUp className="h-3.5 w-3.5" strokeWidth={1.7} />
            </span>
          </div>
          <p className="tabular-nums mt-2 break-words font-mono text-base font-semibold leading-tight tracking-tight text-[var(--color-income)] sm:text-lg">
            <CountUpIDR value={totals.income} />
          </p>
        </div>

        <div
          className="animate-card-in tactile-card p-3.5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[var(--color-expense-border)] sm:p-4"
          style={{ animationDelay: "50ms" }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="tactile-label">Pengeluaran</span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] text-[var(--color-expense)]">
              <TrendingDown className="h-3.5 w-3.5" strokeWidth={1.7} />
            </span>
          </div>
          <p className="tabular-nums mt-2 break-words font-mono text-base font-semibold leading-tight tracking-tight text-[var(--color-expense)] sm:text-lg">
            <CountUpIDR value={totals.expense} />
          </p>
          {totals.transferAdminFee > 0 && (
            <p className="mt-1 truncate font-mono text-[10px] text-[var(--color-text-muted)]">
              Termasuk {formatIDR(totals.transferAdminFee)} admin transfer
            </p>
          )}
        </div>

        <div
          className="animate-card-in tactile-card col-span-2 p-3.5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[var(--color-border-strong)] sm:col-span-1 sm:p-4"
          style={{ animationDelay: "100ms" }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="tactile-label">Selisih</span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-primary)]">
              <Activity className="h-3.5 w-3.5" strokeWidth={1.7} />
            </span>
          </div>
          <p
            className={`tabular-nums mt-2 break-words font-mono text-base font-semibold leading-tight tracking-tight sm:text-lg ${
              totals.net >= 0
                ? "text-[var(--color-text-primary)]"
                : "text-[var(--color-expense)]"
            }`}
          >
            <CountUpIDR value={totals.net} showPlus />
          </p>
        </div>
      </div>

      {/* Pencarian, Bulk Select & Export (1 tombol Export di mobile, terpisah di desktop) */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
            strokeWidth={1.6}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari keterangan, kategori..."
            className="tactile-input h-11 w-full pl-9 pr-3 text-sm sm:h-10"
          />
        </div>

        {transactions.length > 0 && (
          <button
            type="button"
            onClick={() => (selectMode ? exitSelectMode() : setSelectMode(true))}
            className={`inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors active:scale-[0.98] sm:h-10 ${
              selectMode
                ? "border-[#3B82F6]/45 bg-[#3B82F6]/12 text-[#3B82F6]"
                : "border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            }`}
            title={selectMode ? "Keluar mode pilih" : "Pilih banyak transaksi"}
          >
            <CheckSquare className="h-4 w-4" strokeWidth={1.6} />
            <span>{selectMode ? "Batal" : "Pilih"}</span>
          </button>
        )}

        {/* Mobile: 1 tombol Export (membuka Bottom Sheet Excel / PDF) */}
        <button
          type="button"
          onClick={() => setExportSheetOpen(true)}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] px-3 text-xs font-medium text-[var(--color-text-secondary)] transition-colors hover:border-[#3B82F6]/45 hover:text-[#3B82F6] active:scale-[0.98] sm:hidden"
          title="Export transaksi"
        >
          <Download className="h-4 w-4" strokeWidth={1.6} />
          <span>Export</span>
        </button>

        {/* Desktop: tombol Excel & PDF terpisah */}
        <div className="hidden shrink-0 items-center gap-2 sm:flex">
          <button
            type="button"
            onClick={() => handleExport("xlsx")}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] px-3 text-xs font-medium text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-income-border)] hover:text-[var(--color-income)] active:scale-[0.98]"
            title="Export ke Excel (.xlsx)"
          >
            <FileSpreadsheet className="h-4 w-4" strokeWidth={1.6} />
            <span>Excel</span>
            <Download className="h-3.5 w-3.5 opacity-70" strokeWidth={1.6} />
          </button>
          <button
            type="button"
            onClick={() => handleExport("pdf")}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] px-3 text-xs font-medium text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-expense-border)] hover:text-[var(--color-expense)] active:scale-[0.98]"
            title="Export ke PDF"
          >
            <FileText className="h-4 w-4" strokeWidth={1.6} />
            <span>PDF</span>
            <Download className="h-3.5 w-3.5 opacity-70" strokeWidth={1.6} />
          </button>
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

                  const isSelected = selectedIds.has(tx.id);
                  const rowButton = (
                    <button
                      type="button"
                      onClick={() =>
                        selectMode
                          ? toggleSelectId(tx.id)
                          : openTransactionModal(tx)
                      }
                      className={`flex min-h-14 w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors ${
                        isSelected
                          ? "bg-[#3B82F6]/10"
                          : "hover:bg-[var(--color-nested-hover)]"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {selectMode && (
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                              isSelected
                                ? "border-[#3B82F6] bg-[#3B82F6] text-white"
                                : "border-[var(--color-border-strong)] bg-[var(--color-card-top)]"
                            }`}
                          >
                            {isSelected && (
                              <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
                            )}
                          </span>
                        )}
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
                        {!selectMode && (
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
                        )}
                      </div>
                    </button>
                  );

                  return selectMode ? (
                    <div key={tx.id}>{rowButton}</div>
                  ) : (
                    <SwipeToDeleteRow
                      key={tx.id}
                      deleteLabel={`Hapus ${title}`}
                      onDelete={(e) => handleQuickDelete(e, tx, title)}
                    >
                      {rowButton}
                    </SwipeToDeleteRow>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
      </div>

      {/* Floating Bulk Action Bar */}
      {selectMode && (
        <div className="animate-panel-in fixed inset-x-4 bottom-24 z-40 mx-auto max-w-md md:bottom-6">
          <div className="tactile-card flex items-center justify-between gap-2 border-[#3B82F6]/40 px-3.5 py-2.5 shadow-2xl">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold text-[var(--color-text-primary)]">
                {selectedIds.size} dipilih
              </span>
              <button
                type="button"
                onClick={() => {
                  if (selectedIds.size === transactions.length) {
                    setSelectedIds(new Set());
                  } else {
                    setSelectedIds(new Set(transactions.map((t) => t.id)));
                  }
                }}
                className="rounded-md px-2 py-1 font-mono text-[11px] font-semibold text-[#3B82F6] hover:bg-[#3B82F6]/10"
              >
                {selectedIds.size === transactions.length
                  ? "Batal Semua"
                  : "Pilih Semua"}
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleBulkDelete()}
                disabled={selectedIds.size === 0 || bulkDeleting}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--color-expense)] px-3 text-xs font-medium text-white transition-opacity hover:opacity-90 active:scale-[0.98] disabled:opacity-45"
              >
                {bulkDeleting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} />
                )}
                <span>Hapus</span>
              </button>
              <button
                type="button"
                onClick={exitSelectMode}
                aria-label="Tutup mode pilih"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)]"
              >
                <X className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Export Bottom Sheet */}
      <ModalPortal
        open={exportSheetOpen}
        onClose={() => setExportSheetOpen(false)}
        align="bottom-sm-center"
      >
        <div
          className="animate-panel-in tactile-card safe-pb w-full max-w-md rounded-t-2xl p-5 sm:rounded-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-medium text-[var(--color-text-primary)]">
              Export Transaksi
            </h2>
            <button
              type="button"
              onClick={() => setExportSheetOpen(false)}
              className="rounded-lg p-1.5 text-[var(--color-text-secondary)] hover:bg-[var(--color-nested)] hover:text-[var(--color-text-primary)]"
              aria-label="Tutup"
            >
              <X className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </div>
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                setExportSheetOpen(false);
                handleExport("xlsx");
              }}
              className="flex h-12 w-full items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-nested)] px-4 text-sm font-medium text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-income-border)] hover:text-[var(--color-income)]"
            >
              <span className="flex items-center gap-3">
                <FileSpreadsheet
                  className="h-4.5 w-4.5 text-[var(--color-income)]"
                  strokeWidth={1.7}
                />
                <span>Export Excel (.xlsx)</span>
              </span>
              <Download className="h-4 w-4 opacity-70" strokeWidth={1.6} />
            </button>
            <button
              type="button"
              onClick={() => {
                setExportSheetOpen(false);
                handleExport("pdf");
              }}
              className="flex h-12 w-full items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-nested)] px-4 text-sm font-medium text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-expense-border)] hover:text-[var(--color-expense)]"
            >
              <span className="flex items-center gap-3">
                <FileText
                  className="h-4.5 w-4.5 text-[var(--color-expense)]"
                  strokeWidth={1.7}
                />
                <span>Export PDF (.pdf)</span>
              </span>
              <Download className="h-4 w-4 opacity-70" strokeWidth={1.6} />
            </button>
          </div>
        </div>
      </ModalPortal>
    </div>
  );
}
