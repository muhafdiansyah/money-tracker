"use client";

import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Filter,
  RotateCcw,
} from "lucide-react";
import {
  formatMonthLabel,
  getCurrentMonthISO,
  shiftMonth,
} from "@/lib/format";
import type { Category } from "@/types/database";

interface MonthCategoryFilterProps {
  month: string;
  onMonthChange: (next: string) => void;
  categoryId: string;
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
    <div className="tactile-card flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
      {/* Filter Bulan */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() =>
            onMonthChange(
              month === "ALL" ? shiftMonth(currentMonth, -1) : shiftMonth(month, -1)
            )
          }
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] transition-colors hover:border-[#3B82F6]/50 hover:text-[var(--color-text-primary)]"
          aria-label="Bulan sebelumnya"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={1.6} />
        </button>

        <div className="relative flex-1 sm:w-48 sm:flex-none">
          {month === "ALL" ? (
            <button
              type="button"
              onClick={() => onMonthChange(currentMonth)}
              className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[#3B82F6]/40 bg-[#3B82F6]/15 px-3 font-mono text-xs font-semibold text-[#3B82F6]"
            >
              <Calendar className="h-3.5 w-3.5" strokeWidth={1.6} />
              Semua bulan
            </button>
          ) : (
            <label className="relative flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] px-3 font-mono text-xs font-semibold text-[var(--color-text-primary)] transition-colors hover:border-[#3B82F6]/50">
              <Calendar
                className="h-3.5 w-3.5 text-[var(--color-text-muted)]"
                strokeWidth={1.6}
              />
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
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] transition-colors hover:border-[#3B82F6]/50 hover:text-[var(--color-text-primary)]"
          aria-label="Bulan berikutnya"
        >
          <ChevronRight className="h-4 w-4" strokeWidth={1.6} />
        </button>

        {allowAllMonths && (
          <button
            type="button"
            onClick={() =>
              onMonthChange(month === "ALL" ? currentMonth : "ALL")
            }
            className={`h-9 shrink-0 rounded-full border px-3.5 font-mono text-xs font-semibold transition-colors ${
              month === "ALL"
                ? "border-[#3B82F6] bg-[#3B82F6] text-white"
                : "border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            }`}
          >
            ALL
          </button>
        )}
      </div>

      {/* Filter Kategori */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 sm:w-56 sm:flex-none">
          <Filter
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
            strokeWidth={1.6}
          />
          <select
            value={categoryId}
            onChange={(e) => onCategoryChange(e.target.value)}
            aria-label="Filter kategori"
            className="tactile-input h-9 w-full appearance-none pl-9 pr-8 text-sm"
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
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-expense-border)] hover:text-[var(--color-expense)]"
          >
            <RotateCcw className="h-4 w-4" strokeWidth={1.6} />
          </button>
        )}
      </div>
    </div>
  );
}
