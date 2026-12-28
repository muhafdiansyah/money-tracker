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
    <div className="flex flex-col gap-3 rounded-xl border border-black/[0.08] bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
      {/* Filter Bulan */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() =>
            onMonthChange(
              month === "ALL" ? shiftMonth(currentMonth, -1) : shiftMonth(month, -1)
            )
          }
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-black/[0.08] bg-white text-[#525252] transition-colors duration-150 hover:bg-[#f4f4f5] hover:text-[#171717] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]/40"
          aria-label="Bulan sebelumnya"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
        </button>

        <div className="relative flex-1 sm:w-44 sm:flex-none">
          {month === "ALL" ? (
            <button
              type="button"
              onClick={() => onMonthChange(currentMonth)}
              className="flex h-9 w-full items-center justify-center rounded-lg border border-black/[0.08] bg-[#f4f4f5] px-3 text-sm font-medium text-[#171717]"
            >
              Semua bulan
            </button>
          ) : (
            <label className="relative flex h-9 w-full cursor-pointer items-center justify-center rounded-lg border border-black/[0.08] bg-white px-3 text-sm font-medium text-[#171717] transition-colors hover:bg-[#f4f4f5]">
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
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-black/[0.08] bg-white text-[#525252] transition-colors duration-150 hover:bg-[#f4f4f5] hover:text-[#171717] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]/40"
          aria-label="Bulan berikutnya"
        >
          <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
        </button>

        {allowAllMonths && (
          <button
            type="button"
            onClick={() =>
              onMonthChange(month === "ALL" ? currentMonth : "ALL")
            }
            className={`h-9 shrink-0 rounded-lg border px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]/40 ${
              month === "ALL"
                ? "border-[#171717] bg-[#171717] text-white"
                : "border-black/[0.08] bg-white text-[#525252] hover:bg-[#f4f4f5] hover:text-[#171717]"
            }`}
          >
            Semua
          </button>
        )}
      </div>

      {/* Filter Kategori */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 sm:w-56 sm:flex-none">
          <Filter
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373]"
            strokeWidth={1.5}
          />
          <select
            value={categoryId}
            onChange={(e) => onCategoryChange(e.target.value)}
            aria-label="Filter kategori"
            className="h-9 w-full appearance-none rounded-lg border border-black/[0.08] bg-white pl-9 pr-8 text-sm text-[#171717] outline-none transition-colors focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
          >
            <option value="">Semua kategori</option>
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
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-black/[0.08] bg-white text-[#737373] transition-colors hover:bg-[#f4f4f5] hover:text-[#171717] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857]/40"
          >
            <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
          </button>
        )}
      </div>
    </div>
  );
}
