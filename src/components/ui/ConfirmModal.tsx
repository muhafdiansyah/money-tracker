"use client";

import { AlertTriangle, CheckCircle2, Info, Trash2, X } from "lucide-react";
import { ModalPortal } from "@/components/ui/ModalPortal";

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "warning" | "info";
}

interface ConfirmModalProps extends ConfirmOptions {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = "Lanjutkan",
  cancelLabel = "Batal",
  variant = "danger",
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const Icon =
    variant === "danger"
      ? Trash2
      : variant === "warning"
        ? AlertTriangle
        : variant === "info"
          ? Info
          : CheckCircle2;

  const iconStyle =
    variant === "danger"
      ? "border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] text-[var(--color-expense)]"
      : variant === "warning"
        ? "border-amber-500/35 bg-amber-500/12 text-amber-500"
        : "border-[#3B82F6]/30 bg-[#3B82F6]/12 text-[#3B82F6]";

  const confirmStyle =
    variant === "danger"
      ? "bg-[#dc2626] hover:bg-[#b91c1c] text-white"
      : variant === "warning"
        ? "bg-amber-600 hover:bg-amber-700 text-white"
        : "bg-[#3B82F6] hover:bg-[#2563EB] text-white";

  return (
    <ModalPortal open={open} onClose={onCancel} align="center">
      <div
        className="animate-panel-in tactile-card w-full max-w-md p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${iconStyle}`}
            >
              <Icon className="h-5 w-5" strokeWidth={1.7} />
            </span>
            <div>
              <h3 className="text-base font-medium text-[var(--color-text-primary)]">
                {title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                {message}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup"
            className="rounded-lg p-1.5 text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-nested)] hover:text-[var(--color-text-primary)]"
          >
            <X className="h-4 w-4" strokeWidth={1.6} />
          </button>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-11 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] px-4 text-sm font-medium text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)] active:scale-[0.98] sm:h-9"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`h-11 rounded-lg px-4 text-sm font-medium transition-[background-color,transform] active:scale-[0.98] sm:h-9 ${confirmStyle}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </ModalPortal>
  );
}
