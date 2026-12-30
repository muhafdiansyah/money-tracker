"use client";

import { useState } from "react";
import {
  Calendar,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Filter,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  formatMonthLabel,
  getCurrentMonthISO,
  getMonthDateRange,
  shiftMonth,
} from "@/lib/format";
import { ModalPortal } from "@/components/ui/ModalPortal";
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
  extraActiveFilterCount?: number;
  onResetExtraFilters?: () => void;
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
  extraActiveFilterCount = 0,
  onResetExtraFilters,
  children,
}: MonthCategoryFilterProps) {
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const incomeCategories = categories.filter((c) => c.type === "INCOME");
  const expenseCategories = categories.filter((c) => c.type === "EXPENSE");
  const currentMonth = getCurrentMonthISO();
  const supportsRange = Boolean(
    onDateModeChange && onStartDateChange && onEndDateChange
  );

  const isFiltered =
    dateMode === "RANGE" ||
    month !== currentMonth ||
    categoryId !== "" ||
    extraActiveFilterCount > 0;

  const mobileActiveCount =
    (dateMode === "RANGE" ? 1 : 0) +
    (month === "ALL" ? 1 : 0) +
    (categoryId ? 1 : 0) +
    extraActiveFilterCount;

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

  function handleResetAll() {
    onDateModeChange?.("MONTH");
    onMonthChange(currentMonth);
    onCategoryChange("");
    onResetExtraFilters?.();
  }

  const categorySelectOptions = (
    <>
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
    </>
  );

  return (
    <>
      {/* Mobile Compact Filter Bar */}
      <div className="tactile-card p-2.5 sm:hidden">
        <div className="flex items-center gap-2">
          {dateMode === "RANGE" && supportsRange ? (
            <button
              type="button"
              onClick={() => setMobileSheetOpen(true)}
              className="flex h-10 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg border border-[#3B82F6]/40 bg-[#3B82F6]/12 px-3 font-mono text-xs font-semibold text-[#3B82F6]"
            >
              <CalendarRange className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
              <span className="truncate">
                {startDate || "..."} – {endDate || "..."}
              </span>
            </button>
          ) : (
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onMonthChange(
                    month === "ALL"
                      ? shiftMonth(currentMonth, -1)
                      : shiftMonth(month, -1)
                  )
                }
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] transition-colors hover:border-[#3B82F6]/50 hover:text-[var(--color-text-primary)]"
                aria-label="Bulan sebelumnya"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.6} />
              </button>

              <div className="relative min-w-0 flex-1">
                {month === "ALL" ? (
                  <button
                    type="button"
                    onClick={() => onMonthChange(currentMonth)}
                    className="flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-[#3B82F6]/40 bg-[#3B82F6]/15 px-2.5 font-mono text-xs font-semibold text-[#3B82F6]"
                  >
                    <Calendar className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
                    <span className="truncate">Semua bulan</span>
                  </button>
                ) : (
                  <label className="relative flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] px-2.5 font-mono text-xs font-semibold text-[var(--color-text-primary)] transition-colors hover:border-[#3B82F6]/50">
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
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] transition-colors hover:border-[#3B82F6]/50 hover:text-[var(--color-text-primary)]"
                aria-label="Bulan berikutnya"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileSheetOpen(true)}
            className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3 font-mono text-xs font-semibold transition-colors ${
              mobileActiveCount > 0
                ? "border-[#3B82F6]/45 bg-[#3B82F6]/12 text-[#3B82F6]"
                : "border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.7} />
            <span>Filter</span>
            {mobileActiveCount > 0 && (
              <span className="flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#3B82F6] px-1 font-mono text-[10px] font-bold text-white">
                {mobileActiveCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Filter Bottom Sheet */}
      <ModalPortal
        open={mobileSheetOpen}
        onClose={() => setMobileSheetOpen(false)}
        align="bottom-sm-center"
      >
        <div
          className="animate-panel-in tactile-card safe-pb flex max-h-[85dvh] w-full max-w-md flex-col rounded-t-2xl sm:rounded-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex shrink-0 items-center justify-between border-b border-[var(--color-border)] px-5 py-4">
            <div>
              <h2 className="text-base font-medium text-[var(--color-text-primary)]">
                Filter Periode &amp; Data
              </h2>
              {mobileActiveCount > 0 && (
                <p className="mt-0.5 font-mono text-[11px] text-[#3B82F6]">
                  {mobileActiveCount} filter aktif
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setMobileSheetOpen(false)}
              className="rounded-lg p-1.5 text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-nested)] hover:text-[var(--color-text-primary)]"
              aria-label="Tutup filter"
            >
              <X className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
            {/* Mode Periode */}
            {supportsRange && (
              <div>
                <label className="tactile-label mb-2 block">Mode Periode</label>
                <div className="relative grid grid-cols-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] p-0.5 font-mono text-xs">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-0.5 left-0.5 top-0.5 w-[calc(50%-2px)] rounded-md bg-[#3B82F6]/15 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{
                      transform:
                        dateMode === "MONTH"
                          ? "translateX(0%)"
                          : "translateX(100%)",
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => onDateModeChange?.("MONTH")}
                    className={`relative z-10 flex h-10 items-center justify-center gap-1.5 rounded-md font-semibold transition-colors ${
                      dateMode === "MONTH"
                        ? "text-[#3B82F6]"
                        : "text-[var(--color-text-secondary)]"
                    }`}
                  >
                    <Calendar className="h-3.5 w-3.5" strokeWidth={1.6} />
                    Per Bulan
                  </button>
                  <button
                    type="button"
                    onClick={switchToRange}
                    className={`relative z-10 flex h-10 items-center justify-center gap-1.5 rounded-md font-semibold transition-colors ${
                      dateMode === "RANGE"
                        ? "text-[#3B82F6]"
                        : "text-[var(--color-text-secondary)]"
                    }`}
                  >
                    <CalendarRange className="h-3.5 w-3.5" strokeWidth={1.6} />
                    Rentang Tanggal
                  </button>
                </div>
              </div>
            )}

            {dateMode === "RANGE" && supportsRange ? (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="tactile-label mb-1.5 block">Dari</label>
                  <input
                    type="date"
                    value={startDate}
                    max={endDate || undefined}
                    onChange={(e) => onStartDateChange?.(e.target.value)}
                    aria-label="Tanggal mulai"
                    className="tactile-input h-11 w-full px-3 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="tactile-label mb-1.5 block">Sampai</label>
                  <input
                    type="date"
                    value={endDate}
                    min={startDate || undefined}
                    onChange={(e) => onEndDateChange?.(e.target.value)}
                    aria-label="Tanggal akhir"
                    className="tactile-input h-11 w-full px-3 font-mono text-xs"
                  />
                </div>
              </div>
            ) : (
              allowAllMonths && (
                <button
                  type="button"
                  onClick={() =>
                    onMonthChange(month === "ALL" ? currentMonth : "ALL")
                  }
                  className={`flex h-11 w-full items-center justify-center gap-2 rounded-lg border font-mono text-xs font-semibold transition-colors ${
                    month === "ALL"
                      ? "border-[#3B82F6] bg-[#3B82F6] text-white"
                      : "border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)]"
                  }`}
                >
                  <Calendar className="h-3.5 w-3.5" strokeWidth={1.6} />
                  {month === "ALL"
                    ? "Menampilkan Semua Bulan (klik untuk bulan ini)"
                    : "Tampilkan Semua Bulan"}
                </button>
              )
            )}

            {/* Filter Kategori */}
            <div>
              <label className="tactile-label mb-2 block">Kategori</label>
              <div className="relative">
                <Filter
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
                  strokeWidth={1.6}
                />
                <select
                  value={categoryId}
                  onChange={(e) => onCategoryChange(e.target.value)}
                  aria-label="Filter kategori"
                  className="tactile-input h-11 w-full appearance-none pl-9 pr-8 text-sm"
                >
                  {categorySelectOptions}
                </select>
              </div>
            </div>

            {/* Extra Filters (e.g. Tipe & Sifat Transaksi) */}
            {children && (
              <div className="border-t border-[var(--color-border)] pt-4">
                {children}
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2 border-t border-[var(--color-border)] bg-[var(--color-card-top)] px-5 py-3.5">
            {isFiltered && (
              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] px-4 text-sm font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
              >
                <RotateCcw className="h-4 w-4" strokeWidth={1.6} />
                Reset
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileSheetOpen(false)}
              className="flex h-11 flex-1 items-center justify-center rounded-lg bg-[#3B82F6] text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition-colors hover:bg-[#2563EB] active:scale-[0.98]"
            >
              Terapkan Filter
            </button>
          </div>
        </div>
      </ModalPortal>

      {/* Desktop / Tablet Full Inline Filter Bar */}
      <div className="tactile-card hidden space-y-3 p-3 sm:block">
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
                      dateMode === "MONTH"
                        ? "translateX(0%)"
                        : "translateX(100%)",
                  }}
                />
                <button
                  type="button"
                  onClick={() => onDateModeChange?.("MONTH")}
                  className={`relative z-10 flex h-8 items-center justify-center gap-1.5 rounded-md px-2.5 font-semibold transition-colors duration-200 ${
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
                  className={`relative z-10 flex h-8 items-center justify-center gap-1.5 rounded-md px-2.5 font-semibold transition-colors duration-200 ${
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
                className="animate-field-in flex flex-none flex-wrap items-center gap-2"
              >
                <input
                  type="date"
                  value={startDate}
                  max={endDate || undefined}
                  onChange={(e) => onStartDateChange?.(e.target.value)}
                  aria-label="Tanggal mulai"
                  className="tactile-input h-9 min-w-[138px] px-2.5 font-mono text-xs"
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
                  className="tactile-input h-9 min-w-[138px] px-2.5 font-mono text-xs"
                />
              </div>
            ) : (
              <div
                key="date-month-inputs"
                className="animate-field-in flex flex-none items-center gap-2"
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
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] transition-colors hover:border-[#3B82F6]/50 hover:text-[var(--color-text-primary)]"
                  aria-label="Bulan sebelumnya"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.6} />
                </button>

                <div className="relative w-44 flex-none">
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
                    Semua
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Filter Kategori + Reset */}
          <div className="flex items-center gap-2">
            <div className="relative w-56 flex-none">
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
                {categorySelectOptions}
              </select>
            </div>

            {isFiltered && (
              <button
                type="button"
                onClick={handleResetAll}
                title="Reset filter ke bulan ini"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-expense-border)] hover:text-[var(--color-expense)]"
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
    </>
  );
}
