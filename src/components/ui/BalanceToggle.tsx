"use client";

import { Eye, EyeOff } from "lucide-react";

interface BalanceToggleProps {
  show: boolean;
  onToggle: () => void;
  compact?: boolean;
}

/**
 * Tombol konsisten untuk menampilkan / menyembunyikan saldo di seluruh halaman.
 */
export function BalanceToggle({
  show,
  onToggle,
  compact = false,
}: BalanceToggleProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={show ? "Sembunyikan saldo" : "Tampilkan saldo"}
      title={show ? "Sembunyikan saldo" : "Tampilkan saldo"}
      className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] text-[var(--color-text-secondary)] transition-colors hover:border-[#3B82F6]/45 hover:text-[#3B82F6] active:scale-[0.97] ${
        compact ? "h-10 w-10 sm:h-8 sm:w-8" : "h-10 px-3.5 text-xs font-medium sm:h-9 sm:px-3"
      }`}
    >
      {show ? (
        <EyeOff className="h-3.5 w-3.5" strokeWidth={1.6} />
      ) : (
        <Eye className="h-3.5 w-3.5" strokeWidth={1.6} />
      )}
      {!compact && <span>{show ? "Sembunyikan Saldo" : "Tampilkan Saldo"}</span>}
    </button>
  );
}
