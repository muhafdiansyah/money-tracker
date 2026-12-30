"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Calendar,
  Check,
  ChevronDown,
  FileText,
  Loader2,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { useAppData } from "@/components/AppShell";
import type { ParsedTransactionDraft } from "@/app/api/parse-transaction/route";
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
  const [catQuery, setCatQuery] = useState("");
  const [accQuery, setAccQuery] = useState("");

  // AI Quick-Add states (expandable + supports single & bulk)
  const [aiStatus, setAiStatus] = useState<"checking" | "ready" | "unconfigured">("checking");
  const [aiExpanded, setAiExpanded] = useState(false);
  const [aiInput, setAiInput] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSavingBulk, setAiSavingBulk] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiPreviewItems, setAiPreviewItems] = useState<
    ParsedTransactionDraft[]
  >([]);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  useEffect(() => {
    if (!open || editingTransaction) return;
    let cancelled = false;
    setAiStatus("checking");
    fetch("/api/parse-transaction")
      .then((res) => res.json())
      .then((json: { configured?: boolean }) => {
        if (!cancelled) {
          setAiStatus(json.configured ? "ready" : "unconfigured");
        }
      })
      .catch(() => {
        if (!cancelled) setAiStatus("unconfigured");
      });
    return () => {
      cancelled = true;
    };
  }, [open, editingTransaction]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setCatQuery("");
    setAccQuery("");
    setAiExpanded(false);
    setAiInput("");
    setAiError(null);
    setAiPreviewItems([]);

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

  async function handleAiParse() {
    const text = aiInput.trim();
    if (!text) {
      setAiError(
        "Tulis catatan transaksi terlebih dahulu (bisa 1 baris atau banyak baris sekaligus)"
      );
      return;
    }

    setAiLoading(true);
    setAiError(null);
    setAiPreviewItems([]);

    try {
      const res = await fetch("/api/parse-transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          today: getTodayISO(),
          accounts: activeAccounts.map((a) => ({
            id: a.id,
            name: a.name,
            type: a.type,
          })),
          categories: categories.map((c) => ({
            id: c.id,
            name: c.name,
            type: c.type,
          })),
        }),
      });

      const json = (await res.json()) as {
        items?: ParsedTransactionDraft[];
        error?: string;
      };

      if (!res.ok || !json.items || json.items.length === 0) {
        setAiError(
          json.error ??
            "Gagal menganalisis teks dengan AI. Anda tetap dapat mengisi form secara manual."
        );
        return;
      }

      setAiPreviewItems(json.items);
    } catch {
      setAiError(
        "Tidak dapat terhubung ke layanan AI. Periksa koneksi internet atau isi form secara manual."
      );
    } finally {
      setAiLoading(false);
    }
  }

  function applySingleAiItem(item: ParsedTransactionDraft) {
    setType(item.type);
    if (item.amount > 0) setAmount(item.amount);
    if (item.note) setNote(item.note);
    if (item.date) setDate(item.date);
    setAdminFee(item.admin_fee ?? 0);
    setIsIncidental(item.type === "EXPENSE" ? item.is_incidental : false);

    if (item.account_id) {
      setAccountId(item.account_id);
    }

    if (item.type === "TRANSFER") {
      setCategoryId("");
      if (item.to_account_id) {
        setToAccountId(item.to_account_id);
      }
    } else if (item.category_id) {
      setCategoryId(item.category_id);
    } else {
      const firstMatch = categories.find((c) => c.type === item.type);
      setCategoryId(firstMatch?.id ?? "");
    }

    setAiPreviewItems([]);
    setAiInput("");
    setAiExpanded(false);
    toast("Form diisi otomatis — cek kembali lalu klik Simpan Transaksi", "info");
  }

  async function handleSaveBulkAiItems() {
    if (aiPreviewItems.length === 0) return;

    const defaultAccountId = activeAccounts[0]?.id;
    if (!defaultAccountId) {
      setAiError("Tambahkan minimal satu sumber dana terlebih dahulu.");
      return;
    }

    const invalid = aiPreviewItems.find((item) => item.amount <= 0);
    if (invalid) {
      setAiError(
        `Nominal untuk "${invalid.note || "transaksi"}" masih Rp 0. Hapus atau perbaiki teks terlebih dahulu.`
      );
      return;
    }

    setAiSavingBulk(true);
    setAiError(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setAiError("Sesi berakhir, silakan masuk kembali");
        return;
      }

      const defaultExpCatId =
        categories.find((c) => c.type === "EXPENSE")?.id ?? null;
      const defaultIncCatId =
        categories.find((c) => c.type === "INCOME")?.id ?? null;

      const rows = aiPreviewItems.map((item) => {
        const resolvedAccId = item.account_id ?? defaultAccountId;
        const resolvedToAccId =
          item.type === "TRANSFER"
            ? item.to_account_id ??
              activeAccounts.find((a) => a.id !== resolvedAccId)?.id ??
              null
            : null;
        const resolvedCatId =
          item.type === "TRANSFER"
            ? null
            : item.category_id ??
              (item.type === "INCOME" ? defaultIncCatId : defaultExpCatId);

        return {
          user_id: user.id,
          type: item.type,
          amount: item.amount,
          date: item.date,
          category_id: resolvedCatId,
          account_id: resolvedAccId,
          to_account_id: resolvedToAccId,
          note: item.note || "Transaksi",
          is_incidental: item.type === "EXPENSE" ? item.is_incidental : false,
          admin_fee: item.type === "INCOME" ? 0 : Math.max(0, item.admin_fee),
        };
      });

      const { error: insertErr } = await supabase
        .from("transactions")
        .insert(rows);
      if (insertErr) throw insertErr;

      onSaved();
      onClose();
      toast(`${rows.length} transaksi berhasil disimpan sekaligus`, "success");
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan transaksi bulk. Coba lagi."
      );
    } finally {
      setAiSavingBulk(false);
    }
  }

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
      toast(
        editingTransaction
          ? "Transaksi berhasil diperbarui"
          : "Transaksi berhasil ditambahkan",
        "success"
      );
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
        {/* Header (Fixed) */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--color-border)] px-6">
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

        {/* Body (Scrollable) */}
        <form
          id="transaction-modal-form"
          onSubmit={handleSubmit}
          className="flex-1 space-y-5 overflow-y-auto px-6 py-5"
        >
          {/* AI Quick-Add Bahasa Natural (Expandable untuk Single & Bulk Input) */}
          {!editingTransaction && (
            <div className="rounded-xl border border-[#3B82F6]/30 bg-[#3B82F6]/[0.06] transition-colors">
              <button
                type="button"
                onClick={() => setAiExpanded((prev) => !prev)}
                className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#3B82F6]/15 text-[#3B82F6]">
                    <Sparkles className="h-4 w-4" strokeWidth={1.8} />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#3B82F6]">
                        Quick-Add AI
                      </p>
                      {aiStatus === "ready" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--color-income-border)] bg-[var(--color-income-bg)] px-2 py-0.5 font-mono text-[9px] font-semibold text-[var(--color-income)]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-income)]" />
                          AI On
                        </span>
                      ) : aiStatus === "unconfigured" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/12 px-2 py-0.5 font-mono text-[9px] font-semibold text-amber-500">
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                          AI Off
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--color-border)] bg-[var(--color-nested)] px-2 py-0.5 font-mono text-[9px] text-[var(--color-text-muted)]">
                          Mengecek...
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--color-text-secondary)]">
                      Kalimat atau catatan harian banyak baris untuk bulk input
                    </p>
                  </div>
                </div>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#3B82F6] transition-transform duration-200 ${
                    aiExpanded ? "rotate-180" : ""
                  }`}
                  strokeWidth={1.8}
                />
              </button>

              {aiExpanded && (
                <div className="animate-panel-in border-t border-[#3B82F6]/20 px-3.5 pb-3.5 pt-3">
                  <textarea
                    rows={6}
                    value={aiInput}
                    onChange={(e) => {
                      setAiInput(e.target.value);
                      if (aiError) setAiError(null);
                    }}
                    placeholder={`Contoh input cepat atau bulk:\n\n26 Des - BCA\nKopi susu 25rb\nJajan 10rb\n\n27 Des - GoPay\nBaju - 50000`}
                    className="tactile-input w-full resize-y px-3 py-2.5 font-mono text-xs leading-relaxed"
                  />

                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] text-[var(--color-text-muted)]">
                      {aiInput.length}/4000
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleAiParse()}
                      disabled={aiLoading || aiSavingBulk}
                      className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#3B82F6] px-4 text-xs font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition-colors hover:bg-[#2563EB] active:scale-[0.98] disabled:opacity-60 sm:h-9"
                    >
                      {aiLoading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" strokeWidth={1.8} />
                      )}
                      <span>{aiLoading ? "Menganalisis..." : "Isi Otomatis"}</span>
                    </button>
                  </div>

                  {aiError && (
                    <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] px-3 py-2 text-xs text-[var(--color-expense)]">
                      <AlertCircle
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                        strokeWidth={1.6}
                      />
                      <span>{aiError}</span>
                    </div>
                  )}

                  {/* Preview Verifikasi Hasil AI (Single atau Bulk) */}
                  {aiPreviewItems.length > 0 && (
                    <div className="animate-panel-in mt-3 rounded-lg border border-[#3B82F6]/35 bg-[var(--color-card-top)] p-3.5">
                      <div className="mb-2.5 flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-primary)]">
                          Preview Hasil AI ({aiPreviewItems.length} Transaksi)
                        </span>
                        <button
                          type="button"
                          onClick={() => setAiPreviewItems([])}
                          className="font-mono text-[11px] text-[var(--color-text-secondary)] hover:text-[var(--color-expense)]"
                        >
                          Tutup
                        </button>
                      </div>

                      <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                        {aiPreviewItems.map((item, idx) => {
                          const accName =
                            activeAccounts.find((a) => a.id === item.account_id)
                              ?.name ?? activeAccounts[0]?.name ?? "Default";
                          const toAccName = activeAccounts.find(
                            (a) => a.id === item.to_account_id
                          )?.name;
                          const catName =
                            item.type === "TRANSFER"
                              ? `Transfer → ${toAccName ?? "Tujuan"}`
                              : categories.find(
                                  (c) => c.id === item.category_id
                                )?.name ?? "Default";

                          return (
                            <div
                              key={`${item.date}-${item.note}-${idx}`}
                              className="tactile-nested flex items-start justify-between gap-2 p-2.5 text-xs"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                                      item.type === "INCOME"
                                        ? "bg-[var(--color-income-bg)] text-[var(--color-income)]"
                                        : item.type === "TRANSFER"
                                          ? "bg-[#3B82F6]/15 text-[#3B82F6]"
                                          : "bg-[var(--color-expense-bg)] text-[var(--color-expense)]"
                                    }`}
                                  >
                                    {item.type === "INCOME"
                                      ? "Pemasukan"
                                      : item.type === "TRANSFER"
                                        ? "Transfer"
                                        : "Pengeluaran"}
                                  </span>
                                  <span className="truncate font-medium text-[var(--color-text-primary)]">
                                    {item.note || "(Tanpa keterangan)"}
                                  </span>
                                  {item.is_incidental && (
                                    <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-500">
                                      Insidental
                                    </span>
                                  )}
                                </div>
                                <p className="mt-1 truncate font-mono text-[10px] text-[var(--color-text-secondary)]">
                                  {item.date} · {catName} · {accName}
                                  {item.admin_fee > 0
                                    ? ` · Admin ${formatIDR(item.admin_fee)}`
                                    : ""}
                                </p>
                              </div>

                              <div className="flex shrink-0 items-center gap-1.5">
                                <span
                                  className={`tabular-nums font-mono text-xs font-semibold ${
                                    item.type === "INCOME"
                                      ? "text-[var(--color-income)]"
                                      : item.type === "TRANSFER"
                                        ? "text-[var(--color-transfer)]"
                                        : "text-[var(--color-expense)]"
                                  }`}
                                >
                                  {formatIDR(item.amount)}
                                </span>
                                {aiPreviewItems.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setAiPreviewItems((prev) =>
                                        prev.filter((_, i) => i !== idx)
                                      )
                                    }
                                    aria-label="Hapus dari daftar"
                                    className="rounded p-1 text-[var(--color-text-muted)] hover:bg-[var(--color-expense-bg)] hover:text-[var(--color-expense)]"
                                  >
                                    <X className="h-3 w-3" strokeWidth={1.8} />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-[var(--color-border)] pt-2.5">
                        <button
                          type="button"
                          onClick={() => setAiPreviewItems([])}
                          className="h-10 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] px-3.5 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] sm:h-8 sm:px-3"
                        >
                          Batal
                        </button>
                        {aiPreviewItems.length === 1 ? (
                          <button
                            type="button"
                            onClick={() => applySingleAiItem(aiPreviewItems[0])}
                            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[var(--color-income)] px-3.5 text-xs font-medium text-white transition-opacity hover:opacity-90 active:scale-[0.98] sm:h-8 sm:px-3"
                          >
                            <Check className="h-3.5 w-3.5" strokeWidth={2} />
                            Terapkan ke Form
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleSaveBulkAiItems()}
                            disabled={aiSavingBulk}
                            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[var(--color-income)] px-3.5 text-xs font-medium text-white transition-opacity hover:opacity-90 active:scale-[0.98] disabled:opacity-60 sm:h-8 sm:px-3"
                          >
                            {aiSavingBulk ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Check className="h-3.5 w-3.5" strokeWidth={2} />
                            )}
                            Verifikasi &amp; Simpan {aiPreviewItems.length}{" "}
                            Transaksi
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Switcher Tipe Transaksi */}
          <div className="relative grid grid-cols-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] p-1 font-mono text-[11px]">
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute bottom-1 left-1 top-1 w-[calc(33.333%-2.67px)] rounded-md transition-[transform,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                type === "EXPENSE"
                  ? "bg-[var(--color-expense-bg)]"
                  : type === "INCOME"
                    ? "bg-[var(--color-income-bg)]"
                    : "bg-[#3B82F6]/15"
              }`}
              style={{
                transform:
                  type === "EXPENSE"
                    ? "translateX(0%)"
                    : type === "INCOME"
                      ? "translateX(100%)"
                      : "translateX(200%)",
              }}
            />
            <button
              type="button"
              onClick={() => handleTypeChange("EXPENSE")}
              className={`relative z-10 flex h-10 items-center justify-center gap-1 rounded-md px-1.5 font-semibold transition-colors duration-200 sm:h-9 ${
                type === "EXPENSE"
                  ? "text-[var(--color-expense)]"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              <span className="truncate">Pengeluaran</span>
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange("INCOME")}
              className={`relative z-10 flex h-10 items-center justify-center gap-1 rounded-md px-1.5 font-semibold transition-colors duration-200 sm:h-9 ${
                type === "INCOME"
                  ? "text-[var(--color-income)]"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              <ArrowDownLeft className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              <span className="truncate">Pemasukan</span>
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange("TRANSFER")}
              className={`relative z-10 flex h-10 items-center justify-center gap-1 rounded-md px-1.5 font-semibold transition-colors duration-200 sm:h-9 ${
                type === "TRANSFER"
                  ? "text-[#3B82F6]"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
              <span className="truncate">Transfer</span>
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
                  className="tabular-nums h-9 rounded-full border border-[var(--color-border)] bg-[var(--color-nested)] px-3.5 font-mono text-xs text-[var(--color-text-secondary)] transition-colors hover:border-[#3B82F6]/50 hover:text-[var(--color-text-primary)] sm:h-7 sm:px-3"
                >
                  +{preset / 1000}rb
                </button>
              ))}
              {amount > 0 && (
                <button
                  type="button"
                  onClick={() => setAmount(0)}
                  className="h-9 rounded-full border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] px-3.5 font-mono text-xs text-[var(--color-expense)] transition-colors sm:h-7 sm:px-3"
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
              <div className="mb-2 flex items-center justify-between gap-2">
                <label className="tactile-label">
                  Kategori {type === "INCOME" ? "Pemasukan" : "Pengeluaran"}
                </label>
                {filteredCategories.length > 9 && (
                  <div className="relative w-36 sm:w-44">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-text-muted)]"
                      strokeWidth={1.6}
                    />
                    <input
                      type="text"
                      value={catQuery}
                      onChange={(e) => setCatQuery(e.target.value)}
                      placeholder="Cari kategori..."
                      className="tactile-input h-9 w-full pl-7 pr-2 text-xs sm:h-7 sm:text-[11px]"
                    />
                  </div>
                )}
              </div>
              {filteredCategories.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[var(--color-border-strong)] p-4 text-center font-mono text-xs text-[var(--color-text-secondary)]">
                  Belum ada kategori. Tambahkan di menu Kategori
                </p>
              ) : (
                <div className="max-h-[336px] overflow-y-auto pr-1">
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {filteredCategories
                      .filter((c) =>
                        !catQuery.trim()
                          ? true
                          : c.name
                              .toLowerCase()
                              .includes(catQuery.trim().toLowerCase())
                      )
                      .map((cat) => {
                        const selected = categoryId === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setCategoryId(cat.id)}
                            title={cat.name}
                            className={`flex h-[76px] flex-col items-center justify-center gap-1.5 rounded-xl border px-1.5 py-2 text-center transition-colors ${
                              selected
                                ? "border-[#3B82F6] bg-[#3B82F6]/15 font-medium text-[var(--color-text-primary)]"
                                : "border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text-primary)]"
                            }`}
                          >
                            <span
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                              style={{
                                backgroundColor: `${cat.color}1c`,
                                color: cat.color,
                              }}
                            >
                              <DynamicIcon
                                name={cat.icon}
                                className="h-4 w-4"
                              />
                            </span>
                            <span className="w-full truncate text-[11px] leading-tight">
                              {cat.name}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Grid Pilih Sumber Dana (box persegi dengan logo & label, tanpa saldo) */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <label className="tactile-label">
                {type === "TRANSFER" ? "Dari Sumber Dana" : "Sumber Dana"}
              </label>
              {activeAccounts.length > 8 && (
                <div className="relative w-36 sm:w-44">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-text-muted)]"
                    strokeWidth={1.6}
                  />
                  <input
                    type="text"
                    value={accQuery}
                    onChange={(e) => setAccQuery(e.target.value)}
                    placeholder="Cari sumber dana..."
                    className="tactile-input h-9 w-full pl-7 pr-2 text-xs sm:h-7 sm:text-[11px]"
                  />
                </div>
              )}
            </div>
            {activeAccounts.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[var(--color-border-strong)] p-4 text-center font-mono text-xs text-[var(--color-text-secondary)]">
                Belum ada sumber dana aktif
              </p>
            ) : (
              <div className="max-h-[336px] overflow-y-auto pr-1">
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {activeAccounts
                    .filter((a) =>
                      !accQuery.trim()
                        ? true
                        : a.name
                            .toLowerCase()
                            .includes(accQuery.trim().toLowerCase())
                    )
                    .map((acc) => {
                      const selected = accountId === acc.id;
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => {
                            setAccountId(acc.id);
                            if (toAccountId === acc.id) {
                              const alt = activeAccounts.find(
                                (a) => a.id !== acc.id
                              );
                              setToAccountId(alt?.id ?? "");
                            }
                          }}
                          title={acc.name}
                          className={`flex h-[76px] flex-col items-center justify-center gap-1.5 rounded-xl border px-1.5 py-2 text-center transition-colors ${
                            selected
                              ? "border-[#3B82F6] bg-[#3B82F6]/15 font-medium text-[var(--color-text-primary)]"
                              : "border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text-primary)]"
                          }`}
                        >
                          <span
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                            style={{
                              backgroundColor: `${acc.color}1c`,
                              color: acc.color,
                            }}
                          >
                            <DynamicIcon
                              name={acc.icon}
                              className="h-5 w-5"
                            />
                          </span>
                          <span className="w-full truncate text-[11px] leading-tight">
                            {acc.name}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>
            )}
          </div>

          {type === "TRANSFER" && (
            <div>
              <label className="tactile-label mb-2 block">Ke Sumber Dana</label>
              <div className="max-h-[336px] overflow-y-auto pr-1">
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {activeAccounts
                    .filter((a) => a.id !== accountId)
                    .map((acc) => {
                      const selected = toAccountId === acc.id;
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => setToAccountId(acc.id)}
                          title={acc.name}
                          className={`flex h-[76px] flex-col items-center justify-center gap-1.5 rounded-xl border px-1.5 py-2 text-center transition-colors ${
                            selected
                              ? "border-[#3B82F6] bg-[#3B82F6]/15 font-medium text-[var(--color-text-primary)]"
                              : "border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text-primary)]"
                          }`}
                        >
                          <span
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                            style={{
                              backgroundColor: `${acc.color}1c`,
                              color: acc.color,
                            }}
                          >
                            <DynamicIcon
                              name={acc.icon}
                              className="h-5 w-5"
                            />
                          </span>
                          <span className="w-full truncate text-[11px] leading-tight">
                            {acc.name}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>
            </div>
          )}

          {/* Tanggal */}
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
                className="tactile-input h-11 w-full pl-9 pr-3 font-mono text-sm sm:h-10"
              />
            </div>
          </div>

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
                  className="tactile-input tabular-nums h-11 w-full pl-10 pr-3 font-mono text-sm font-semibold sm:h-10"
                />
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {QUICK_ADMIN_FEES.map((fee) => (
                  <button
                    key={fee}
                    type="button"
                    onClick={() => setAdminFee(fee)}
                    className={`tabular-nums h-9 rounded-full border px-3 font-mono text-xs transition-colors sm:h-7 sm:px-2.5 sm:text-[11px] ${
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
                    className="h-9 rounded-full border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] px-3 font-mono text-xs text-[var(--color-expense)] sm:h-7 sm:px-2.5 sm:text-[11px]"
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

        </form>

        {/* Footer (Fixed — tidak ikut ter-scroll) */}
        <div className="safe-pb flex shrink-0 items-center gap-2 border-t border-[var(--color-border)] bg-[var(--color-card-top)] px-6 py-4">
          {editingTransaction && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting || saving}
              className="flex h-11 items-center justify-center gap-2 rounded-lg border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] px-4 text-sm font-medium text-[var(--color-expense)] transition-colors hover:opacity-90 active:scale-[0.98] disabled:opacity-50 sm:h-10"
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
            form="transaction-modal-form"
            disabled={saving || deleting}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-[#3B82F6] text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_18px_-6px_rgba(59,130,246,0.55)] transition-colors hover:bg-[#2563EB] active:scale-[0.98] disabled:opacity-60 sm:h-10"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {editingTransaction ? "Simpan Perubahan" : "Simpan Transaksi"}
          </button>
        </div>
      </div>
    </ModalPortal>
  );
}
