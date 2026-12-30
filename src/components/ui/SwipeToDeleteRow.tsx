"use client";

import { useRef, useState } from "react";
import { Trash2 } from "lucide-react";

interface SwipeToDeleteRowProps {
  onDelete: (e: React.MouseEvent) => void;
  deleteLabel: string;
  children: React.ReactNode;
  className?: string;
}

const ACTION_WIDTH = 76;
const OPEN_THRESHOLD = 44;

/**
 * Pembungkus baris transaksi dengan dukungan gesture geser ke kiri (swipe-to-delete)
 * untuk perangkat sentuh (Android/iOS) tanpa mengganggu scroll vertikal.
 */
export function SwipeToDeleteRow({
  onDelete,
  deleteLabel,
  children,
  className = "",
}: SwipeToDeleteRowProps) {
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);

  const startXRef = useRef<number | null>(null);
  const startYRef = useRef<number | null>(null);
  const startOffsetRef = useRef(0);
  const axisRef = useRef<"x" | "y" | null>(null);
  const movedRef = useRef(false);

  function handleTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    const touch = e.touches[0];
    if (!touch) return;
    startXRef.current = touch.clientX;
    startYRef.current = touch.clientY;
    startOffsetRef.current = offset;
    axisRef.current = null;
    movedRef.current = false;
    setDragging(true);
  }

  function handleTouchMove(e: React.TouchEvent<HTMLDivElement>) {
    const touch = e.touches[0];
    if (!touch || startXRef.current === null || startYRef.current === null) {
      return;
    }
    const dx = touch.clientX - startXRef.current;
    const dy = touch.clientY - startYRef.current;

    if (!axisRef.current) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      axisRef.current = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    }

    if (axisRef.current !== "x") return;
    movedRef.current = true;

    const next = Math.min(
      0,
      Math.max(-ACTION_WIDTH - 12, startOffsetRef.current + dx)
    );
    setOffset(next);
  }

  function handleTouchEnd() {
    setDragging(false);
    if (axisRef.current === "x") {
      if (offset <= -OPEN_THRESHOLD) {
        setOffset(-ACTION_WIDTH);
      } else {
        setOffset(0);
      }
    }
    startXRef.current = null;
    startYRef.current = null;
    axisRef.current = null;
  }

  function handleContentClickCapture(e: React.MouseEvent<HTMLDivElement>) {
    // Jika baru saja menggeser atau panel hapus sedang terbuka, tutup dulu tanpa membuka modal edit
    if (movedRef.current || offset < -10) {
      e.preventDefault();
      e.stopPropagation();
      setOffset(0);
      movedRef.current = false;
    }
  }

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {/* Tombol Hapus di belakang baris (terungkap saat digeser ke kiri) */}
      <button
        type="button"
        onClick={(e) => {
          setOffset(0);
          onDelete(e);
        }}
        aria-label={deleteLabel}
        style={{ width: ACTION_WIDTH }}
        className={`absolute inset-y-0 right-0 flex flex-col items-center justify-center gap-0.5 bg-[#dc2626] text-[10px] font-semibold text-white transition-opacity ${
          offset < -2 ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <Trash2 className="h-4 w-4" strokeWidth={1.8} />
        <span>Hapus</span>
      </button>

      {/* Konten baris yang dapat digeser */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        onClickCapture={handleContentClickCapture}
        style={{
          transform: `translateX(${offset}px)`,
          transition: dragging
            ? "none"
            : "transform 240ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
        className="relative bg-[var(--color-card-top)]"
      >
        {children}
      </div>
    </div>
  );
}
