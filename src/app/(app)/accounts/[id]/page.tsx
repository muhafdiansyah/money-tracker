"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowLeftRight,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAppData } from "@/components/AppShell";
import {
  MonthCategoryFilter,
  type DateFilterMode,
} from "@/components/MonthCategoryFilter";
import { BalanceToggle } from "@/components/ui/BalanceToggle";
import { CountUpIDR } from "@/components/ui/CountUpIDR";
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
import {
  ACCOUNT_TYPE_LABELS,
  type AccountType,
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

interface MutationRow extends TransactionWithRelations {
  /** Dampak bersih terhadap saldo akun ini (+ masuk, - keluar) */
  accountDelta: number;
  /** Saldo berjalan akun ini tepat setelah transaksi ini */
  runningBalance: number;
  /** Apakah transaksi menambah saldo akun ini */
  isCredit: boolean;
}

export default function AccountDetailPage() {
  const params = useParams<{ id: string }>();
  const accountId = params?.id ?? "";

  const {
    accounts,
    categories,
    loadingMeta,
    dataVersion,
    showBalance,
    toggleShowBalance,
    openTransactionModal,
    refreshAll,
    confirm,
    toast,
    startNavigation,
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

  const [rawTransactions, setRawTransactions] = useState<Transaction[]>([]);
  const [loadingTx, setLoadingTx] = useState(true);

  const account = useMemo(
    () => accounts.find((a) => a.id === accountId) ?? null,
    [accounts, accountId]
  );

  const accountMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts]
  );
  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  // Ambil seluruh transaksi yang melibatkan akun ini agar saldo berjalan akurat sejak awal
  useEffect(() => {
    if (!accountId) return;
    let cancelled = false;

    async function fetchAccountMutations() {
      setLoadingTx(true);
      const supabase = createClient();
      const { data } = await supabase
        .from("transactions")
        .select("*")
        .or(`account_id.eq.${accountId},to_account_id.eq.${accountId}`)
        .order("date", { ascending: true })
        .order("created_at", { ascending: true });

      if (!cancelled) {
        setRawTransactions((data ?? []) as Transaction[]);
        setLoadingTx(false);
      }
    }

    fetchAccountMutations();
    return () => {
      cancelled = true;
    };
  }, [accountId, dataVersion]);

  const periodRange = useMemo<{ start: string | null; end: string | null }>(() => {
    if (dateMode === "RANGE") {
      return {
        start: startDate || null,
        end: endDate || null,
      };
    }
    if (month === "ALL") {
      return { start: null, end: null };
    }
    const { start, end } = getMonthDateRange(month);
    return { start, end };
  }, [dateMode, month, startDate, endDate]);

  const periodLabel =
    dateMode === "RANGE"
      ? formatDateRangeLabel(startDate, endDate)
      : formatMonthLabel(month);

  // Hitung saldo berjalan kronologis untuk semua transaksi akun ini
  const { filteredMutations, summary } = useMemo(() => {
    const initial = Number(account?.initial_balance ?? 0);
    let running = initial;
    let closingBalance = initial;
    let totalIn = 0;
    let totalOut = 0;

    const allWithRunning: MutationRow[] = [];

    for (const tx of rawTransactions) {
      const amt = Number(tx.amount);
      const fee =
        tx.type === "INCOME" ? 0 : Math.max(0, Number(tx.admin_fee ?? 0));

      let delta = 0;
      if (tx.type === "INCOME" && tx.account_id === accountId) {
        delta = amt;
      } else if (tx.type === "EXPENSE" && tx.account_id === accountId) {
        delta = -(amt + fee);
      } else if (tx.type === "TRANSFER") {
        if (tx.account_id === accountId) delta -= amt + fee;
        if (tx.to_account_id === accountId) delta += amt;
      }

      running += delta;

      // Saldo akhir periode = saldo berjalan transaksi terakhir pada atau sebelum periodRange.end
      if (!periodRange.end || tx.date <= periodRange.end) {
        closingBalance = running;
      }

      const inStart = !periodRange.start || tx.date >= periodRange.start;
      const inEnd = !periodRange.end || tx.date <= periodRange.end;
      const matchCategory = !categoryId || tx.category_id === categoryId;

      if (inStart && inEnd && matchCategory) {
        if (delta > 0) totalIn += delta;
        else if (delta < 0) totalOut += Math.abs(delta);

        allWithRunning.push({
          ...tx,
          amount: amt,
          account: accountMap.get(tx.account_id) ?? null,
          to_account: tx.to_account_id
            ? accountMap.get(tx.to_account_id) ?? null
            : null,
          category: tx.category_id
            ? categoryMap.get(tx.category_id) ?? null
            : null,
          accountDelta: delta,
          runningBalance: running,
          isCredit: delta >= 0,
        });
      }
    }

    // Tampilkan terbaru di atas
    const reversed = [...allWithRunning].reverse();

    return {
      filteredMutations: reversed,
      summary: {
        closingBalance,
        totalIn,
        totalOut,
      },
    };
  }, [
    account?.initial_balance,
    rawTransactions,
    accountId,
    periodRange,
    categoryId,
    accountMap,
    categoryMap,
  ]);

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, { date: string; items: MutationRow[] }>();
    for (const item of filteredMutations) {
      const existing = groups.get(item.date);
      if (existing) {
        existing.items.push(item);
      } else {
        groups.set(item.date, { date: item.date, items: [item] });
      }
    }
    return Array.from(groups.values());
  }, [filteredMutations]);

  if (!loadingMeta && !account) {
    return (
      <div className="animate-tactile-in space-y-6">
        <Link
          href="/accounts"
          onClick={() => startNavigation("/accounts")}
          className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-[var(--color-text-secondary)] transition-colors hover:text-[#3B82F6]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
          Kembali ke Sumber Dana
        </Link>
        <div className="tactile-card p-10 text-center">
          <p className="text-base font-medium text-[var(--color-text-primary)]">
            Sumber dana tidak ditemukan
          </p>
          <p className="mt-1 font-mono text-xs text-[var(--color-text-secondary)]">
            Akun mungkin telah dihapus atau ID tidak valid
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-tactile-in space-y-6">
      {/* Back + Header */}
      <div className="space-y-4">
        <Link
          href="/accounts"
          onClick={() => startNavigation("/accounts")}
          className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-[var(--color-text-secondary)] transition-colors hover:text-[#3B82F6]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
          Kembali ke Sumber Dana
        </Link>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-center gap-3.5">
            {account && (
              <span
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: `${account.color}1c`,
                  color: account.color,
                }}
              >
                <DynamicIcon name={account.icon} className="h-6 w-6" />
              </span>
            )}
            <div className="min-w-0">
              <div className="mb-1 inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-nested)] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--color-text-secondary)]">
                <span>
                  {account ? ACCOUNT_TYPE_LABELS[account.type] : "Akun"}
                </span>
                <span className="opacity-50">/</span>
                <span className="text-[#3B82F6]">
                  {account ? ACCOUNT_TYPE_CODE[account.type] : "ACC"}
                </span>
              </div>
              <h1 className="truncate text-[28px] font-medium leading-[1.1] tracking-tight text-[var(--color-text-primary)] sm:text-[32px]">
                {account?.name ?? "Memuat..."}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openTransactionModal(null)}
            className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-lg bg-[#3B82F6] px-4 text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_18px_-6px_rgba(59,130,246,0.55)] transition-[background-color,transform] duration-150 hover:bg-[#2563EB] active:scale-[0.98] sm:self-auto"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            Catat Transaksi
          </button>
        </div>
      </div>

      {/* Filter Bulan / Rentang Tanggal & Kategori */}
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

      {/* Konten Ringkasan + Daftar Mutasi (muat ulang animasi saat ganti filter) */}
      <div
        key={`${dateMode}-${month}-${startDate}-${endDate}-${categoryId}`}
        className="animate-field-in space-y-6"
      >
      {/* 3 Kartu Ringkasan Periode */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div
          className="animate-card-in tactile-card min-w-0 p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[#3B82F6]/45"
          style={{ animationDelay: "0ms" }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="tactile-label truncate">Saldo Akhir Periode</span>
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
            <CountUpIDR value={summary.closingBalance} masked={!showBalance} />
          </p>
          <p className="mt-2 truncate font-mono text-xs text-[var(--color-text-secondary)]">
            {periodLabel}
          </p>
        </div>

        <div
          className="animate-card-in tactile-card min-w-0 p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[var(--color-income-border)]"
          style={{ animationDelay: "50ms" }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="tactile-label truncate">Total Masuk</span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--color-income-border)] bg-[var(--color-income-bg)] text-[var(--color-income)]">
              <TrendingUp className="h-4 w-4" strokeWidth={1.6} />
            </span>
          </div>
          <p className="tabular-nums mt-4 break-words font-mono text-lg font-semibold leading-tight tracking-tight text-[var(--color-income)] sm:text-xl 2xl:text-2xl">
            <CountUpIDR value={summary.totalIn} />
          </p>
          <p className="mt-2 truncate font-mono text-xs text-[var(--color-text-secondary)]">
            Pemasukan &amp; transfer masuk
          </p>
        </div>

        <div
          className="animate-card-in tactile-card min-w-0 p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[var(--color-expense-border)]"
          style={{ animationDelay: "100ms" }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="tactile-label truncate">Total Keluar</span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] text-[var(--color-expense)]">
              <TrendingDown className="h-4 w-4" strokeWidth={1.6} />
            </span>
          </div>
          <p className="tabular-nums mt-4 break-words font-mono text-lg font-semibold leading-tight tracking-tight text-[var(--color-expense)] sm:text-xl 2xl:text-2xl">
            <CountUpIDR value={summary.totalOut} />
          </p>
          <p className="mt-2 truncate font-mono text-xs text-[var(--color-text-secondary)]">
            Pengeluaran, transfer keluar &amp; admin
          </p>
        </div>
      </div>

      {/* Daftar Mutasi dengan Saldo Berjalan */}
      {loadingTx || loadingMeta ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="tactile-card animate-shimmer h-16" />
          ))}
        </div>
      ) : groupedByDate.length === 0 ? (
        <div className="tactile-card border-dashed p-10 text-center">
          <p className="text-sm font-medium text-[var(--color-text-primary)]">
            Belum ada mutasi pada periode ini
          </p>
          <p className="mt-1 font-mono text-xs text-[var(--color-text-secondary)]">
            Ubah filter periode atau catat transaksi baru untuk akun ini
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByDate.map((group) => (
            <section key={group.date} className="tactile-card overflow-hidden">
              <div className="flex h-10 items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-nested)] px-4">
                <span className="font-mono text-xs font-semibold text-[var(--color-text-secondary)]">
                  {formatDateHeading(group.date)}
                </span>
                <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                  {group.items.length} mutasi
                </span>
              </div>

              <div className="divide-y divide-[var(--color-border)]">
                {group.items.map((tx) => {
                  const isTransfer = tx.type === "TRANSFER";
                  const isIncomingTransfer =
                    isTransfer && tx.to_account_id === accountId;
                  const noteText = tx.note?.trim();
                  const categoryName = tx.category?.name ?? "Tanpa kategori";
                  const catColor = tx.category?.color ?? "#64748b";

                  const title = isTransfer
                    ? noteText ||
                      (isIncomingTransfer
                        ? `Transfer dari ${tx.account?.name ?? "Akun"}`
                        : `Transfer ke ${tx.to_account?.name ?? "Akun"}`)
                    : noteText || categoryName;

                  const subtitle = isTransfer
                    ? isIncomingTransfer
                      ? `Transfer masuk · dari ${tx.account?.name ?? "Akun"}`
                      : `Transfer keluar · ke ${tx.to_account?.name ?? "Akun"}`
                    : categoryName;

                  return (
                    <SwipeToDeleteRow
                      key={tx.id}
                      deleteLabel={`Hapus ${title}`}
                      onDelete={(e) => handleQuickDelete(e, tx, title)}
                    >
                    <button
                      type="button"
                      onClick={() => openTransactionModal(tx)}
                      className="flex min-h-16 w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-[var(--color-nested-hover)]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {isTransfer ? (
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                              isIncomingTransfer
                                ? "bg-[var(--color-income-bg)] text-[var(--color-income)]"
                                : "bg-[var(--color-transfer-bg)] text-[var(--color-transfer)]"
                            }`}
                          >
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
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-sm font-medium text-[var(--color-text-primary)]">
                              {title}
                            </p>
                            {tx.is_incidental && (
                              <span className="shrink-0 rounded-full border border-amber-500/35 bg-amber-500/12 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-500">
                                Insidental
                              </span>
                            )}
                            {(tx.admin_fee ?? 0) > 0 &&
                              tx.account_id === accountId && (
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
                        <div className="text-right">
                          <p
                            className={`tabular-nums font-mono text-sm font-semibold ${
                              tx.isCredit
                                ? "text-[var(--color-income)]"
                                : "text-[var(--color-expense)]"
                            }`}
                          >
                            {tx.isCredit ? "+" : "-"}
                            {formatIDR(Math.abs(tx.accountDelta))}
                          </p>
                          <p className="tabular-nums mt-0.5 font-mono text-[11px] text-[var(--color-text-muted)]">
                            Saldo:{" "}
                            {showBalance
                              ? formatIDR(tx.runningBalance)
                              : "Rp ••••••"}
                          </p>
                        </div>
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
            </section>
          ))}
        </div>
      )}
      </div>
    </div>
  );
}
