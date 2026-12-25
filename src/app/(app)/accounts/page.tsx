"use client";

import { useMemo, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAppData } from "@/components/AppShell";
import {
  formatCurrencyInput,
  formatIDR,
  parseCurrencyInput,
} from "@/lib/format";
import {
  ACCOUNT_ICON_OPTIONS,
  COLOR_SWATCHES,
  DynamicIcon,
} from "@/lib/icons";
import {
  ACCOUNT_TYPE_LABELS,
  type AccountType,
  type AccountWithBalance,
} from "@/types/database";

const ACCOUNT_TYPES: AccountType[] = [
  "BANK",
  "EWALLET",
  "INVESTMENT",
  "CASH",
  "OTHER",
];

export default function AccountsPage() {
  const { accounts, loadingMeta, refreshAll } = useAppData();
  const [showArchived, setShowArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AccountWithBalance | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>("BANK");
  const [initialBalance, setInitialBalance] = useState(0);
  const [color, setColor] = useState(COLOR_SWATCHES[0]);
  const [icon, setIcon] = useState("landmark");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.is_archived),
    [accounts]
  );
  const archivedAccounts = useMemo(
    () => accounts.filter((a) => a.is_archived),
    [accounts]
  );

  const totalBalance = useMemo(
    () => activeAccounts.reduce((sum, a) => sum + a.current_balance, 0),
    [activeAccounts]
  );

  const summaryByType = useMemo(() => {
    const map = new Map<AccountType, number>();
    for (const acc of activeAccounts) {
      map.set(acc.type, (map.get(acc.type) ?? 0) + acc.current_balance);
    }
    return ACCOUNT_TYPES.map((t) => ({
      type: t,
      label: ACCOUNT_TYPE_LABELS[t],
      total: map.get(t) ?? 0,
      count: activeAccounts.filter((a) => a.type === t).length,
    })).filter((item) => item.count > 0);
  }, [activeAccounts]);

  function openCreate() {
    setEditing(null);
    setName("");
    setType("BANK");
    setInitialBalance(0);
    setColor("#2563eb");
    setIcon("landmark");
    setError(null);
    setModalOpen(true);
  }

  function openEdit(acc: AccountWithBalance) {
    setEditing(acc);
    setName(acc.name);
    setType(acc.type);
    setInitialBalance(acc.initial_balance);
    setColor(acc.color);
    setIcon(acc.icon);
    setError(null);
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Nama sumber dana wajib diisi.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Sesi berakhir, silakan masuk kembali.");

      const payload = {
        user_id: user.id,
        name: name.trim(),
        type,
        initial_balance: initialBalance,
        color,
        icon,
      };

      if (editing) {
        const { error: err } = await supabase
          .from("accounts")
          .update(payload)
          .eq("id", editing.id);
        if (err) throw err;
      } else {
        const { error: err } = await supabase.from("accounts").insert(payload);
        if (err) throw err;
      }

      await refreshAll();
      setModalOpen(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan sumber dana."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleArchiveToggle(acc: AccountWithBalance) {
    const supabase = createClient();
    const { error: err } = await supabase
      .from("accounts")
      .update({ is_archived: !acc.is_archived })
      .eq("id", acc.id);
    if (!err) {
      await refreshAll();
    }
  }

  async function handleDelete(acc: AccountWithBalance) {
    if (acc.transaction_count > 0) {
      const confirmArchive = window.confirm(
        `"${acc.name}" sudah memiliki ${acc.transaction_count} transaksi sehingga tidak dapat dihapus permanen. Arsipkan sumber dana ini saja?`
      );
      if (confirmArchive) {
        await handleArchiveToggle(acc);
      }
      return;
    }

    if (!window.confirm(`Hapus sumber dana "${acc.name}" secara permanen?`)) {
      return;
    }

    const supabase = createClient();
    const { error: err } = await supabase
      .from("accounts")
      .delete()
      .eq("id", acc.id);
    if (err) {
      window.alert(err.message);
      return;
    }
    await refreshAll();
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Sumber Dana
          </h1>
          <p className="text-sm text-slate-500">
            Kelola rekening bank, e-wallet, investasi, dan kas tunai Anda.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.98]"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          Tambah Sumber Dana
        </button>
      </div>

      {/* Total Wealth Hero */}
      <div className="rounded-3xl bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 p-6 text-white shadow-lg shadow-emerald-900/10">
        <div className="flex items-center gap-2 text-emerald-100">
          <Wallet className="h-4 w-4" />
          <span className="text-xs font-semibold uppercase tracking-wider">
            Total Saldo Aktif ({activeAccounts.length} Sumber Dana)
          </span>
        </div>
        <p className="tabular-nums mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
          {formatIDR(totalBalance)}
        </p>

        {summaryByType.length > 0 && (
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {summaryByType.map((item) => (
              <div
                key={item.type}
                className="rounded-2xl bg-white/12 px-3.5 py-2.5 backdrop-blur-xs"
              >
                <p className="text-[11px] font-medium text-emerald-100">
                  {item.label} ({item.count})
                </p>
                <p className="tabular-nums mt-0.5 text-sm font-bold text-white">
                  {formatIDR(item.total)}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Active Accounts Grid */}
      {loadingMeta ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : activeAccounts.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="font-semibold text-slate-700">
            Belum ada sumber dana aktif
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Tambahkan rekening bank, e-wallet, atau portofolio investasi Anda.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Tambah Sumber Dana
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {activeAccounts.map((acc) => (
            <div
              key={acc.id}
              className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-slate-300 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
                    style={{
                      backgroundColor: `${acc.color}18`,
                      color: acc.color,
                    }}
                  >
                    <DynamicIcon name={acc.icon} className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900">{acc.name}</h3>
                    <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                      {ACCOUNT_TYPE_LABELS[acc.type]}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(acc)}
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                    aria-label={`Edit ${acc.name}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(acc)}
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    aria-label={
                      acc.transaction_count > 0
                        ? `Arsipkan ${acc.name}`
                        : `Hapus ${acc.name}`
                    }
                  >
                    {acc.transaction_count > 0 ? (
                      <Archive className="h-4 w-4" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-3.5">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                  Saldo Saat Ini
                </p>
                <p
                  className={`tabular-nums mt-0.5 text-xl font-extrabold ${
                    acc.current_balance < 0
                      ? "text-rose-600"
                      : "text-slate-900"
                  }`}
                >
                  {formatIDR(acc.current_balance)}
                </p>
                <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
                  <span>Saldo awal: {formatIDR(acc.initial_balance)}</span>
                  <span>{acc.transaction_count} transaksi</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Archived Accounts Section */}
      {archivedAccounts.length > 0 && (
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setShowArchived((prev) => !prev)}
            className="text-xs font-semibold text-slate-500 hover:text-slate-800"
          >
            {showArchived ? "Sembunyikan" : "Tampilkan"} Sumber Dana Diarsipkan (
            {archivedAccounts.length})
          </button>

          {showArchived && (
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {archivedAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex items-center justify-between rounded-2xl border border-dashed border-slate-300 bg-slate-100/60 p-4"
                >
                  <div>
                    <p className="font-semibold text-slate-700">{acc.name}</p>
                    <p className="tabular-nums text-xs text-slate-500">
                      {ACCOUNT_TYPE_LABELS[acc.type]} •{" "}
                      {formatIDR(acc.current_balance)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleArchiveToggle(acc)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <ArchiveRestore className="h-3.5 w-3.5" />
                    Aktifkan
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editing ? "Edit Sumber Dana" : "Tambah Sumber Dana"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Nama Sumber Dana
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: BCA, GoPay, Bibit, Dompet"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Jenis
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {ACCOUNT_TYPES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setType(t)}
                      className={`rounded-xl border py-2 text-xs font-semibold transition ${
                        type === t
                          ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {ACCOUNT_TYPE_LABELS[t]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Saldo Awal (Rp)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatCurrencyInput(initialBalance)}
                    onChange={(e) =>
                      setInitialBalance(parseCurrencyInput(e.target.value))
                    }
                    placeholder="0"
                    className="tabular-nums w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm font-bold text-slate-900 outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Ikon
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {ACCOUNT_ICON_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setIcon(opt.key)}
                      className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-[11px] font-medium transition ${
                        icon === opt.key
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <DynamicIcon name={opt.key} className="h-4 w-4" />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Warna
                </label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => setColor(swatch)}
                      className={`h-8 w-8 rounded-full transition ${
                        color === swatch
                          ? "scale-110 ring-2 ring-slate-900 ring-offset-2"
                          : "hover:scale-105"
                      }`}
                      style={{ backgroundColor: swatch }}
                      aria-label={`Pilih warna ${swatch}`}
                    />
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {editing ? "Simpan Perubahan" : "Tambah Sumber Dana"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
