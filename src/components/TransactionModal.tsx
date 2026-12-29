"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Calendar,
  FileText,
  Loader2,
  Trash2,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { useAppData } from "@/components/AppShell";
import {
  formatCurrencyInput,
  formatIDR,
  getTodayISO,
  getYesterdayISO,
  parseCurrencyInput,
} from "@/lib/format";
import { DynamicIcon } from "@/lib/icons";
import type {
  AccountWithBalance,
  Category,
  TransactionType,
  TransactionWithRelations,
} from "@/types/database";

const QUICK_AMOUNTS = [10_000, 25_000, 50_000, 100_000, 250_000];
const QUICK_ADMIN_FEES = [1_000, 2_500, 6_500];

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  accounts: AccountWithBalance[];
  categories: Category[];
  editingTransaction?: TransactionWithRelations | null;
}

export function TransactionModal({
  open,
  onClose,
  onSaved,
  accounts,
  categories,
  editingTransaction,
}: TransactionModalProps) {
  const { confirm, toast } = useAppData();
  const activeAccounts = useMemo(
    () =>
      accounts.filter(
        (a) =>
          !a.is_archived ||
          a.id === editingTransaction?.account_id ||
          a.id === editingTransaction?.to_account_id
      ),
    [accounts, editingTransaction]
  );

  const [type, setType] = useState<TransactionType>("EXPENSE");
  const [amount, setAmount] = useState<number>(0);
  const [categoryId, setCategoryId] = useState<string>("");
  const [accountId, setAccountId] = useState<string>("");
  const [toAccountId, setToAccountId] = useState<string>("");
  const [date, setDate] = useState<string>(getTodayISO());
  const [note, setNote] = useState<string>("");
  const [isIncidental, setIsIncidental] = useState<boolean>(false);
  const [adminFee, setAdminFee] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  useEffect(() => {
    if (!open) return;
    setError(null);

    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmount(Number(editingTransaction.amount));
      setCategoryId(editingTransaction.category_id ?? "");
      setAccountId(editingTransaction.account_id);
      setToAccountId(editingTransaction.to_account_id ?? "");
      setDate(editingTransaction.date);
      setNote(editingTransaction.note ?? "");
      setIsIncidental(Boolean(editingTransaction.is_incidental));
      setAdminFee(Number(editingTransaction.admin_fee ?? 0));
    } else {
      setType("EXPENSE");
      setAmount(0);
      const defaultExpCat = categories.find((c) => c.type === "EXPENSE");
      setCategoryId(defaultExpCat?.id ?? "");
      setAccountId(activeAccounts[0]?.id ?? "");
      setToAccountId(activeAccounts[1]?.id ?? "");
      setDate(getTodayISO());
      setNote("");
      setIsIncidental(false);
      setAdminFee(0);
    }
  }, [open, editingTransaction, categories, activeAccounts]);

  function handleTypeChange(nextType: TransactionType) {
    setType(nextType);
    setError(null);
    if (nextType === "TRANSFER") {
      setCategoryId("");
      if (!toAccountId || toAccountId === accountId) {
        const other = activeAccounts.find((a) => a.id !== accountId);
        setToAccountId(other?.id ?? "");
      }
    } else {
      const firstMatch = categories.find((c) => c.type === nextType);
      setCategoryId(firstMatch?.id ?? "");
    }
  }

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (amount <= 0) {
      setError("Nominal transaksi harus lebih dari Rp 0");
      return;
    }
    if (type !== "TRANSFER" && !note.trim()) {
      setError("Keterangan transaksi wajib diisi (misal: Kopi, Roti, Gaji)");
      return;
    }
    if (!accountId) {
      setError("Pilih sumber dana terlebih dahulu");
      return;
    }
    if (type !== "TRANSFER" && !categoryId) {
      setError("Pilih kategori terlebih dahulu");
      return;
    }
    if (type === "TRANSFER") {
      if (!toAccountId) {
        setError("Pilih sumber dana tujuan transfer");
        return;
      }
      if (toAccountId === accountId) {
        setError("Sumber dana asal dan tujuan tidak boleh sama");
        return;
      }
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setError("Sesi berakhir, silakan masuk kembali");
        return;
      }

      const payload = {
        user_id: user.id,
        type,
        amount,
        date,
        category_id: type === "TRANSFER" ? null : categoryId,
        account_id: accountId,
        to_account_id: type === "TRANSFER" ? toAccountId : null,
        note: note.trim(),
        is_incidental: type === "EXPENSE" ? isIncidental : false,
        admin_fee: type === "INCOME" ? 0 : Math.max(0, adminFee),
      };

      if (editingTransaction) {
        const { error: updateErr } = await supabase
          .from("transactions")
          .update(payload)
          .eq("id", editingTransaction.id);
        if (updateErr) throw updateErr;
      } else {
        const { error: insertErr } = await supabase
          .from("transactions")
          .insert(payload);
        if (insertErr) throw insertErr;
      }

      onSaved();
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal menyimpan transaksi";
      setError(msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!editingTransaction) return;
    const ok = await confirm({
      title: "Hapus Transaksi",
      message:
        "Transaksi ini akan dihapus secara permanen dan saldo sumber dana akan disesuaikan kembali.",
      confirmLabel: "Ya, Hapus",
      cancelLabel: "Batal",
      variant: "danger",
    });
    if (!ok) return;

    setDeleting(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: delErr } = await supabase
        .from("transactions")
        .delete()
        .eq("id", editingTransaction.id);
      if (delErr) throw delErr;
      onSaved();
      onClose();
      toast("Transaksi berhasil dihapus", "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal menghapus transaksi";
      setError(msg);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <ModalPortal open={open} onClose={onClose}>
      <div
        className="animate-panel-in tactile-card flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex h-14 items-center justify-between border-b border-[var(--color-border)] px-6">
          <h2 className="text-base font-medium text-[var(--color-text-primary)]">
            {editingTransaction ? "Edit Transaksi" : "Catat Transaksi"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-nested)] hover:text-[var(--color-text-primary)]"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" strokeWidth={1.6} />
          </button>
        </div>

        {/* Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-5 overflow-y-auto px-6 py-5"
        >
          {/* Switcher Tipe Transaksi */}
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] p-1 font-mono text-[11px]">
            <button
              type="button"
              onClick={() => handleTypeChange("EXPENSE")}
              className={`flex h-9 items-center justify-center gap-1.5 rounded-md font-semibold transition-colors ${
                type === "EXPENSE"
                  ? "bg-[var(--color-expense-bg)] text-[var(--color-expense)]"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
              Keluar
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange("INCOME")}
              className={`flex h-9 items-center justify-center gap-1.5 rounded-md font-semibold transition-colors ${
                type === "INCOME"
                  ? "bg-[var(--color-income-bg)] text-[var(--color-income)]"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              <ArrowDownLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              Masuk
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange("TRANSFER")}
              className={`flex h-9 items-center justify-center gap-1.5 rounded-md font-semibold transition-colors ${
                type === "TRANSFER"
                  ? "bg-[#3B82F6]/15 text-[#3B82F6]"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" strokeWidth={1.6} />
              Transfer
            </button>
          </div>

          {error && (
            <div className="rounded-lg border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] px-3 py-2 text-sm text-[var(--color-expense)]">
              {error}
            </div>
          )}

          {/* Input Nominal Cepat */}
          <div>
            <label className="tactile-label mb-2 block">Nominal (Rp)</label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-base text-[var(--color-text-secondary)]">
                Rp
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={formatCurrencyInput(amount)}
                onChange={(e) => setAmount(parseCurrencyInput(e.target.value))}
                placeholder="0"
                autoFocus
                className="tactile-input tabular-nums h-12 w-full pl-11 pr-4 font-mono text-2xl font-semibold"
              />
            </div>

            <div className="mt-2.5 flex flex-wrap gap-2">
              {QUICK_AMOUNTS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmount((prev) => prev + preset)}
                  className="tabular-nums h-7 rounded-full border border-[var(--color-border)] bg-[var(--color-nested)] px-3 font-mono text-xs text-[var(--color-text-secondary)] transition-colors hover:border-[#3B82F6]/50 hover:text-[var(--color-text-primary)]"
                >
                  +{preset / 1000}rb
                </button>
              ))}
              {amount > 0 && (
                <button
                  type="button"
                  onClick={() => setAmount(0)}
                  className="h-7 rounded-full border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] px-3 font-mono text-xs text-[var(--color-expense)] transition-colors"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Keterangan (Primary Field) */}
          <div>
            <label htmlFor="tx-note" className="tactile-label mb-2 block">
              Keterangan{type === "TRANSFER" ? " (opsional)" : ""}
            </label>
            <div className="relative">
              <FileText
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
                strokeWidth={1.6}
              />
              <input
                id="tx-note"
                type="text"
                required={type !== "TRANSFER"}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  type === "INCOME"
                    ? "Gaji bulanan, proyek freelance, dividen"
                    : type === "TRANSFER"
                      ? "Top up e-wallet, pindah tabungan"
                      : "Kopi, roti, makan siang, bensin"
                }
                className="tactile-input h-11 w-full pl-10 pr-3.5 text-sm font-medium"
              />
            </div>
          </div>

          {/* Grid Pilih Kategori */}
          {type !== "TRANSFER" && (
            <div>
              <label className="tactile-label mb-2 block">
                Kategori {type === "INCOME" ? "Pemasukan" : "Pengeluaran"}
              </label>
              {filteredCategories.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[var(--color-border-strong)] p-4 text-center font-mono text-xs text-[var(--color-text-secondary)]">
                  Belum ada kategori. Tambahkan di menu Kategori
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {filteredCategories.map((cat) => {
                    const selected = categoryId === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategoryId(cat.id)}
                        className={`flex h-10 items-center gap-2 rounded-lg border px-2.5 text-left text-xs transition-colors ${
                          selected
                            ? "border-[#3B82F6] bg-[#3B82F6]/15 font-medium text-[var(--color-text-primary)]"
                            : "border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text-primary)]"
                        }`}
                      >
                        <span
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
                          style={{
                            backgroundColor: `${cat.color}1c`,
                            color: cat.color,
                          }}
                        >
                          <DynamicIcon name={cat.icon} className="h-3.5 w-3.5" />
                        </span>
                        <span className="truncate">{cat.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Sumber Dana & Tanggal */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="tactile-label mb-2 block">
                {type === "TRANSFER" ? "Dari Sumber Dana" : "Sumber Dana"}
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                required
                className="tactile-input h-10 w-full px-3 text-sm"
              >
                <option value="" disabled>
                  Pilih sumber dana
                </option>
                {activeAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({formatIDR(acc.current_balance)})
                  </option>
                ))}
              </select>
            </div>

            {type === "TRANSFER" ? (
              <div>
                <label className="tactile-label mb-2 block">
                  Ke Sumber Dana
                </label>
                <select
                  value={toAccountId}
                  onChange={(e) => setToAccountId(e.target.value)}
                  required
                  className="tactile-input h-10 w-full px-3 text-sm"
                >
                  <option value="" disabled>
                    Pilih tujuan
                  </option>
                  {activeAccounts
                    .filter((a) => a.id !== accountId)
                    .map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({formatIDR(acc.current_balance)})
                      </option>
                    ))}
                </select>
              </div>
            ) : (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="tactile-label">Tanggal</label>
                  <div className="flex gap-2 font-mono text-[11px]">
                    <button
                      type="button"
                      onClick={() => setDate(getTodayISO())}
                      className="font-semibold text-[#3B82F6] hover:underline"
                    >
                      Hari ini
                    </button>
                    <button
                      type="button"
                      onClick={() => setDate(getYesterdayISO())}
                      className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                    >
                      Kemarin
                    </button>
                  </div>
                </div>
                <div className="relative">
                  <Calendar
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
                    strokeWidth={1.6}
                  />
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="tactile-input h-10 w-full pl-9 pr-3 font-mono text-sm"
                  />
                </div>
              </div>
            )}
          </div>

          {type === "TRANSFER" && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="tactile-label">Tanggal</label>
                <div className="flex gap-2 font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => setDate(getTodayISO())}
                    className="font-semibold text-[#3B82F6] hover:underline"
                  >
                    Hari ini
                  </button>
                  <button
                    type="button"
                    onClick={() => setDate(getYesterdayISO())}
                    className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                  >
                    Kemarin
                  </button>
                </div>
              </div>
              <div className="relative">
                <Calendar
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
                  strokeWidth={1.6}
                />
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="tactile-input h-10 w-full pl-9 pr-3 font-mono text-sm"
                />
              </div>
            </div>
          )}

          {/* Biaya Admin / Transfer */}
          {type !== "INCOME" && (
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <label
                  htmlFor="tx-admin-fee"
                  className="tactile-label block"
                >
                  Biaya Admin / Transfer (opsional)
                </label>
                {adminFee > 0 && (
                  <span className="tabular-nums font-mono text-[11px] font-semibold text-[var(--color-expense)]">
                    Total keluar: {formatIDR(amount + adminFee)}
                  </span>
                )}
              </div>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-[var(--color-text-secondary)]">
                  Rp
                </span>
                <input
                  id="tx-admin-fee"
                  type="text"
                  inputMode="numeric"
                  value={formatCurrencyInput(adminFee)}
                  onChange={(e) =>
                    setAdminFee(parseCurrencyInput(e.target.value))
                  }
                  placeholder="0 (contoh: 2.500)"
                  className="tactile-input tabular-nums h-10 w-full pl-10 pr-3 font-mono text-sm font-semibold"
                />
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {QUICK_ADMIN_FEES.map((fee) => (
                  <button
                    key={fee}
                    type="button"
                    onClick={() => setAdminFee(fee)}
                    className={`tabular-nums h-7 rounded-full border px-2.5 font-mono text-[11px] transition-colors ${
                      adminFee === fee
                        ? "border-[#3B82F6] bg-[#3B82F6]/15 font-semibold text-[#3B82F6]"
                        : "border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                    }`}
                  >
                    {formatIDR(fee)}
                  </button>
                ))}
                {adminFee > 0 && (
                  <button
                    type="button"
                    onClick={() => setAdminFee(0)}
                    className="h-7 rounded-full border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] px-2.5 font-mono text-[11px] text-[var(--color-expense)]"
                  >
                    Hapus
                  </button>
                )}
              </div>
              <p className="mt-1.5 text-xs text-[var(--color-text-secondary)]">
                Otomatis memotong saldo akun asal dan tercatat sebagai
                pengeluaran tanpa perlu input terpisah
              </p>
            </div>
          )}

          {/* Pengeluaran Khusus (Insidental) */}
          {type === "EXPENSE" && (
            <label className="tactile-nested flex cursor-pointer items-start gap-3 p-3.5 transition-colors hover:border-[#3B82F6]/45">
              <input
                type="checkbox"
                checked={isIncidental}
                onChange={(e) => setIsIncidental(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[var(--color-border)] accent-[#f59e0b]"
              />
              <div className="min-w-0">
                <p className="text-sm font-medium text-[var(--color-text-primary)]">
                  Pengeluaran khusus (insidental)
                </p>
                <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
                  Tandai untuk biaya tidak rutin seperti rumah sakit, operasi,
                  konser, renovasi, atau menikah agar tidak mengganggu analisis
                  biaya rutin bulanan
                </p>
              </div>
            </label>
          )}

          {/* Tombol Aksi */}
          <div className="flex items-center gap-2 pt-2">
            {editingTransaction && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting || saving}
                className="flex h-10 items-center justify-center gap-2 rounded-lg border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] px-4 text-sm font-medium text-[var(--color-expense)] transition-colors hover:opacity-90 disabled:opacity-50"
              >
                {deleting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" strokeWidth={1.6} />
                )}
                Hapus
              </button>
            )}
            <button
              type="submit"
              disabled={saving || deleting}
              className="flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#3B82F6] text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_18px_-6px_rgba(59,130,246,0.55)] transition-colors hover:bg-[#2563EB] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingTransaction ? "Simpan Perubahan" : "Simpan Transaksi"}
            </button>
          </div>
        </form>
      </div>
    </ModalPortal>
  );
}
