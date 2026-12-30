"use client";

import {
  Calendar,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Filter,
  RotateCcw,
} from "lucide-react";
import {
  formatMonthLabel,
  getCurrentMonthISO,
  getMonthDateRange,
  shiftMonth,
} from "@/lib/format";
import type { Category } from "@/types/database";

export type DateFilterMode = "MONTH" | "RANGE";

interface MonthCategoryFilterProps {
  month: string;
  onMonthChange: (next: string) => void;
  categoryId: string;
  onCategoryChange: (next: string) => void;
  categories: Category[];
  allowAllMonths?: boolean;
  dateMode?: DateFilterMode;
  onDateModeChange?: (mode: DateFilterMode) => void;
  startDate?: string;
  endDate?: string;
  onStartDateChange?: (next: string) => void;
  onEndDateChange?: (next: string) => void;
  children?: React.ReactNode;
}

export function MonthCategoryFilter({
  month,
  onMonthChange,
  categoryId,
  onCategoryChange,
  categories,
  allowAllMonths = true,
  dateMode = "MONTH",
  onDateModeChange,
  startDate = "",
  endDate = "",
  onStartDateChange,
  onEndDateChange,
  children,
}: MonthCategoryFilterProps) {
  const incomeCategories = categories.filter((c) => c.type === "INCOME");
  const expenseCategories = categories.filter((c) => c.type === "EXPENSE");
  const currentMonth = getCurrentMonthISO();
  const supportsRange = Boolean(
    onDateModeChange && onStartDateChange && onEndDateChange
  );

  const isFiltered =
    dateMode === "RANGE" || month !== currentMonth || categoryId !== "";

  function switchToRange() {
    if (!onDateModeChange || !onStartDateChange || !onEndDateChange) return;
    if (!startDate || !endDate) {
      const targetMonth = month === "ALL" ? currentMonth : month;
      const range = getMonthDateRange(targetMonth);
      onStartDateChange(range.start);
      onEndDateChange(range.end);
    }
    onDateModeChange("RANGE");
  }

  return (
    <div className="tactile-card space-y-3 p-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      {/* Mode Switcher + Filter Bulan / Rentang */}
      <div className="flex flex-wrap items-center gap-2">
        {supportsRange && (
          <div className="relative grid shrink-0 grid-cols-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] p-0.5 font-mono text-[11px]">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0.5 left-0.5 top-0.5 w-[calc(50%-2px)] rounded-md bg-[#3B82F6]/15 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                transform:
                  dateMode === "MONTH" ? "translateX(0%)" : "translateX(100%)",
              }}
            />
            <button
              type="button"
              onClick={() => onDateModeChange?.("MONTH")}
              className={`relative z-10 flex h-10 items-center justify-center gap-1.5 rounded-md px-2.5 font-semibold transition-colors duration-200 sm:h-8 ${
                dateMode === "MONTH"
                  ? "text-[#3B82F6]"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              <Calendar className="h-3.5 w-3.5" strokeWidth={1.6} />
              Bulan
            </button>
            <button
              type="button"
              onClick={switchToRange}
              className={`relative z-10 flex h-10 items-center justify-center gap-1.5 rounded-md px-2.5 font-semibold transition-colors duration-200 sm:h-8 ${
                dateMode === "RANGE"
                  ? "text-[#3B82F6]"
                  : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              }`}
            >
              <CalendarRange className="h-3.5 w-3.5" strokeWidth={1.6} />
              Rentang
            </button>
          </div>
        )}

        {dateMode === "RANGE" && supportsRange ? (
          <div
            key="date-range-inputs"
            className="animate-field-in flex flex-1 flex-wrap items-center gap-2 sm:flex-none"
          >
            <input
              type="date"
              value={startDate}
              max={endDate || undefined}
              onChange={(e) => onStartDateChange?.(e.target.value)}
              aria-label="Tanggal mulai"
              className="tactile-input h-10 min-w-[138px] flex-1 px-2.5 font-mono text-xs sm:h-9 sm:flex-none"
            />
            <span className="font-mono text-xs text-[var(--color-text-muted)]">
              s/d
            </span>
            <input
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => onEndDateChange?.(e.target.value)}
              aria-label="Tanggal akhir"
              className="tactile-input h-10 min-w-[138px] flex-1 px-2.5 font-mono text-xs sm:h-9 sm:flex-none"
            />
          </div>
        ) : (
          <div
            key="date-month-inputs"
            className="animate-field-in flex flex-1 items-center gap-2 sm:flex-none"
          >
            <button
              type="button"
              onClick={() =>
                onMonthChange(
                  month === "ALL"
                    ? shiftMonth(currentMonth, -1)
                    : shiftMonth(month, -1)
                )
              }
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] transition-colors hover:border-[#3B82F6]/50 hover:text-[var(--color-text-primary)] sm:h-9 sm:w-9"
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.6} />
            </button>

            <div className="relative flex-1 sm:w-44 sm:flex-none">
              {month === "ALL" ? (
                <button
                  type="button"
                  onClick={() => onMonthChange(currentMonth)}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#3B82F6]/40 bg-[#3B82F6]/15 px-3 font-mono text-xs font-semibold text-[#3B82F6] sm:h-9"
                >
                  <Calendar className="h-3.5 w-3.5" strokeWidth={1.6} />
                  Semua bulan
                </button>
              ) : (
                <label className="relative flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] px-3 font-mono text-xs font-semibold text-[var(--color-text-primary)] transition-colors hover:border-[#3B82F6]/50 sm:h-9">
                  <Calendar
                    className="h-3.5 w-3.5 shrink-0 text-[var(--color-text-muted)]"
                    strokeWidth={1.6}
                  />
                  <span className="truncate">{formatMonthLabel(month)}</span>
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
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] transition-colors hover:border-[#3B82F6]/50 hover:text-[var(--color-text-primary)] sm:h-9 sm:w-9"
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
                className={`h-10 shrink-0 rounded-full border px-3.5 font-mono text-xs font-semibold transition-colors sm:h-9 ${
                  month === "ALL"
                    ? "border-[#3B82F6] bg-[#3B82F6] text-white"
                    : "border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                Semua
              </button>
            )}
          </div>
        )}
      </div>

      {/* Filter Kategori + Reset */}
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
            className="tactile-input h-10 w-full appearance-none pl-9 pr-8 text-sm sm:h-9"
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
              onDateModeChange?.("MONTH");
              onMonthChange(currentMonth);
              onCategoryChange("");
            }}
            title="Reset filter ke bulan ini"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-expense-border)] hover:text-[var(--color-expense)] sm:h-9 sm:w-9"
          >
            <RotateCcw className="h-4 w-4" strokeWidth={1.6} />
          </button>
        )}
      </div>
      </div>

      {children && (
        <div className="border-t border-[var(--color-border)] pt-3">
          {children}
        </div>
      )}
    </div>
  );
}
