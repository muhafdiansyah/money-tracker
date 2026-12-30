"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAppData } from "@/components/AppShell";
import { ModalPortal } from "@/components/ui/ModalPortal";
import {
  CATEGORY_ICON_OPTIONS,
  COLOR_SWATCHES,
  DynamicIcon,
} from "@/lib/icons";
import type { Category, CategoryType } from "@/types/database";

export default function CategoriesPage() {
  const { categories, loadingMeta, refreshAll, confirm, toast } = useAppData();
  const [activeTab, setActiveTab] = useState<CategoryType>("EXPENSE");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<CategoryType>("EXPENSE");
  const [icon, setIcon] = useState("utensils");
  const [color, setColor] = useState(COLOR_SWATCHES[0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === "EXPENSE"),
    [categories]
  );
  const incomeCategories = useMemo(
    () => categories.filter((c) => c.type === "INCOME"),
    [categories]
  );

  const visibleCategories =
    activeTab === "EXPENSE" ? expenseCategories : incomeCategories;

  function openCreate(defaultType: CategoryType) {
    setEditing(null);
    setName("");
    setType(defaultType);
    setIcon(defaultType === "INCOME" ? "briefcase" : "utensils");
    setColor(defaultType === "INCOME" ? "#22c55e" : "#ef4444");
    setError(null);
    setModalOpen(true);
  }

  function openEdit(cat: Category) {
    setEditing(cat);
    setName(cat.name);
    setType(cat.type);
    setIcon(cat.icon);
    setColor(cat.color);
    setError(null);
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Nama kategori wajib diisi");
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
        icon,
        color,
      };

      if (editing) {
        const { error: err } = await supabase
          .from("categories")
          .update(payload)
          .eq("id", editing.id);
        if (err) throw err;
      } else {
        const { error: err } = await supabase
          .from("categories")
          .insert(payload);
        if (err) throw err;
      }

      setActiveTab(type);
      await refreshAll();
      setModalOpen(false);
      toast(
        editing
          ? "Kategori berhasil diperbarui"
          : "Kategori berhasil ditambahkan",
        "success"
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan kategori"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(cat: Category) {
    const ok = await confirm({
      title: "Hapus Kategori",
      message: `Hapus kategori "${cat.name}"? Transaksi yang sudah ada tetap aman namun akan berlabel "Tanpa kategori".`,
      confirmLabel: "Ya, Hapus",
      cancelLabel: "Batal",
      variant: "danger",
    });
    if (!ok) return;

    const supabase = createClient();
    const { error: err } = await supabase
      .from("categories")
      .delete()
      .eq("id", cat.id);
    if (err) {
      toast(err.message, "error");
      return;
    }
    toast(`Kategori "${cat.name}" berhasil dihapus`, "success");
    await refreshAll();
  }

  return (
    <div className="animate-tactile-in space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[32px] font-medium leading-[1.08] tracking-tight text-[var(--color-text-primary)]">
            Kategori
          </h1>
        </div>
        <button
          type="button"
          onClick={() => openCreate(activeTab)}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#3B82F6] px-4 text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_18px_-6px_rgba(59,130,246,0.55)] transition-[background-color,transform] duration-150 hover:bg-[#2563EB] active:translate-y-px"
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          Tambah Kategori
        </button>
      </div>

      {/* Tabs Pengeluaran vs Pemasukan */}
      <div className="relative grid w-full grid-cols-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] p-1 font-mono text-[11px] sm:inline-grid sm:w-auto">
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-md transition-[transform,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            activeTab === "EXPENSE"
              ? "bg-[var(--color-expense-bg)]"
              : "bg-[var(--color-income-bg)]"
          }`}
          style={{
            transform:
              activeTab === "EXPENSE" ? "translateX(0%)" : "translateX(100%)",
          }}
        />
        <button
          type="button"
          onClick={() => setActiveTab("EXPENSE")}
          className={`relative z-10 flex h-10 items-center justify-center gap-2 rounded-md px-4 font-semibold transition-colors duration-200 sm:h-9 ${
            activeTab === "EXPENSE"
              ? "text-[var(--color-expense)]"
              : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          }`}
        >
          <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Pengeluaran</span>
          <span className="tabular-nums opacity-80">
            {expenseCategories.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("INCOME")}
          className={`relative z-10 flex h-10 items-center justify-center gap-2 rounded-md px-4 font-semibold transition-colors duration-200 sm:h-9 ${
            activeTab === "INCOME"
              ? "text-[var(--color-income)]"
              : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          }`}
        >
          <ArrowDownLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Pemasukan</span>
          <span className="tabular-nums opacity-80">
            {incomeCategories.length}
          </span>
        </button>
      </div>

      {/* Category Grid */}
      {loadingMeta ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="tactile-card h-20 animate-pulse" />
          ))}
        </div>
      ) : visibleCategories.length === 0 ? (
        <div className="tactile-card border-dashed p-10 text-center">
          <p className="text-sm font-medium text-[var(--color-text-primary)]">
            Belum ada kategori{" "}
            {activeTab === "EXPENSE" ? "pengeluaran" : "pemasukan"}
          </p>
          <button
            type="button"
            onClick={() => openCreate(activeTab)}
            className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-[#3B82F6] px-4 text-sm font-medium text-white hover:bg-[#2563EB]"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            Buat Kategori Pertama
          </button>
        </div>
      ) : (
        <div
          key={activeTab}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {visibleCategories.map((cat, idx) => (
            <div
              key={cat.id}
              className="animate-field-in tactile-card flex h-20 items-center justify-between px-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[var(--color-border-strong)]"
              style={{ animationDelay: `${Math.min(idx * 45, 360)}ms` }}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: `${cat.color}1c`,
                    color: cat.color,
                  }}
                >
                  <DynamicIcon name={cat.icon} className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[var(--color-text-primary)]">
                    {cat.name}
                  </p>
                  <p
                    className={`font-mono text-[11px] font-semibold ${
                      cat.type === "INCOME"
                        ? "text-[var(--color-income)]"
                        : "text-[var(--color-expense)]"
                    }`}
                  >
                    {cat.type === "INCOME" ? "PEMASUKAN" : "PENGELUARAN"}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => openEdit(cat)}
                  className="rounded-md p-1.5 text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-nested)] hover:text-[var(--color-text-primary)]"
                  aria-label={`Edit ${cat.name}`}
                >
                  <Pencil className="h-4 w-4" strokeWidth={1.6} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(cat)}
                  className="rounded-md p-1.5 text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-expense-bg)] hover:text-[var(--color-expense)]"
                  aria-label={`Hapus ${cat.name}`}
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.6} />
                </button>
              </div>
            </div>
          ))}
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
              {editing ? "Edit Kategori" : "Tambah Kategori"}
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
            id="category-form"
            onSubmit={handleSubmit}
            className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5"
          >
            {error && (
              <div className="rounded-lg border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] px-3 py-2 text-sm text-[var(--color-expense)]">
                {error}
              </div>
            )}

            <div>
              <label className="tactile-label mb-2 block">Jenis</label>
              <div className="relative grid grid-cols-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] p-1 font-mono text-[11px]">
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-md transition-[transform,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    type === "EXPENSE"
                      ? "bg-[var(--color-expense-bg)]"
                      : "bg-[var(--color-income-bg)]"
                  }`}
                  style={{
                    transform:
                      type === "EXPENSE"
                        ? "translateX(0%)"
                        : "translateX(100%)",
                  }}
                />
                <button
                  type="button"
                  onClick={() => setType("EXPENSE")}
                  className={`relative z-10 flex h-10 items-center justify-center gap-1.5 rounded-md font-semibold transition-colors duration-200 sm:h-8 ${
                    type === "EXPENSE"
                      ? "text-[var(--color-expense)]"
                      : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                  }`}
                >
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Pengeluaran
                </button>
                <button
                  type="button"
                  onClick={() => setType("INCOME")}
                  className={`relative z-10 flex h-10 items-center justify-center gap-1.5 rounded-md font-semibold transition-colors duration-200 sm:h-8 ${
                    type === "INCOME"
                      ? "text-[var(--color-income)]"
                      : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                  }`}
                >
                  <ArrowDownLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Pemasukan
                </button>
              </div>
            </div>

            <div>
              <label className="tactile-label mb-2 block">Nama Kategori</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  type === "INCOME" ? "Gaji, Dividen" : "Makan, Transport"
                }
                className="tactile-input h-11 w-full px-3 text-sm sm:h-10"
              />
            </div>

            <div>
              <label className="tactile-label mb-2 block">Ikon</label>
              <div className="grid grid-cols-6 gap-2">
                {CATEGORY_ICON_OPTIONS.map((opt) => (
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

            <div>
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
          </form>

          {/* Fixed Footer */}
          <div className="shrink-0 border-t border-[var(--color-border)] bg-[var(--color-card-top)] px-6 py-4">
            <button
              type="submit"
              form="category-form"
              disabled={saving}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#3B82F6] text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition-colors hover:bg-[#2563EB] disabled:opacity-60 sm:h-10"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? "Simpan Perubahan" : "Simpan Kategori"}
            </button>
          </div>
        </div>
      </ModalPortal>
    </div>
  );
}
