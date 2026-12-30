"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

interface ModalPortalProps {
  open: boolean;
  onClose?: () => void;
  children: React.ReactNode;
  align?: "center" | "bottom-sm-center";
}

/**
 * Merender overlay modal langsung ke `document.body` via React Portal
 * sehingga `position: fixed; inset: 0` selalu menutupi seluruh layar (termasuk 1920x1080)
 * dan tidak terpotong oleh transform/scroll pada kontainer halaman.
 */
export function ModalPortal({
  open,
  onClose,
  children,
  align = "bottom-sm-center",
}: ModalPortalProps) {
  const [mounted, setMounted] = useState(false);
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (open) {
      setRendered(true);
      setClosing(false);
      return;
    }
    if (!rendered) return;
    setClosing(true);
    const t = window.setTimeout(() => {
      setRendered(false);
      setClosing(false);
    }, 180);
    return () => window.clearTimeout(t);
  }, [open, rendered]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && onClose) onClose();
    };
    window.addEventListener("keydown", handleKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [open, onClose]);

  if (!rendered || !mounted) return null;

  const alignClass =
    align === "center"
      ? "items-center p-4"
      : "items-end sm:items-center sm:p-4";

  return createPortal(
    <div
      data-closing={closing ? "true" : "false"}
      className={`${
        closing ? "animate-backdrop-out" : "animate-backdrop-in"
      } fixed inset-0 z-[100] flex justify-center bg-black/60 sm:backdrop-blur-sm ${alignClass}`}
      onClick={closing ? undefined : onClose}
      role="dialog"
      aria-modal="true"
    >
      {children}
    </div>,
    document.body
  );
}
