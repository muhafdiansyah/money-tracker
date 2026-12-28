"use client";

import { useMemo, useState } from "react";
import { Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAppData } from "@/components/AppShell";
import {
  CATEGORY_ICON_OPTIONS,
  COLOR_SWATCHES,
  DynamicIcon,
} from "@/lib/icons";
import type { Category, CategoryType } from "@/types/database";

export default function CategoriesPage() {
  const { categories, loadingMeta, refreshAll } = useAppData();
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
    setColor(defaultType === "INCOME" ? "#047857" : "#d97706");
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
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan kategori"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(cat: Category) {
    if (
      !window.confirm(
        `Hapus kategori "${cat.name}"? Transaksi yang sudah ada tetap aman namun akan berlabel "Tanpa kategori".`
      )
    ) {
      return;
    }

    const supabase = createClient();
    const { error: err } = await supabase
      .from("categories")
      .delete()
      .eq("id", cat.id);
    if (err) {
      window.alert(err.message);
      return;
    }
    await refreshAll();
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs text-[#737373]">
            {expenseCategories.length + incomeCategories.length} kategori
          </p>
          <h1 className="mt-1 text-[28px] font-medium leading-[1.15] text-[#171717]">
            Kategori
          </h1>
        </div>
        <button
          type="button"
          onClick={() => openCreate(activeTab)}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-[#047857] px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#065f46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]/40 focus-visible:ring-offset-2"
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          Tambah kategori
        </button>
      </div>

      {/* Tabs Pengeluaran vs Pemasukan */}
      <div className="inline-grid grid-cols-2 gap-1 rounded-lg border border-black/[0.08] bg-[#f4f4f5] p-1">
        <button
          type="button"
          onClick={() => setActiveTab("EXPENSE")}
          className={`flex h-8 items-center justify-center gap-2 rounded-md px-4 text-xs transition-colors duration-150 ${
            activeTab === "EXPENSE"
              ? "bg-white font-medium text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
              : "text-[#525252] hover:text-[#171717]"
          }`}
        >
          <span>Pengeluaran</span>
          <span className="tabular-nums font-mono text-[#737373]">
            {expenseCategories.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("INCOME")}
          className={`flex h-8 items-center justify-center gap-2 rounded-md px-4 text-xs transition-colors duration-150 ${
            activeTab === "INCOME"
              ? "bg-white font-medium text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
              : "text-[#525252] hover:text-[#171717]"
          }`}
        >
          <span>Pemasukan</span>
          <span className="tabular-nums font-mono text-[#737373]">
            {incomeCategories.length}
          </span>
        </button>
      </div>

      {/* Category List */}
      {loadingMeta ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-16 animate-pulse rounded-xl border border-black/[0.08] bg-white"
            />
          ))}
        </div>
      ) : visibleCategories.length === 0 ? (
        <div className="rounded-xl border border-dashed border-black/[0.12] bg-white p-10 text-center">
          <p className="text-sm font-medium text-[#171717]">
            Belum ada kategori{" "}
            {activeTab === "EXPENSE" ? "pengeluaran" : "pemasukan"}
          </p>
          <button
            type="button"
            onClick={() => openCreate(activeTab)}
            className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-[#047857] px-4 text-sm font-medium text-white transition-colors hover:bg-[#065f46]"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            Buat kategori pertama
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleCategories.map((cat) => (
            <div
              key={cat.id}
              className="flex h-16 items-center justify-between rounded-xl border border-black/[0.08] bg-white px-4 transition-colors duration-150 hover:border-black/[0.16]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: cat.color }}
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#171717]">
                    {cat.name}
                  </p>
                  <p className="text-xs text-[#737373]">
                    {cat.type === "INCOME" ? "Pemasukan" : "Pengeluaran"}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => openEdit(cat)}
                  className="rounded-md p-1.5 text-[#737373] transition-colors hover:bg-[#f4f4f5] hover:text-[#171717]"
                  aria-label={`Edit ${cat.name}`}
                >
                  <Pencil className="h-4 w-4" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(cat)}
                  className="rounded-md p-1.5 text-[#737373] transition-colors hover:bg-red-50 hover:text-[#dc2626]"
                  aria-label={`Hapus ${cat.name}`}
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          ))}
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
                {editing ? "Edit kategori" : "Tambah kategori"}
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
                  Jenis kategori
                </label>
                <div className="grid grid-cols-2 gap-1 rounded-lg border border-black/[0.08] bg-[#f4f4f5] p-1">
                  <button
                    type="button"
                    onClick={() => setType("EXPENSE")}
                    className={`h-8 rounded-md text-xs transition-colors ${
                      type === "EXPENSE"
                        ? "bg-white font-medium text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
                        : "text-[#525252] hover:text-[#171717]"
                    }`}
                  >
                    Pengeluaran
                  </button>
                  <button
                    type="button"
                    onClick={() => setType("INCOME")}
                    className={`h-8 rounded-md text-xs transition-colors ${
                      type === "INCOME"
                        ? "bg-white font-medium text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
                        : "text-[#525252] hover:text-[#171717]"
                    }`}
                  >
                    Pemasukan
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs text-[#525252]">
                  Nama kategori
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={
                    type === "INCOME" ? "Gaji, Dividen" : "Makan, Transport"
                  }
                  className="h-10 w-full rounded-lg border border-black/[0.08] bg-white px-3 text-sm text-[#171717] placeholder:text-[#737373] outline-none transition-colors focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs text-[#525252]">
                  Ikon
                </label>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                  {CATEGORY_ICON_OPTIONS.map((opt) => (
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
                      <span className="truncate">{opt.label}</span>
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
                {editing ? "Simpan perubahan" : "Simpan kategori"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
