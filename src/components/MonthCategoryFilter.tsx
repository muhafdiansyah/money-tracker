"use client";

import { ChevronLeft, ChevronRight, Filter, RotateCcw } from "lucide-react";
import {
  formatMonthLabel,
  getCurrentMonthISO,
  shiftMonth,
} from "@/lib/format";
import type { Category } from "@/types/database";

interface MonthCategoryFilterProps {
  month: string; // YYYY-MM or "ALL"
  onMonthChange: (next: string) => void;
  categoryId: string; // "" for all
  onCategoryChange: (next: string) => void;
  categories: Category[];
  allowAllMonths?: boolean;
}

export function MonthCategoryFilter({
  month,
  onMonthChange,
  categoryId,
  onCategoryChange,
  categories,
  allowAllMonths = true,
}: MonthCategoryFilterProps) {
  const incomeCategories = categories.filter((c) => c.type === "INCOME");
  const expenseCategories = categories.filter((c) => c.type === "EXPENSE");
  const currentMonth = getCurrentMonthISO();

  const isFiltered = month !== currentMonth || categoryId !== "";

  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs sm:flex-row sm:items-center sm:justify-between">
      {/* Filter Bulan */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() =>
            onMonthChange(
              month === "ALL" ? shiftMonth(currentMonth, -1) : shiftMonth(month, -1)
            )
          }
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 active:scale-95"
          aria-label="Bulan sebelumnya"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="relative flex-1 sm:w-48 sm:flex-none">
          {month === "ALL" ? (
            <button
              type="button"
              onClick={() => onMonthChange(currentMonth)}
              className="flex h-10 w-full items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-sm font-semibold text-emerald-700"
            >
              Semua Bulan
            </button>
          ) : (
            <label className="relative flex h-10 w-full cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-800 hover:bg-slate-100">
              <span>{formatMonthLabel(month)}</span>
              <input
                type="month"
                value={month}
                onChange={(e) => {
                  if (e.target.value) onMonthChange(e.target.value);
                }}
                className="absolute inset-0 cursor-pointer opacity-0"
                aria-label="Pilih bulan"
              />
            </label>
          )}
        </div>

        <button
          type="button"
          onClick={() =>
            onMonthChange(
              month === "ALL" ? currentMonth : shiftMonth(month, 1)
            )
          }
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 active:scale-95"
          aria-label="Bulan berikutnya"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        {allowAllMonths && (
          <button
            type="button"
            onClick={() =>
              onMonthChange(month === "ALL" ? currentMonth : "ALL")
            }
            className={`h-10 shrink-0 rounded-xl border px-3 text-xs font-semibold transition ${
              month === "ALL"
                ? "border-emerald-600 bg-emerald-600 text-white"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            Semua
          </button>
        )}
      </div>

      {/* Filter Kategori */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 sm:w-56 sm:flex-none">
          <Filter className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <select
            value={categoryId}
            onChange={(e) => onCategoryChange(e.target.value)}
            aria-label="Filter kategori"
            className="h-10 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 text-sm font-medium text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white"
          >
            <option value="">Semua Kategori</option>
            {expenseCategories.length > 0 && (
              <optgroup label="Pengeluaran">
                {expenseCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            )}
            {incomeCategories.length > 0 && (
              <optgroup label="Pemasukan">
                {incomeCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </div>

        {isFiltered && (
          <button
            type="button"
            onClick={() => {
              onMonthChange(currentMonth);
              onCategoryChange("");
            }}
            title="Reset filter ke bulan ini"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
