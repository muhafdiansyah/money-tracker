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

const ACCOUNT_TYPE_CODE: Record<AccountType, string> = {
  BANK: "BNK",
  EWALLET: "EWL",
  INVESTMENT: "INV",
  CASH: "CSH",
  OTHER: "OTH",
};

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
      code: ACCOUNT_TYPE_CODE[t],
      total: map.get(t) ?? 0,
      count: activeAccounts.filter((a) => a.type === t).length,
    })).filter((item) => item.count > 0);
  }, [activeAccounts]);

  function openCreate() {
    setEditing(null);
    setName("");
    setType("BANK");
    setInitialBalance(0);
    setColor("#3B82F6");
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
      setError("Nama sumber dana wajib diisi");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Sesi berakhir, silakan masuk kembali");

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
        err instanceof Error ? err.message : "Gagal menyimpan sumber dana"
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
    <div className="animate-tactile-in space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-nested)] px-3 py-1 font-mono text-[11px] font-semibold text-[var(--color-text-secondary)]">
            <span>{activeAccounts.length} AKTIF</span>
            <span className="opacity-50">/</span>
            <span className="text-[#3B82F6]">ACC</span>
          </div>
          <h1 className="text-[32px] font-medium leading-[1.08] tracking-tight text-[var(--color-text-primary)]">
            Sumber dana
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#3B82F6] px-4 text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_18px_-6px_rgba(59,130,246,0.55)] transition-[background-color,transform] duration-150 hover:bg-[#2563EB] active:translate-y-px"
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          Tambah Sumber Dana
        </button>
      </div>

      {/* Total Balance Summary */}
      <div className="tactile-card p-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#3B82F6]/25 bg-[#3B82F6]/12 text-[#3B82F6]">
            <Wallet className="h-4 w-4" strokeWidth={1.6} />
          </span>
          <span className="tactile-label">Total Saldo Aktif</span>
        </div>
        <p className="tabular-nums mt-3 text-[34px] font-medium leading-none tracking-tight text-[var(--color-text-primary)] sm:text-[40px]">
          {formatIDR(totalBalance)}
        </p>

        {summaryByType.length > 0 && (
          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-[var(--color-border)] pt-5 sm:grid-cols-4">
            {summaryByType.map((item) => (
              <div key={item.type} className="tactile-nested p-3">
                <div className="flex items-center justify-between font-mono text-[11px] text-[var(--color-text-secondary)]">
                  <span>{item.label}</span>
                  <span className="text-[#3B82F6]">{item.code}</span>
                </div>
                <p className="tabular-nums mt-1.5 font-mono text-sm font-semibold text-[var(--color-text-primary)]">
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
            <div key={n} className="tactile-card h-40 animate-pulse" />
          ))}
        </div>
      ) : activeAccounts.length === 0 ? (
        <div className="tactile-card border-dashed p-10 text-center">
          <p className="text-sm font-medium text-[var(--color-text-primary)]">
            Belum ada sumber dana aktif
          </p>
          <p className="mt-1 font-mono text-xs text-[var(--color-text-secondary)]">
            Tambahkan rekening bank, e-wallet, atau portofolio investasi
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-[#3B82F6] px-4 text-sm font-medium text-white hover:bg-[#2563EB]"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            Tambah Sumber Dana
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {activeAccounts.map((acc) => (
            <div
              key={acc.id}
              className="tactile-card flex flex-col justify-between p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[#3B82F6]/45"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: `${acc.color}1c`,
                      color: acc.color,
                    }}
                  >
                    <DynamicIcon name={acc.icon} className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-medium text-[var(--color-text-primary)]">
                      {acc.name}
                    </h3>
                    <p className="font-mono text-[11px] text-[var(--color-text-secondary)]">
                      {ACCOUNT_TYPE_LABELS[acc.type]} ·{" "}
                      {ACCOUNT_TYPE_CODE[acc.type]}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(acc)}
                    className="rounded-md p-1.5 text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-nested)] hover:text-[var(--color-text-primary)]"
                    aria-label={`Edit ${acc.name}`}
                  >
                    <Pencil className="h-4 w-4" strokeWidth={1.6} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(acc)}
                    className="rounded-md p-1.5 text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-expense-bg)] hover:text-[var(--color-expense)]"
                    aria-label={
                      acc.transaction_count > 0
                        ? `Arsipkan ${acc.name}`
                        : `Hapus ${acc.name}`
                    }
                  >
                    {acc.transaction_count > 0 ? (
                      <Archive className="h-4 w-4" strokeWidth={1.6} />
                    ) : (
                      <Trash2 className="h-4 w-4" strokeWidth={1.6} />
                    )}
                  </button>
                </div>
              </div>

              <div className="mt-5 border-t border-[var(--color-border)] pt-4">
                <span className="tactile-label">Saldo</span>
                <p
                  className={`tabular-nums mt-1.5 font-mono text-xl font-semibold ${
                    acc.current_balance < 0
                      ? "text-[var(--color-expense)]"
                      : "text-[var(--color-text-primary)]"
                  }`}
                >
                  {formatIDR(acc.current_balance)}
                </p>
                <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-[var(--color-text-secondary)]">
                  <span className="tabular-nums">
                    AWAL {formatIDR(acc.initial_balance)}
                  </span>
                  <span className="tabular-nums">{acc.transaction_count} TX</span>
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
            className="font-mono text-xs font-semibold text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
          >
            {showArchived ? "Sembunyikan" : "Tampilkan"} diarsipkan (
            {archivedAccounts.length})
          </button>

          {showArchived && (
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {archivedAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className="tactile-nested flex items-center justify-between p-4"
                >
                  <div>
                    <p className="text-sm font-medium text-[var(--color-text-secondary)]">
                      {acc.name}
                    </p>
                    <p className="tabular-nums font-mono text-xs text-[var(--color-text-muted)]">
                      {ACCOUNT_TYPE_LABELS[acc.type]} ·{" "}
                      {formatIDR(acc.current_balance)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleArchiveToggle(acc)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-card-top)] px-3 text-xs font-medium text-[var(--color-text-primary)] transition-colors hover:border-[#3B82F6]/50"
                  >
                    <ArchiveRestore className="h-3.5 w-3.5" strokeWidth={1.6} />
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
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="tactile-card max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl p-6 sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-base font-medium text-[var(--color-text-primary)]">
                {editing ? "Edit Sumber Dana" : "Tambah Sumber Dana"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-nested)] hover:text-[var(--color-text-primary)]"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-lg border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] px-3 py-2 text-sm text-[var(--color-expense)]">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="tactile-label mb-2 block">Nama</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="BCA, GoPay, Bibit"
                  className="tactile-input h-10 w-full px-3 text-sm"
                />
              </div>

              <div>
                <label className="tactile-label mb-2 block">Jenis</label>
                <div className="grid grid-cols-3 gap-2">
                  {ACCOUNT_TYPES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setType(t)}
                      className={`h-9 rounded-lg border text-xs transition-colors ${
                        type === t
                          ? "border-[#3B82F6] bg-[#3B82F6]/15 font-medium text-[#3B82F6]"
                          : "border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                      }`}
                    >
                      {ACCOUNT_TYPE_LABELS[t]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="tactile-label mb-2 block">Saldo Awal (Rp)</label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-[var(--color-text-secondary)]">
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
                    className="tactile-input tabular-nums h-10 w-full pl-10 pr-3 font-mono text-sm font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="tactile-label mb-2 block">Ikon</label>
                <div className="grid grid-cols-4 gap-2">
                  {ACCOUNT_ICON_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setIcon(opt.key)}
                      className={`flex flex-col items-center gap-1 rounded-lg border p-2 text-[11px] transition-colors ${
                        icon === opt.key
                          ? "border-[#3B82F6] bg-[#3B82F6]/15 text-[#3B82F6]"
                          : "border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                      }`}
                    >
                      <DynamicIcon name={opt.key} className="h-4 w-4" />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="tactile-label mb-2 block">Warna Penanda</label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => setColor(swatch)}
                      className={`h-7 w-7 rounded-full transition-opacity ${
                        color === swatch
                          ? "ring-2 ring-[var(--color-text-primary)] ring-offset-2 ring-offset-[var(--color-card-top)]"
                          : "hover:opacity-80"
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
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#3B82F6] text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition-colors hover:bg-[#2563EB] disabled:opacity-60"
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
