"use client";

import { useEffect, useMemo, useState } from "react";
import { Calendar, Loader2, StickyNote, Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  formatCurrencyInput,
  formatIDR,
  getTodayISO,
  getYesterdayISO,
  parseCurrencyInput,
} from "@/lib/format";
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
      const msg = err instanceof Error ? err.message : "Gagal menghapus transaksi";
      setError(msg);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-black/[0.08] bg-white shadow-[0_8px_24px_rgba(0,0,0,0.08)] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex h-14 items-center justify-between border-b border-black/[0.06] px-5">
          <h2 className="text-[15px] font-medium text-[#171717]">
            {editingTransaction ? "Edit transaksi" : "Catat transaksi"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#737373] transition-colors hover:bg-[#f4f4f5] hover:text-[#171717]"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-5 overflow-y-auto px-5 py-5"
        >
          {/* Switcher Tipe Transaksi */}
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-black/[0.08] bg-[#f4f4f5] p-1">
            {(
              [
                { value: "EXPENSE", label: "Pengeluaran" },
                { value: "INCOME", label: "Pemasukan" },
                { value: "TRANSFER", label: "Transfer" },
              ] as const
            ).map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => handleTypeChange(item.value)}
                className={`h-8 rounded-md text-xs transition-colors duration-150 ${
                  type === item.value
                    ? "bg-white font-medium text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
                    : "text-[#525252] hover:text-[#171717]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-[#dc2626]">
              {error}
            </div>
          )}

          {/* Input Nominal Cepat */}
          <div>
            <label className="mb-2 block text-xs text-[#525252]">
              Nominal (Rp)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-base text-[#737373]">
                Rp
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={formatCurrencyInput(amount)}
                onChange={(e) => setAmount(parseCurrencyInput(e.target.value))}
                placeholder="0"
                autoFocus
                className="tabular-nums h-12 w-full rounded-lg border border-black/[0.08] bg-white pl-11 pr-4 text-2xl font-medium text-[#171717] outline-none transition-colors focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
              />
            </div>

            <div className="mt-2 flex flex-wrap gap-2">
              {QUICK_AMOUNTS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmount((prev) => prev + preset)}
                  className="tabular-nums h-7 rounded-md border border-black/[0.08] bg-white px-2.5 font-mono text-xs text-[#525252] transition-colors hover:bg-[#f4f4f5] hover:text-[#171717]"
                >
                  +{preset / 1000}rb
                </button>
              ))}
              {amount > 0 && (
                <button
                  type="button"
                  onClick={() => setAmount(0)}
                  className="h-7 rounded-md border border-black/[0.08] bg-[#f4f4f5] px-2.5 text-xs text-[#525252] transition-colors hover:text-[#171717]"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Grid Pilih Kategori */}
          {type !== "TRANSFER" && (
            <div>
              <label className="mb-2 block text-xs text-[#525252]">
                Kategori {type === "INCOME" ? "pemasukan" : "pengeluaran"}
              </label>
              {filteredCategories.length === 0 ? (
                <p className="rounded-lg border border-dashed border-black/[0.12] p-4 text-center text-xs text-[#737373]">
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
                        className={`flex h-9 items-center gap-2 rounded-lg border px-3 text-left text-xs transition-colors duration-150 ${
                          selected
                            ? "border-[#171717] bg-[#171717] font-medium text-white"
                            : "border-black/[0.08] bg-white text-[#171717] hover:bg-[#f4f4f5]"
                        }`}
                      >
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{
                            backgroundColor: selected ? "#ffffff" : cat.color,
                          }}
                        />
                        <span className="truncate">{cat.name}</span>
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
              <label className="mb-2 block text-xs text-[#525252]">
                {type === "TRANSFER" ? "Dari sumber dana" : "Sumber dana"}
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                required
                className="h-10 w-full rounded-lg border border-black/[0.08] bg-white px-3 text-sm text-[#171717] outline-none transition-colors focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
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

            {type === "TRANSFER" && (
              <div>
                <label className="mb-2 block text-xs text-[#525252]">
                  Ke sumber dana
                </label>
                <select
                  value={toAccountId}
                  onChange={(e) => setToAccountId(e.target.value)}
                  required
                  className="h-10 w-full rounded-lg border border-black/[0.08] bg-white px-3 text-sm text-[#171717] outline-none transition-colors focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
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
            )}
          </div>

          {/* Tanggal & Catatan */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-xs text-[#525252]">Tanggal</label>
                <div className="flex gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setDate(getTodayISO())}
                    className="font-medium text-[#047857] hover:underline"
                  >
                    Hari ini
                  </button>
                  <button
                    type="button"
                    onClick={() => setDate(getYesterdayISO())}
                    className="text-[#737373] hover:text-[#171717]"
                  >
                    Kemarin
                  </button>
                </div>
              </div>
              <div className="relative">
                <Calendar
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373]"
                  strokeWidth={1.5}
                />
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="h-10 w-full rounded-lg border border-black/[0.08] bg-white pl-9 pr-3 text-sm text-[#171717] outline-none transition-colors focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs text-[#525252]">
                Catatan (opsional)
              </label>
              <div className="relative">
                <StickyNote
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373]"
                  strokeWidth={1.5}
                />
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Kopi pagi, gaji"
                  className="h-10 w-full rounded-lg border border-black/[0.08] bg-white pl-9 pr-3 text-sm text-[#171717] placeholder:text-[#737373] outline-none transition-colors focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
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
                className="flex h-10 items-center justify-center gap-2 rounded-lg border border-red-200 bg-white px-4 text-sm font-medium text-[#dc2626] transition-colors hover:bg-red-50 disabled:opacity-50"
              >
                {deleting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                )}
                Hapus
              </button>
            )}
            <button
              type="submit"
              disabled={saving || deleting}
              className="flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#047857] text-sm font-medium text-white transition-colors hover:bg-[#065f46] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingTransaction ? "Simpan perubahan" : "Simpan transaksi"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
