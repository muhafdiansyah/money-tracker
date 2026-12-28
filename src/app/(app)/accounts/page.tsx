"use client";

import { useMemo, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  Eye,
  EyeOff,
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
  const {
    accounts,
    loadingMeta,
    showBalance,
    toggleShowBalance,
    refreshAll,
  } = useAppData();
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

  function openCreate(defaultType: AccountType = "BANK") {
    setEditing(null);
    setName("");
    setType(defaultType);
    setInitialBalance(0);
    setColor(
      defaultType === "BANK"
        ? "#3B82F6"
        : defaultType === "EWALLET"
          ? "#0ea5e9"
          : defaultType === "INVESTMENT"
            ? "#8b5cf6"
            : "#22c55e"
    );
    setIcon(
      defaultType === "BANK"
        ? "landmark"
        : defaultType === "EWALLET"
          ? "smartphone"
          : defaultType === "INVESTMENT"
            ? "trending-up"
            : "banknote"
    );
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

  const groupedAccounts = useMemo(() => {
    const coreTypes: AccountType[] = ["BANK", "EWALLET", "INVESTMENT", "CASH"];
    const hasOther = activeAccounts.some((a) => a.type === "OTHER");
    const typesToShow: AccountType[] = hasOther
      ? [...coreTypes, "OTHER"]
      : coreTypes;

    return typesToShow.map((t) => {
      const items = activeAccounts.filter((a) => a.type === t);
      const total = items.reduce((sum, a) => sum + a.current_balance, 0);
      return {
        type: t,
        label: ACCOUNT_TYPE_LABELS[t],
        code: ACCOUNT_TYPE_CODE[t],
        icon:
          t === "BANK"
            ? "landmark"
            : t === "EWALLET"
              ? "smartphone"
              : t === "INVESTMENT"
                ? "trending-up"
                : t === "CASH"
                  ? "banknote"
                  : "wallet",
        accent:
          t === "BANK"
            ? "#3B82F6"
            : t === "EWALLET"
              ? "#0ea5e9"
              : t === "INVESTMENT"
                ? "#8b5cf6"
                : t === "CASH"
                  ? "#22c55e"
                  : "#64748b",
        items,
        total,
      };
    });
  }, [activeAccounts]);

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
          onClick={() => openCreate("BANK")}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#3B82F6] px-4 text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_18px_-6px_rgba(59,130,246,0.55)] transition-[background-color,transform] duration-150 hover:bg-[#2563EB] active:translate-y-px"
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          Tambah Sumber Dana
        </button>
      </div>

      {/* Total Balance Summary */}
      <div className="tactile-card p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#3B82F6]/25 bg-[#3B82F6]/12 text-[#3B82F6]">
              <Wallet className="h-4 w-4" strokeWidth={1.6} />
            </span>
            <span className="tactile-label">Total Saldo Aktif</span>
          </div>
          <button
            type="button"
            onClick={toggleShowBalance}
            aria-label={showBalance ? "Sembunyikan saldo" : "Tampilkan saldo"}
            title={showBalance ? "Sembunyikan saldo" : "Tampilkan saldo"}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] px-2.5 text-xs font-medium text-[var(--color-text-secondary)] transition-colors hover:border-[#3B82F6]/45 hover:text-[#3B82F6]"
          >
            {showBalance ? (
              <EyeOff className="h-3.5 w-3.5" strokeWidth={1.6} />
            ) : (
              <Eye className="h-3.5 w-3.5" strokeWidth={1.6} />
            )}
            <span>{showBalance ? "Sembunyikan" : "Tampilkan"}</span>
          </button>
        </div>
        <p className="tabular-nums mt-3 text-[34px] font-medium leading-none tracking-tight text-[var(--color-text-primary)] sm:text-[40px]">
          {showBalance ? formatIDR(totalBalance) : "Rp ••••••"}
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
                  {showBalance ? formatIDR(item.total) : "Rp ••••••"}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Grouped Accounts Cards (Bank, E-Wallet, Investasi, Tunai) */}
      {loadingMeta ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="tactile-card h-44 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {groupedAccounts.map((group) => (
            <section
              key={group.type}
              className="tactile-card flex flex-col p-4 sm:p-5"
            >
              {/* Group Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                    style={{
                      backgroundColor: `${group.accent}1c`,
                      color: group.accent,
                    }}
                  >
                    <DynamicIcon name={group.icon} className="h-4.5 w-4.5" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-medium text-[var(--color-text-primary)]">
                        {group.label}
                      </h2>
                      <span className="rounded-full border border-[var(--color-border)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--color-text-secondary)]">
                        {group.code}
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-[var(--color-text-secondary)]">
                      {group.items.length} akun
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <p className="tactile-label text-[10px]">Total</p>
                  <p
                    className={`tabular-nums mt-0.5 font-mono text-base font-semibold ${
                      group.total < 0 && showBalance
                        ? "text-[var(--color-expense)]"
                        : "text-[var(--color-text-primary)]"
                    }`}
                  >
                    {showBalance ? formatIDR(group.total) : "Rp ••••••"}
                  </p>
                </div>
              </div>

              {/* Detail per Account inside Group Card */}
              <div className="mt-3.5 space-y-2 border-t border-[var(--color-border)] pt-3.5">
                {group.items.length === 0 ? (
                  <p className="py-2 text-center font-mono text-[11px] text-[var(--color-text-muted)]">
                    Belum ada akun {group.label.toLowerCase()}
                  </p>
                ) : (
                  group.items.map((acc) => (
                    <div
                      key={acc.id}
                      className="tactile-nested flex items-center justify-between gap-2 px-3 py-2 transition-colors hover:border-[var(--color-border-strong)]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
                          style={{
                            backgroundColor: `${acc.color}1c`,
                            color: acc.color,
                          }}
                        >
                          <DynamicIcon name={acc.icon} className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-[var(--color-text-primary)]">
                            {acc.name}
                          </p>
                          <p className="tabular-nums font-mono text-[10px] text-[var(--color-text-secondary)]">
                            {acc.transaction_count} tx
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`tabular-nums font-mono text-xs font-semibold ${
                            acc.current_balance < 0 && showBalance
                              ? "text-[var(--color-expense)]"
                              : "text-[var(--color-text-primary)]"
                          }`}
                        >
                          {showBalance
                            ? formatIDR(acc.current_balance)
                            : "Rp ••••••"}
                        </span>
                        <div className="flex items-center">
                          <button
                            type="button"
                            onClick={() => openEdit(acc)}
                            className="rounded-md p-1 text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-card-top)] hover:text-[var(--color-text-primary)]"
                            aria-label={`Edit ${acc.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" strokeWidth={1.6} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(acc)}
                            className="rounded-md p-1 text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-expense-bg)] hover:text-[var(--color-expense)]"
                            aria-label={
                              acc.transaction_count > 0
                                ? `Arsipkan ${acc.name}`
                                : `Hapus ${acc.name}`
                            }
                          >
                            {acc.transaction_count > 0 ? (
                              <Archive
                                className="h-3.5 w-3.5"
                                strokeWidth={1.6}
                              />
                            ) : (
                              <Trash2
                                className="h-3.5 w-3.5"
                                strokeWidth={1.6}
                              />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}

                <button
                  type="button"
                  onClick={() => openCreate(group.type)}
                  className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[var(--color-border)] text-xs font-medium text-[var(--color-text-secondary)] transition-colors hover:border-[#3B82F6]/45 hover:text-[#3B82F6]"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.6} />
                  Tambah {group.label}
                </button>
              </div>
            </section>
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
                      {showBalance
                        ? formatIDR(acc.current_balance)
                        : "Rp ••••••"}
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
