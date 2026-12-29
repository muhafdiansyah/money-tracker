"use client";

import { useEffect, useRef, useState } from "react";
import { formatIDR } from "@/lib/format";

interface CountUpIDRProps {
  value: number;
  duration?: number;
  showPlus?: boolean;
  masked?: boolean;
  className?: string;
}

/**
 * Menampilkan nominal Rupiah dengan animasi counting halus.
 */
export function CountUpIDR({
  value,
  duration = 550,
  showPlus = false,
  masked = false,
  className,
}: CountUpIDRProps) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(0);

  useEffect(() => {
    if (masked) {
      prevRef.current = value;
      setDisplay(value);
      return;
    }

    const from = prevRef.current;
    const to = value;
    if (from === to) return;

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(from + (to - from) * eased);
      setDisplay(current);

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = to;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, duration, masked]);

  if (masked) {
    return <span className={className}>Rp ••••••</span>;
  }

  const prefix = showPlus && display > 0 ? "+" : "";
  return (
    <span className={className}>
      {prefix}
      {formatIDR(display)}
    </span>
  );
}
