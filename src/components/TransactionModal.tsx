"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Loader2,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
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
    } else {
      setType("EXPENSE");
      setAmount(0);
      const defaultExpCat = categories.find((c) => c.type === "EXPENSE");
      setCategoryId(defaultExpCat?.id ?? "");
      setAccountId(activeAccounts[0]?.id ?? "");
      setToAccountId(activeAccounts[1]?.id ?? "");
      setDate(getTodayISO());
      setNote("");
    }
  }, [open, editingTransaction, categories, activeAccounts]);

  // Sinkronkan kategori default ketika tab tipe diubah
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
      setError("Nominal transaksi harus lebih dari Rp 0.");
      return;
    }
    if (!accountId) {
      setError("Pilih sumber dana terlebih dahulu.");
      return;
    }
    if (type !== "TRANSFER" && !categoryId) {
      setError("Pilih kategori terlebih dahulu.");
      return;
    }
    if (type === "TRANSFER") {
      if (!toAccountId) {
        setError("Pilih sumber dana tujuan transfer.");
        return;
      }
      if (toAccountId === accountId) {
        setError("Sumber dana asal dan tujuan tidak boleh sama.");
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
        setError("Sesi berakhir. Silakan masuk kembali.");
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
      const msg = err instanceof Error ? err.message : "Gagal menyimpan transaksi.";
      setError(msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!editingTransaction) return;
    if (!window.confirm("Hapus transaksi ini secara permanen?")) return;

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
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal menghapus transaksi.";
      setError(msg);
    } finally {
      setDeleting(false);
    }
  }

  const accentBg =
    type === "INCOME"
      ? "bg-emerald-600 hover:bg-emerald-700"
      : type === "TRANSFER"
        ? "bg-indigo-600 hover:bg-indigo-700"
        : "bg-rose-600 hover:bg-rose-700";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">
            {editingTransaction ? "Edit Transaksi" : "Catat Transaksi Baru"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-5 overflow-y-auto px-5 py-4"
        >
          {/* Switcher Tipe Transaksi */}
          <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => handleTypeChange("EXPENSE")}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition sm:text-sm ${
                type === "EXPENSE"
                  ? "bg-rose-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ArrowUpRight className="h-4 w-4" />
              Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange("INCOME")}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition sm:text-sm ${
                type === "INCOME"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ArrowDownLeft className="h-4 w-4" />
              Pemasukan
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange("TRANSFER")}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition sm:text-sm ${
                type === "TRANSFER"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ArrowLeftRight className="h-4 w-4" />
              Transfer
            </button>
          </div>

          {error && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          {/* Input Nominal Cepat */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Nominal (Rp)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-slate-400">
                Rp
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={formatCurrencyInput(amount)}
                onChange={(e) => setAmount(parseCurrencyInput(e.target.value))}
                placeholder="0"
                autoFocus
                className="tabular-nums w-full rounded-2xl border border-slate-200 bg-slate-50 py-3.5 pl-12 pr-4 text-2xl font-extrabold text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
              />
            </div>

            {/* Tombol Cepat Tambah Nominal */}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {QUICK_AMOUNTS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmount((prev) => prev + preset)}
                  className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 active:scale-95"
                >
                  +{preset / 1000}rb
                </button>
              ))}
              {amount > 0 && (
                <button
                  type="button"
                  onClick={() => setAmount(0)}
                  className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500 transition hover:bg-slate-200"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Grid Pilih Kategori (1-tap) */}
          {type !== "TRANSFER" && (
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Kategori {type === "INCOME" ? "Pemasukan" : "Pengeluaran"}
              </label>
              {filteredCategories.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">
                  Belum ada kategori. Tambahkan terlebih dahulu di menu Kategori.
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {filteredCategories.map((cat) => {
                    const selected = categoryId === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategoryId(cat.id)}
                        className={`flex flex-col items-center gap-1.5 rounded-2xl border p-2.5 text-center transition active:scale-95 ${
                          selected
                            ? "border-slate-900 bg-slate-900 text-white shadow-sm"
                            : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        <span
                          className="flex h-8 w-8 items-center justify-center rounded-xl"
                          style={{
                            backgroundColor: selected
                              ? "rgba(255,255,255,0.18)"
                              : `${cat.color}18`,
                            color: selected ? "#ffffff" : cat.color,
                          }}
                        >
                          <DynamicIcon name={cat.icon} className="h-4 w-4" />
                        </span>
                        <span className="line-clamp-1 text-[11px] font-semibold">
                          {cat.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Pilih Sumber Dana */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className={type === "TRANSFER" ? "" : "sm:col-span-2"}>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                {type === "TRANSFER" ? "Dari Sumber Dana" : "Sumber Dana"}
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white"
              >
                <option value="" disabled>
                  Pilih sumber dana...
                </option>
                {activeAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({formatIDR(acc.current_balance)})
                  </option>
                ))}
              </select>
            </div>

            {type === "TRANSFER" && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Ke Sumber Dana
                </label>
                <select
                  value={toAccountId}
                  onChange={(e) => setToAccountId(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm font-medium text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white"
                >
                  <option value="" disabled>
                    Pilih tujuan...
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
            )}
          </div>

          {/* Tanggal & Catatan */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Tanggal
                </label>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDate(getTodayISO())}
                    className="text-[11px] font-semibold text-emerald-600 hover:underline"
                  >
                    Hari ini
                  </button>
                  <span className="text-slate-300">•</span>
                  <button
                    type="button"
                    onClick={() => setDate(getYesterdayISO())}
                    className="text-[11px] font-semibold text-slate-500 hover:underline"
                  >
                    Kemarin
                  </button>
                </div>
              </div>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Catatan (Opsional)
              </label>
              <div className="relative">
                <StickyNote className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: Kopi pagi, Gaji bulan ini..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white"
                />
              </div>
            </div>
          </div>

          {/* Tombol Aksi */}
          <div className="flex items-center gap-2 pt-2">
            {editingTransaction && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting || saving}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600 transition hover:bg-rose-100 disabled:opacity-50"
              >
                {deleting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                Hapus
              </button>
            )}
            <button
              type="submit"
              disabled={saving || deleting}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-60 ${accentBg}`}
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingTransaction ? "Simpan Perubahan" : "Simpan Transaksi"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
