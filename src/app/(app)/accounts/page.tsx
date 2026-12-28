"use client";

import { useMemo, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  Loader2,
  Pencil,
  Plus,
  Trash2,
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
    setColor("#047857");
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
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs text-[#737373]">
            {activeAccounts.length} aktif
          </p>
          <h1 className="mt-1 text-[28px] font-medium leading-[1.15] text-[#171717]">
            Sumber dana
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-[#047857] px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#065f46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]/40 focus-visible:ring-offset-2"
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          Tambah sumber dana
        </button>
      </div>

      {/* Total Balance Summary */}
      <div className="rounded-xl border border-black/[0.08] bg-white p-6">
        <p className="text-xs text-[#737373]">Total saldo aktif</p>
        <p className="tabular-nums mt-2 text-[32px] font-medium leading-none text-[#171717]">
          {formatIDR(totalBalance)}
        </p>

        {summaryByType.length > 0 && (
          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-black/[0.06] pt-4 sm:grid-cols-4">
            {summaryByType.map((item) => (
              <div key={item.type}>
                <p className="text-xs text-[#737373]">
                  {item.label} ({item.count})
                </p>
                <p className="tabular-nums mt-1 text-sm font-medium text-[#171717]">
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
              className="h-36 animate-pulse rounded-xl border border-black/[0.08] bg-white"
            />
          ))}
        </div>
      ) : activeAccounts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-black/[0.12] bg-white p-10 text-center">
          <p className="text-sm font-medium text-[#171717]">
            Belum ada sumber dana aktif
          </p>
          <p className="mt-1 text-xs text-[#737373]">
            Tambahkan rekening bank, e-wallet, atau portofolio investasi
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-[#047857] px-4 text-sm font-medium text-white transition-colors hover:bg-[#065f46]"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            Tambah sumber dana
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {activeAccounts.map((acc) => (
            <div
              key={acc.id}
              className="flex flex-col justify-between rounded-xl border border-black/[0.08] bg-white p-5 transition-colors duration-150 hover:border-black/[0.16]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: acc.color }}
                  />
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-medium text-[#171717]">
                      {acc.name}
                    </h3>
                    <p className="text-xs text-[#737373]">
                      {ACCOUNT_TYPE_LABELS[acc.type]}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(acc)}
                    className="rounded-md p-1.5 text-[#737373] transition-colors hover:bg-[#f4f4f5] hover:text-[#171717]"
                    aria-label={`Edit ${acc.name}`}
                  >
                    <Pencil className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(acc)}
                    className="rounded-md p-1.5 text-[#737373] transition-colors hover:bg-red-50 hover:text-[#dc2626]"
                    aria-label={
                      acc.transaction_count > 0
                        ? `Arsipkan ${acc.name}`
                        : `Hapus ${acc.name}`
                    }
                  >
                    {acc.transaction_count > 0 ? (
                      <Archive className="h-4 w-4" strokeWidth={1.5} />
                    ) : (
                      <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                    )}
                  </button>
                </div>
              </div>

              <div className="mt-5 border-t border-black/[0.06] pt-4">
                <p className="text-xs text-[#737373]">Saldo saat ini</p>
                <p
                  className={`tabular-nums mt-1 text-xl font-medium ${
                    acc.current_balance < 0
                      ? "text-[#dc2626]"
                      : "text-[#171717]"
                  }`}
                >
                  {formatIDR(acc.current_balance)}
                </p>
                <div className="mt-2 flex items-center justify-between text-xs text-[#737373]">
                  <span className="tabular-nums">
                    Awal {formatIDR(acc.initial_balance)}
                  </span>
                  <span className="tabular-nums font-mono">
                    {acc.transaction_count} tx
                  </span>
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
            className="text-xs font-medium text-[#525252] transition-colors hover:text-[#171717]"
          >
            {showArchived ? "Sembunyikan" : "Tampilkan"} diarsipkan (
            {archivedAccounts.length})
          </button>

          {showArchived && (
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {archivedAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex items-center justify-between rounded-xl border border-dashed border-black/[0.12] bg-[#fafafa] p-4"
                >
                  <div>
                    <p className="text-sm font-medium text-[#525252]">
                      {acc.name}
                    </p>
                    <p className="tabular-nums text-xs text-[#737373]">
                      {ACCOUNT_TYPE_LABELS[acc.type]} —{" "}
                      {formatIDR(acc.current_balance)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleArchiveToggle(acc)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-black/[0.08] bg-white px-3 text-xs font-medium text-[#171717] transition-colors hover:bg-[#f4f4f5]"
                  >
                    <ArchiveRestore className="h-3.5 w-3.5" strokeWidth={1.5} />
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
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-black/[0.08] bg-white p-6 shadow-[0_8px_24px_rgba(0,0,0,0.08)] sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-[15px] font-medium text-[#171717]">
                {editing ? "Edit sumber dana" : "Tambah sumber dana"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-[#737373] transition-colors hover:bg-[#f4f4f5] hover:text-[#171717]"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-[#dc2626]">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-2 block text-xs text-[#525252]">
                  Nama sumber dana
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="BCA, GoPay, Bibit"
                  className="h-10 w-full rounded-lg border border-black/[0.08] bg-white px-3 text-sm text-[#171717] placeholder:text-[#737373] outline-none transition-colors focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs text-[#525252]">
                  Jenis
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {ACCOUNT_TYPES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setType(t)}
                      className={`h-9 rounded-lg border text-xs transition-colors ${
                        type === t
                          ? "border-[#171717] bg-[#171717] font-medium text-white"
                          : "border-black/[0.08] bg-white text-[#525252] hover:bg-[#f4f4f5]"
                      }`}
                    >
                      {ACCOUNT_TYPE_LABELS[t]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs text-[#525252]">
                  Saldo awal (Rp)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-[#737373]">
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
                    className="tabular-nums h-10 w-full rounded-lg border border-black/[0.08] bg-white pl-10 pr-3 text-sm font-medium text-[#171717] outline-none transition-colors focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs text-[#525252]">
                  Ikon
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {ACCOUNT_ICON_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setIcon(opt.key)}
                      className={`flex flex-col items-center gap-1 rounded-lg border p-2 text-[11px] transition-colors ${
                        icon === opt.key
                          ? "border-[#171717] bg-[#171717] text-white"
                          : "border-black/[0.08] bg-white text-[#525252] hover:bg-[#f4f4f5]"
                      }`}
                    >
                      <DynamicIcon name={opt.key} className="h-4 w-4" />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs text-[#525252]">
                  Warna penanda
                </label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => setColor(swatch)}
                      className={`h-7 w-7 rounded-full transition-opacity ${
                        color === swatch
                          ? "ring-2 ring-[#171717] ring-offset-2"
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
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#047857] text-sm font-medium text-white transition-colors hover:bg-[#065f46] disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {editing ? "Simpan perubahan" : "Tambah sumber dana"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
