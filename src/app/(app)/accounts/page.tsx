"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Archive,
  ArchiveRestore,
  ChevronRight,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAppData } from "@/components/AppShell";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { CountUpIDR } from "@/components/ui/CountUpIDR";
import { BalanceToggle } from "@/components/ui/BalanceToggle";
import {
  formatCurrencyInput,
  formatIDR,
  parseCurrencyInput,
} from "@/lib/format";
import {
  ACCOUNT_ICON_OPTIONS,
  ACCOUNT_TYPE_DEFAULT_ICON,
  COLOR_SWATCHES,
  DynamicIcon,
} from "@/lib/icons";
import {
  BrandLogo,
  INSTITUTION_PRESETS,
  getInstitutionsByType,
} from "@/lib/institutions";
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
    startNavigation,
    confirm,
    toast,
  } = useAppData();
  const [showArchived, setShowArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AccountWithBalance | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>("BANK");
  const [initialBalance, setInitialBalance] = useState(0);
  const [color, setColor] = useState(COLOR_SWATCHES[0]);
  const [icon, setIcon] = useState("landmark");
  const [isCustomPlatform, setIsCustomPlatform] = useState(false);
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


  function openCreate(defaultType: AccountType = "BANK") {
    setEditing(null);
    setType(defaultType);
    setInitialBalance(0);
    const presets = getInstitutionsByType(defaultType);
    if (presets.length > 0) {
      const first = presets[0];
      setName(first.name);
      setColor(first.color);
      setIcon(`brand:${first.id}`);
      setIsCustomPlatform(false);
    } else {
      setName("");
      setColor(defaultType === "CASH" ? "#22c55e" : "#64748b");
      setIcon(ACCOUNT_TYPE_DEFAULT_ICON[defaultType] ?? "wallet");
      setIsCustomPlatform(true);
    }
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
    const isBrand = acc.icon.startsWith("brand:");
    const matchingPreset = isBrand
      ? INSTITUTION_PRESETS.find((p) => `brand:${p.id}` === acc.icon)
      : null;
    setIsCustomPlatform(
      !matchingPreset ||
        matchingPreset.name.toLowerCase() !== acc.name.trim().toLowerCase()
    );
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
      toast(
        editing
          ? "Sumber dana berhasil diperbarui"
          : "Sumber dana berhasil ditambahkan",
        "success"
      );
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
      const confirmArchive = await confirm({
        title: "Arsipkan Sumber Dana",
        message: `"${acc.name}" sudah memiliki ${acc.transaction_count} transaksi sehingga tidak dapat dihapus permanen. Arsipkan sumber dana ini saja?`,
        confirmLabel: "Ya, Arsipkan",
        cancelLabel: "Batal",
        variant: "warning",
      });
      if (confirmArchive) {
        await handleArchiveToggle(acc);
        toast(`"${acc.name}" telah diarsipkan`, "info");
      }
      return;
    }

    const ok = await confirm({
      title: "Hapus Sumber Dana",
      message: `Hapus sumber dana "${acc.name}" secara permanen? Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: "Ya, Hapus",
      cancelLabel: "Batal",
      variant: "danger",
    });
    if (!ok) return;

    const supabase = createClient();
    const { error: err } = await supabase
      .from("accounts")
      .delete()
      .eq("id", acc.id);
    if (err) {
      toast(err.message, "error");
      return;
    }
    toast(`"${acc.name}" berhasil dihapus`, "success");
    await refreshAll();
  }

  const groupedAccounts = useMemo(() => {
    // Tunai (CASH) digabung ke grup "Lainnya" (OTHER), misal uang tunai & piutang
    const typesToShow: AccountType[] = ["BANK", "EWALLET", "INVESTMENT", "OTHER"];

    return typesToShow.map((t) => {
      const items = activeAccounts.filter((a) =>
        t === "OTHER" ? a.type === "OTHER" || a.type === "CASH" : a.type === t
      );
      const total = items.reduce((sum, a) => sum + a.current_balance, 0);
      return {
        type: t,
        label: t === "OTHER" ? "Lainnya" : ACCOUNT_TYPE_LABELS[t],
        code: t === "OTHER" ? "OTH" : ACCOUNT_TYPE_CODE[t],
        icon:
          t === "BANK"
            ? "landmark"
            : t === "EWALLET"
              ? "smartphone"
              : t === "INVESTMENT"
                ? "trending-up"
                : "wallet",
        accent:
          t === "BANK"
            ? "#3B82F6"
            : t === "EWALLET"
              ? "#0ea5e9"
              : t === "INVESTMENT"
                ? "#8b5cf6"
                : "#22c55e",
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
      <div className="animate-card-in tactile-card min-w-0 p-6">
        <div className="flex items-center justify-between gap-2">
          <span className="tactile-label">Total Saldo Aktif</span>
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
        <p className="tabular-nums mt-4 break-words font-mono text-2xl font-semibold leading-tight tracking-tight text-[var(--color-text-primary)] sm:text-3xl">
          <CountUpIDR value={totalBalance} masked={!showBalance} />
        </p>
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
                      className="tactile-nested flex items-center justify-between gap-2 px-3 py-2 transition-colors hover:border-[#3B82F6]/45"
                    >
                      <Link
                        href={`/accounts/${acc.id}`}
                        onClick={() => startNavigation(`/accounts/${acc.id}`)}
                        className="group flex min-w-0 flex-1 items-center justify-between gap-2"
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
                            <p className="flex items-center gap-1 truncate text-xs font-medium text-[var(--color-text-primary)] transition-colors group-hover:text-[#3B82F6]">
                              <span className="truncate">{acc.name}</span>
                              <ChevronRight
                                className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
                                strokeWidth={1.8}
                              />
                            </p>
                            <p className="tabular-nums font-mono text-[10px] text-[var(--color-text-secondary)]">
                              {acc.transaction_count} tx · Lihat mutasi
                            </p>
                          </div>
                        </div>

                        <span
                          className={`tabular-nums shrink-0 font-mono text-xs font-semibold ${
                            acc.current_balance < 0 && showBalance
                              ? "text-[var(--color-expense)]"
                              : "text-[var(--color-text-primary)]"
                          }`}
                        >
                          {showBalance
                            ? formatIDR(acc.current_balance)
                            : "Rp ••••••"}
                        </span>
                      </Link>

                      <div className="flex shrink-0 items-center border-l border-[var(--color-border)] pl-1.5">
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
                  ))
                )}

                <button
                  type="button"
                  onClick={() => openCreate(group.type)}
                  className="flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[var(--color-border)] text-xs font-medium text-[var(--color-text-secondary)] transition-colors hover:border-[#3B82F6]/45 hover:text-[#3B82F6] sm:h-8"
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
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-card-top)] px-3.5 text-xs font-medium text-[var(--color-text-primary)] transition-colors hover:border-[#3B82F6]/50 sm:h-8 sm:px-3"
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
      <ModalPortal open={modalOpen} onClose={() => setModalOpen(false)}>
        <div
          className="animate-panel-in tactile-card flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Fixed Header */}
          <div className="flex shrink-0 items-center justify-between border-b border-[var(--color-border)] px-6 py-4">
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

          {/* Scrollable Body */}
          <form
            id="account-form"
            onSubmit={handleSubmit}
            className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5"
          >
            {error && (
              <div className="rounded-lg border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] px-3 py-2 text-sm text-[var(--color-expense)]">
                {error}
              </div>
            )}

            {/* 1. Pilih Kategori Sumber Dana */}
            <div>
              <label className="tactile-label mb-2 block">Kategori</label>
              <div className="grid grid-cols-3 gap-2">
                {ACCOUNT_TYPES.map((t) => {
                  const defaultIcon = ACCOUNT_TYPE_DEFAULT_ICON[t] ?? "wallet";
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setType(t);
                        const presets = getInstitutionsByType(t);
                        if (presets.length > 0) {
                          const first = presets[0];
                          setName(first.name);
                          setColor(first.color);
                          setIcon(`brand:${first.id}`);
                          setIsCustomPlatform(false);
                        } else {
                          setIsCustomPlatform(true);
                          if (
                            INSTITUTION_PRESETS.some(
                              (p) =>
                                p.name.toLowerCase() ===
                                name.trim().toLowerCase()
                            )
                          ) {
                            setName("");
                          }
                          setIcon(
                            t === "OTHER"
                              ? ACCOUNT_ICON_OPTIONS.some((o) => o.key === icon)
                                ? icon
                                : "wallet"
                              : defaultIcon
                          );
                        }
                      }}
                      className={`flex h-10 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs transition-colors ${
                        type === t
                          ? "border-[#3B82F6] bg-[#3B82F6]/15 font-medium text-[#3B82F6]"
                          : "border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                      }`}
                    >
                      <DynamicIcon
                        name={defaultIcon}
                        className="h-3.5 w-3.5 shrink-0"
                      />
                      <span className="truncate">{ACCOUNT_TYPE_LABELS[t]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Pilih Jenis Platform (untuk Bank / E-Wallet / Investasi) */}
            {(type === "BANK" ||
              type === "EWALLET" ||
              type === "INVESTMENT") && (
              <div className="animate-field-in">
                <label className="tactile-label mb-2 block">
                  Pilih {ACCOUNT_TYPE_LABELS[type]}
                </label>
                <div className="max-h-[168px] overflow-y-auto pr-1">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {getInstitutionsByType(type).map((preset) => {
                      const brandKey = `brand:${preset.id}`;
                      const selected = !isCustomPlatform && icon === brandKey;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setIsCustomPlatform(false);
                            setIcon(brandKey);
                            setColor(preset.color);
                            setName(preset.name);
                          }}
                          className={`flex h-10 items-center gap-2 rounded-lg border px-2.5 text-left text-xs transition-colors ${
                            selected
                              ? "border-[#3B82F6] bg-[#3B82F6]/15 font-medium text-[var(--color-text-primary)]"
                              : "border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text-primary)]"
                          }`}
                        >
                          <BrandLogo
                            brandId={preset.id}
                            className="h-5 w-5 shrink-0"
                          />
                          <span className="truncate">{preset.name}</span>
                        </button>
                      );
                    })}

                    {/* Opsi Input Lainnya jika platform belum ada di master */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomPlatform(true);
                        setIcon(ACCOUNT_TYPE_DEFAULT_ICON[type] ?? "wallet");
                        if (
                          INSTITUTION_PRESETS.some(
                            (p) =>
                              p.name.toLowerCase() ===
                              name.trim().toLowerCase()
                          )
                        ) {
                          setName("");
                        }
                      }}
                      className={`flex h-10 items-center gap-2 rounded-lg border px-2.5 text-left text-xs transition-colors ${
                        isCustomPlatform
                          ? "border-[#3B82F6] bg-[#3B82F6]/15 font-medium text-[#3B82F6]"
                          : "border-dashed border-[var(--color-border-strong)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                      }`}
                    >
                      <Plus className="h-4 w-4 shrink-0" strokeWidth={1.7} />
                      <span className="truncate">Lainnya</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 3. Input Nama tampil jika pilih Lainnya / Tunai / Kategori Lainnya, atau saat mengedit akun */}
            {(Boolean(editing) ||
              isCustomPlatform ||
              type === "CASH" ||
              type === "OTHER") && (
              <div className="animate-field-in">
                <label className="tactile-label mb-2 block">
                  Nama Sumber Dana
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={
                    type === "CASH"
                      ? "Dompet Harian, Kas Rumah"
                      : type === "OTHER"
                        ? "Piutang Teman, Tabungan Nikah"
                        : `Nama ${ACCOUNT_TYPE_LABELS[type]} lainnya`
                  }
                  className="tactile-input h-11 w-full px-3 text-sm sm:h-10"
                />
              </div>
            )}

            {type === "OTHER" && (
              <div className="animate-field-in">
                <label className="tactile-label mb-2 block">Pilih Ikon</label>
                <div className="grid grid-cols-6 gap-2">
                  {ACCOUNT_ICON_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setIcon(opt.key)}
                      title={opt.label}
                      aria-label={opt.label}
                      className={`flex h-10 items-center justify-center rounded-lg border transition-colors ${
                        icon === opt.key
                          ? "border-[#3B82F6] bg-[#3B82F6]/15 text-[#3B82F6]"
                          : "border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                      }`}
                    >
                      <DynamicIcon name={opt.key} className="h-4.5 w-4.5" />
                    </button>
                  ))}
                </div>
              </div>
            )}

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
                  className="tactile-input tabular-nums h-11 w-full pl-10 pr-3 font-mono text-sm font-semibold sm:h-10"
                />
              </div>
            </div>

            {(isCustomPlatform || type === "CASH" || type === "OTHER") && (
              <div className="animate-field-in">
                <label className="tactile-label mb-2 block">Warna Penanda</label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => setColor(swatch)}
                      className={`h-9 w-9 rounded-full transition-opacity sm:h-7 sm:w-7 ${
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
            )}
          </form>

          {/* Fixed Footer */}
          <div className="shrink-0 border-t border-[var(--color-border)] bg-[var(--color-card-top)] px-6 py-4">
            <button
              type="submit"
              form="account-form"
              disabled={saving}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#3B82F6] text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition-colors hover:bg-[#2563EB] disabled:opacity-60 sm:h-10"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? "Simpan Perubahan" : "Tambah Sumber Dana"}
            </button>
          </div>
        </div>
      </ModalPortal>
    </div>
  );
}
