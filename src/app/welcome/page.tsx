"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Landmark,
  LineChart,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  Target,
  User,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { SetupRequired } from "@/components/SetupRequired";
import { ThemeToggle } from "@/components/ThemeProvider";
import { ModalPortal } from "@/components/ui/ModalPortal";
import { SakuinLogo } from "@/components/ui/SakuinLogo";
import { Animated3DBackground } from "@/components/landing/Animated3DBackground";

function sanitizeNext(next: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return "/";
  }
  return next;
}

/**
 * Scroll-triggered reveal wrapper: animates once when scrolled into view.
 */
function RevealOnScroll({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.14, rootMargin: "0px 0px -40px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "none" : "translateY(20px)",
        transition: `opacity 820ms cubic-bezier(0.16, 1, 0.3, 1) ${delay}ms, transform 820ms cubic-bezier(0.16, 1, 0.3, 1) ${delay}ms`,
        willChange: visible ? "auto" : "opacity, transform",
      }}
    >
      {children}
    </div>
  );
}

/**
 * Interactive 3D Exploded View yang mengikuti gerakan mouse secara real-time.
 */
function ExplodedFeatureShowcase() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 20, ry: -16, spread: 1, hovered: false });

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5; // -0.5..0.5
    const ny = (e.clientY - rect.top) / rect.height - 0.5; // -0.5..0.5
    setTilt({
      rx: 18 - ny * 26,
      ry: -14 + nx * 34,
      spread: 1.22,
      hovered: true,
    });
  }

  function handleMouseLeave() {
    setTilt({ rx: 20, ry: -16, spread: 1, hovered: false });
  }

  const s = tilt.spread;

  return (
    <div
      ref={stageRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative flex min-h-[370px] w-full items-center justify-center overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-card-top)]/35 p-5 backdrop-blur-sm sm:min-h-[420px]"
      style={{ perspective: "1300px" }}
    >
      {/* Subtle drafting cross-lines */}
      <div
        className="pointer-events-none absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            "linear-gradient(to right, var(--color-border) 1px, transparent 1px), linear-gradient(to bottom, var(--color-border) 1px, transparent 1px)",
          backgroundSize: "36px 36px",
        }}
      />

      {/* Interactive 3D Bento Exploded Stack (wiggles gently when idle, tracks mouse on hover) */}
      <div
        className={`relative w-full max-w-[440px] ${
          tilt.hovered ? "" : "animate-exploded-wiggle"
        }`}
        style={{
          transformStyle: "preserve-3d",
          transform: tilt.hovered
            ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) rotateZ(1.5deg)`
            : undefined,
          transition: tilt.hovered
            ? "transform 160ms cubic-bezier(0.22, 1, 0.36, 1)"
            : "transform 750ms cubic-bezier(0.16, 1, 0.3, 1)",
          height: "250px",
        }}
      >
        {/* Layer 1 (Bottom-Left): Sumber Dana & Mutasi — Wide flat bento base */}
        <div
          className="absolute bottom-0 left-0 w-[88%] sm:w-[85%]"
          style={{
            transform: `translate3d(${-8 * s}px, ${14 * s}px, ${-30 * s}px) rotate(-1.2deg)`,
            transition: tilt.hovered
              ? "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)"
              : "transform 650ms cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        >
          <div className="tactile-card animate-card-sway-1 rounded-2xl p-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                <Landmark className="h-3.5 w-3.5 text-[#3B82F6]" strokeWidth={1.6} />
                Sumber Dana
              </span>
              <span className="font-mono text-[10px] text-[var(--color-text-muted)]">
                01
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-4 gap-1.5 font-mono text-[9px] text-[var(--color-text-secondary)]">
              {["Bank", "E-Wallet", "Invest", "Lainnya"].map((label, i) => (
                <div
                  key={label}
                  className="animate-pulse rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] px-1.5 py-1 text-center"
                  style={{
                    animationDuration: "3.2s",
                    animationDelay: `${i * 450}ms`,
                  }}
                >
                  {label}
                </div>
              ))}
            </div>
            <div className="mt-2.5 flex items-center justify-between font-mono text-[10px]">
              <span className="text-[var(--color-text-muted)]">
                Saldo berjalan otomatis
              </span>
              <span className="font-semibold text-[var(--color-text-primary)]">
                Rp ••••••
              </span>
            </div>
          </div>
        </div>

        {/* Layer 2 (Mid-Right): Limit Bulanan & Insidental — Compact square bento tile with ring */}
        <div
          className="absolute bottom-0 right-0 w-[62%] sm:w-[56%]"
          style={{
            transform: `translate3d(${10 * s}px, ${-28 * s}px, ${22 * s}px) rotate(1.8deg)`,
            transition: tilt.hovered
              ? "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)"
              : "transform 650ms cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        >
          <div className="tactile-card animate-card-sway-2 rounded-[24px] p-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                <Target className="h-3.5 w-3.5 text-amber-500" strokeWidth={1.6} />
                Limit
              </span>
              <span className="font-mono text-[10px] text-[var(--color-text-muted)]">
                02
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-3">
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
                <svg viewBox="0 0 44 44" className="h-12 w-12 -rotate-90" aria-hidden="true">
                  <circle
                    cx="22"
                    cy="22"
                    r="17"
                    fill="none"
                    stroke="var(--color-nested)"
                    strokeWidth="5"
                  />
                  <circle
                    cx="22"
                    cy="22"
                    r="17"
                    fill="none"
                    stroke="var(--color-income)"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray="106.8"
                    strokeDashoffset="29.9"
                  >
                    <animate
                      attributeName="stroke-dashoffset"
                      values="48;24;34;29.9;48"
                      dur="4.6s"
                      repeatCount="indefinite"
                    />
                  </circle>
                </svg>
                <span className="absolute font-mono text-[10px] font-bold text-[var(--color-text-primary)]">
                  72%
                </span>
              </div>
              <div className="min-w-0 space-y-1 font-mono">
                <p className="truncate text-[10px] font-semibold text-[var(--color-text-primary)]">
                  Rutin aman
                </p>
                <span className="inline-block rounded-full border border-amber-500/35 bg-amber-500/12 px-2 py-0.5 text-[8.5px] font-semibold text-amber-500">
                  Insidental dipisah
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Layer 3 (Mid-Left): Tren Multi-Periode — Medium rounded chart tile */}
        <div
          className="absolute bottom-0 left-1 w-[74%] sm:w-[70%]"
          style={{
            transform: `translate3d(${-10 * s}px, ${-92 * s}px, ${60 * s}px) rotate(-0.8deg)`,
            transition: tilt.hovered
              ? "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)"
              : "transform 650ms cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        >
          <div className="tactile-card animate-card-sway-3 rounded-[26px] p-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                <LineChart
                  className="h-3.5 w-3.5 text-[var(--color-income)]"
                  strokeWidth={1.6}
                />
                Tren Periode
              </span>
              <span className="font-mono text-[10px] text-[var(--color-text-muted)]">
                03
              </span>
            </div>
            <svg
              viewBox="0 0 220 62"
              className="mt-2 h-14 w-full overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="sakuinTrendFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M0 50 C30 42, 52 24, 82 28 C112 32, 134 12, 168 18 C190 21, 205 10, 220 8 L220 60 L0 60 Z"
                fill="url(#sakuinTrendFill)"
              />
              <path
                d="M0 50 C30 42, 52 24, 82 28 C112 32, 134 12, 168 18 C190 21, 205 10, 220 8"
                fill="none"
                stroke="#3B82F6"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray="280"
              >
                <animate
                  attributeName="stroke-dashoffset"
                  values="280;0;0;280"
                  keyTimes="0;0.48;0.86;1"
                  dur="4.8s"
                  repeatCount="indefinite"
                />
              </path>
              <path
                d="M0 54 C35 48, 60 40, 96 42 C126 44, 150 30, 184 32 C202 33, 210 26, 220 24"
                fill="none"
                stroke="#22c55e"
                strokeWidth="2"
                strokeDasharray="4 4"
                strokeLinecap="round"
              >
                <animate
                  attributeName="stroke-dashoffset"
                  from="32"
                  to="0"
                  dur="2.2s"
                  repeatCount="indefinite"
                />
              </path>
              <circle cx="220" cy="8" r="3.5" fill="#3B82F6">
                <animate
                  attributeName="r"
                  values="2.5;4.5;2.5"
                  dur="2s"
                  repeatCount="indefinite"
                />
                <animate
                  attributeName="opacity"
                  values="0.6;1;0.6"
                  dur="2s"
                  repeatCount="indefinite"
                />
              </circle>
            </svg>
            <div className="mt-1.5 flex items-center gap-2.5 font-mono text-[9px] text-[var(--color-text-muted)]">
              <span>3B</span>
              <span>6B</span>
              <span className="rounded-full bg-[#3B82F6]/12 px-1.5 py-0.5 font-semibold text-[#3B82F6]">
                1T
              </span>
              <span>2T</span>
              <span>Semua</span>
            </div>
          </div>
        </div>

        {/* Layer 4 (Top-Right Floating): Quick-Add AI — Sleek capsule/pill bar */}
        <div
          className="absolute bottom-0 right-1 w-[78%] sm:w-[74%]"
          style={{
            transform: `translate3d(${10 * s}px, ${-182 * s}px, ${102 * s}px) rotate(1.2deg)`,
            transition: tilt.hovered
              ? "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)"
              : "transform 650ms cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        >
          <div className="tactile-card animate-card-sway-4 rounded-full px-4 py-3 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <span className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#3B82F6]">
                <Sparkles
                  className="h-3.5 w-3.5 animate-pulse"
                  strokeWidth={1.8}
                />
                AI
              </span>
              <p className="min-w-0 flex-1 truncate font-mono text-[10px] text-[var(--color-text-primary)]">
                &ldquo;kopi susu 25rb BCA&rdquo;
                <span className="animate-caret-blink ml-0.5 inline-block h-2.5 w-[1.5px] bg-[#3B82F6] align-middle" />
              </p>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--color-border)] bg-[var(--color-nested)] px-2 py-0.5 font-mono text-[8.5px] text-[var(--color-text-secondary)]">
                <FileSpreadsheet className="h-2.5 w-2.5 text-[var(--color-income)]" />
                Auto
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Subtle hint
      <p className="pointer-events-none absolute bottom-3 right-4 font-mono text-[10px] text-[var(--color-text-muted)]">
        Gerakkan kursor untuk melihat lapisan
      </p> */}
    </div>
  );
}

const VALUE_PROPS = [
  {
    key: "quick-add",
    number: "01",
    title: "Pencatatan Fleksibel & Cepat",
    desc: "Catat transaksi lewat form manual yang ringkas dan intuitif, atau ketik dengan bahasa sehari-hari agar AI otomatis merapikan nominal, kategori, sumber dana, hingga beberapa transaksi sekaligus.",
  },
  {
    key: "clarity",
    number: "02",
    title: "Pahami Alur Pengeluaranmu",
    desc: "Lihat ke mana uangmu mengalir setiap hari lewat ringkasan kategori dan riwayat mutasi yang rapi, jelas, dan mudah dibaca.",
  },
  {
    key: "accounts",
    number: "03",
    title: "Semua Sumber Dana Terpantau",
    desc: "Pantau saldo rekening bank, e-wallet, dompet tunai, hingga investasi dalam satu tempat, lengkap dengan catatan transfer antar akun.",
  },
  {
    key: "pattern",
    number: "04",
    title: "Kenali Pola dari Waktu ke Waktu",
    desc: "Amati pergerakan saldo dan kebiasaan belanjamu lintas bulan maupun tahun dalam grafik yang ringkas.",
  },
] as const;

interface AiDemoScenario {
  id: string;
  label: string;
  prompt: string;
  items: {
    note: string;
    category: string;
    account: string;
    amount: string;
    type: "INCOME" | "EXPENSE";
  }[];
}

const AI_DEMO_SCENARIOS: AiDemoScenario[] = [
  {
    id: "bulk",
    label: "Input Bulk",
    prompt: "Kopi susu 28rb + makan siang 45rb pakai GoPay",
    items: [
      {
        note: "Kopi susu",
        category: "Makan & Minum",
        account: "GoPay",
        amount: "-Rp 28.000",
        type: "EXPENSE",
      },
      {
        note: "Makan siang",
        category: "Makan & Minum",
        account: "GoPay",
        amount: "-Rp 45.000",
        type: "EXPENSE",
      },
    ],
  },
  {
    id: "income",
    label: "Pemasukan",
    prompt: "Gaji bulan ini 8,5jt masuk rekening BCA",
    items: [
      {
        note: "Gaji bulan ini",
        category: "Gaji",
        account: "BCA",
        amount: "+Rp 8.500.000",
        type: "INCOME",
      },
    ],
  },
  {
    id: "mixed",
    label: "Multi Akun",
    prompt: "Bensin 50rb tunai, bayar listrik 320rb BCA",
    items: [
      {
        note: "Bensin",
        category: "Transportasi",
        account: "Dompet Tunai",
        amount: "-Rp 50.000",
        type: "EXPENSE",
      },
      {
        note: "Bayar listrik",
        category: "Tagihan & Utilitas",
        account: "BCA",
        amount: "-Rp 320.000",
        type: "EXPENSE",
      },
    ],
  },
];

/**
 * Interactive & animated Quick-Add preview (AI + Manual) inside the priority Bento card.
 */
function AiQuickAddShowcase() {
  const [inputMode, setInputMode] = useState<"ai" | "manual">("ai");
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [typedLen, setTypedLen] = useState(0);
  const [phase, setPhase] = useState<"typing" | "analyzing" | "parsed">("typing");

  const scenario = AI_DEMO_SCENARIOS[scenarioIdx] ?? AI_DEMO_SCENARIOS[0];

  useEffect(() => {
    if (inputMode !== "ai") return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      setTypedLen(scenario.prompt.length);
      setPhase("parsed");
      return;
    }

    setTypedLen(0);
    setPhase("typing");

    let cancelled = false;
    let charIndex = 0;
    const timers: number[] = [];

    const typeNext = () => {
      if (cancelled) return;
      charIndex += 1;
      setTypedLen(charIndex);
      if (charIndex < scenario.prompt.length) {
        const delay = scenario.prompt[charIndex - 1] === " " ? 42 : 30;
        timers.push(window.setTimeout(typeNext, delay));
      } else {
        timers.push(
          window.setTimeout(() => {
            if (cancelled) return;
            setPhase("analyzing");
            timers.push(
              window.setTimeout(() => {
                if (cancelled) return;
                setPhase("parsed");
                timers.push(
                  window.setTimeout(() => {
                    if (cancelled) return;
                    setScenarioIdx((prev) => (prev + 1) % AI_DEMO_SCENARIOS.length);
                  }, 3200),
                );
              }, 950),
            );
          }, 260),
        );
      }
    };

    timers.push(window.setTimeout(typeNext, 260));

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [inputMode, scenarioIdx, scenario.prompt]);

  const displayedPrompt = scenario.prompt.slice(0, typedLen);

  return (
    <div className="relative overflow-hidden rounded-xl border border-[#3B82F6]/25 bg-[var(--color-bg)]/75 p-3.5 backdrop-blur-sm sm:p-4">
      {/* Mode switcher: Input AI & Input Manual */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] p-0.5">
          <button
            type="button"
            onClick={() => setInputMode("ai")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-[10.5px] font-medium transition-colors ${
              inputMode === "ai"
                ? "bg-[#3B82F6] text-white shadow-sm"
                : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            }`}
          >
            <Sparkles
              className={`h-3 w-3 ${inputMode === "ai" ? "animate-ai-sparkle" : ""}`}
              strokeWidth={2}
            />
            <span>Input AI</span>
          </button>
          <button
            type="button"
            onClick={() => setInputMode("manual")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-[10.5px] font-medium transition-colors ${
              inputMode === "manual"
                ? "bg-[var(--color-card-top)] text-[var(--color-text-primary)] shadow-sm"
                : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            }`}
          >
            <span>Input Manual</span>
          </button>
        </div>

        {inputMode === "ai" ? (
          <div className="flex items-center gap-1">
            {AI_DEMO_SCENARIOS.map((item, idx) => {
              const active = idx === scenarioIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScenarioIdx(idx)}
                  className={`rounded-md px-2 py-0.5 font-mono text-[10px] transition-colors ${
                    active
                      ? "bg-[#3B82F6]/15 font-semibold text-[#3B82F6]"
                      : "text-[var(--color-text-muted)] hover:bg-[var(--color-nested)] hover:text-[var(--color-text-primary)]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        ) : (
          <span className="font-mono text-[10px] text-[var(--color-text-muted)]">
            3 langkah ringkas
          </span>
        )}
      </div>

      <div className="h-[186px] sm:h-[176px]">
      {inputMode === "ai" ? (
        <div className="flex h-full flex-col">
          {/* Simulated Natural Language Input Box */}
          <div className="relative flex h-[56px] shrink-0 items-center overflow-hidden rounded-lg border border-[var(--color-border-strong)]/80 bg-[var(--color-nested)] px-3 sm:h-[46px]">
            {phase === "analyzing" && (
              <div
                aria-hidden="true"
                className="animate-ai-scan pointer-events-none absolute inset-y-0 left-0 w-2/5 bg-gradient-to-r from-transparent via-[#3B82F6]/22 to-transparent"
              />
            )}
            <div className="relative flex w-full items-center justify-between gap-2">
              <p className="text-xs font-medium leading-snug text-[var(--color-text-primary)] sm:text-[13px]">
                <span>{displayedPrompt}</span>
                {phase === "typing" && (
                  <span
                    aria-hidden="true"
                    className="animate-caret-blink ml-0.5 inline-block h-3.5 w-[1.5px] translate-y-[2px] bg-[#3B82F6]"
                  />
                )}
              </p>
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[9.5px] font-medium transition-colors ${
                  phase === "analyzing"
                    ? "bg-[#3B82F6]/15 text-[#3B82F6]"
                    : phase === "parsed"
                      ? "bg-[var(--color-income-bg)] text-[var(--color-income)]"
                      : "bg-[var(--color-card-top)] text-[var(--color-text-muted)]"
                }`}
              >
                {phase === "analyzing" ? (
                  <>
                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                    <span>Memproses</span>
                  </>
                ) : phase === "parsed" ? (
                  <>
                    <CheckCircle2 className="h-2.5 w-2.5" />
                    <span>Terbaca</span>
                  </>
                ) : (
                  <span>Ketik bebas</span>
                )}
              </span>
            </div>
          </div>

          {/* Parsed Structured Transaction Output */}
          <div className="mt-2.5 h-[120px] shrink-0 overflow-hidden">
            {phase === "parsed" ? (
              <div className="space-y-1.5">
                {scenario.items.map((tx, idx) => (
                  <div
                    key={`${scenario.id}-${tx.note}`}
                    style={{ animationDelay: `${idx * 90}ms` }}
                    className="animate-field-in flex items-center justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-card-top)]/90 px-2.5 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          tx.type === "INCOME"
                            ? "bg-[var(--color-income)]"
                            : "bg-[var(--color-expense)]"
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-[var(--color-text-primary)]">
                          {tx.note}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1 font-mono text-[9.5px] text-[var(--color-text-muted)]">
                          <span className="rounded bg-[var(--color-nested)] px-1.5 py-0.25 text-[var(--color-text-secondary)]">
                            {tx.category}
                          </span>
                          <span>·</span>
                          <span>{tx.account}</span>
                        </div>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-xs font-semibold tabular-nums ${
                        tx.type === "INCOME"
                          ? "text-[var(--color-income)]"
                          : "text-[var(--color-expense)]"
                      }`}
                    >
                      {tx.amount}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex h-full flex-col justify-center gap-2.5 rounded-lg border border-dashed border-[var(--color-border)] px-3 py-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        phase === "analyzing"
                          ? "animate-pulse bg-[#3B82F6]"
                          : "bg-[var(--color-border-strong)]"
                      }`}
                    />
                    <div
                      className={`h-2.5 w-28 rounded ${
                        phase === "analyzing"
                          ? "animate-shimmer"
                          : "bg-[var(--color-nested)]"
                      }`}
                    />
                  </div>
                  <div
                    className={`h-2.5 w-16 rounded ${
                      phase === "analyzing"
                        ? "animate-shimmer"
                        : "bg-[var(--color-nested)]"
                    }`}
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        phase === "analyzing"
                          ? "animate-pulse bg-[#3B82F6]/70"
                          : "bg-[var(--color-border-strong)]"
                      }`}
                    />
                    <div
                      className={`h-2.5 w-20 rounded ${
                        phase === "analyzing"
                          ? "animate-shimmer"
                          : "bg-[var(--color-nested)]"
                      }`}
                    />
                  </div>
                  <div
                    className={`h-2.5 w-14 rounded ${
                      phase === "analyzing"
                        ? "animate-shimmer"
                        : "bg-[var(--color-nested)]"
                    }`}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Compact Manual Input Preview */
        <div className="animate-field-in flex h-full flex-col justify-between">
          <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-[var(--color-nested)] p-1 font-mono text-[10px]">
            <span className="rounded-md bg-[var(--color-expense-bg)] py-1 text-center font-semibold text-[var(--color-expense)]">
              Pengeluaran
            </span>
            <span className="py-1 text-center text-[var(--color-text-muted)]">
              Pemasukan
            </span>
            <span className="py-1 text-center text-[var(--color-text-muted)]">
              Transfer
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-card-top)]/90 px-2.5 py-2">
              <p className="font-mono text-[9px] uppercase tracking-wider text-[var(--color-text-muted)]">
                Nominal
              </p>
              <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-[var(--color-text-primary)]">
                Rp 45.000
              </p>
            </div>
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-card-top)]/90 px-2.5 py-2">
              <p className="font-mono text-[9px] uppercase tracking-wider text-[var(--color-text-muted)]">
                Kategori
              </p>
              <p className="mt-0.5 truncate text-xs font-medium text-[var(--color-text-primary)]">
                Makan &amp; Minum
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-card-top)]/90 px-2.5 py-2">
            <div>
              <p className="font-mono text-[9px] uppercase tracking-wider text-[var(--color-text-muted)]">
                Sumber Dana
              </p>
              <p className="mt-0.5 text-xs font-medium text-[var(--color-text-primary)]">
                GoPay · Hari ini
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-md bg-[#3B82F6] px-2.5 py-1 font-mono text-[10px] font-medium text-white">
              <CheckCircle2 className="h-3 w-3" />
              <span>Simpan</span>
            </span>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

function ValuePropIllustration({
  kind,
}: {
  kind: (typeof VALUE_PROPS)[number]["key"];
}) {
  if (kind === "quick-add") {
    return (
      <svg
        viewBox="0 0 88 52"
        fill="none"
        className="h-12 w-auto text-[var(--color-text-primary)]"
        aria-hidden="true"
      >
        <rect
          x="2"
          y="6"
          width="50"
          height="40"
          rx="6"
          stroke="currentColor"
          strokeOpacity="0.28"
          strokeWidth="1.4"
        />
        <line
          x1="12"
          y1="18"
          x2="40"
          y2="18"
          stroke="currentColor"
          strokeOpacity="0.6"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeDasharray="28"
        >
          <animate
            attributeName="stroke-dashoffset"
            values="28;0;0;28"
            keyTimes="0;0.25;0.82;1"
            dur="3.6s"
            repeatCount="indefinite"
          />
        </line>
        <line
          x1="12"
          y1="26"
          x2="34"
          y2="26"
          stroke="currentColor"
          strokeOpacity="0.55"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeDasharray="22"
        >
          <animate
            attributeName="stroke-dashoffset"
            values="22;22;0;0;22"
            keyTimes="0;0.15;0.42;0.82;1"
            dur="3.6s"
            repeatCount="indefinite"
          />
        </line>
        <line
          x1="12"
          y1="34"
          x2="26"
          y2="34"
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeDasharray="14"
        >
          <animate
            attributeName="stroke-dashoffset"
            values="14;14;0;0;14"
            keyTimes="0;0.32;0.54;0.82;1"
            dur="3.6s"
            repeatCount="indefinite"
          />
        </line>
        <path
          d="M58 26H66"
          stroke="#3B82F6"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeDasharray="2 3"
        >
          <animate
            attributeName="stroke-dashoffset"
            from="10"
            to="0"
            dur="1.4s"
            repeatCount="indefinite"
          />
        </path>
        <circle cx="76" cy="26" r="9" stroke="#3B82F6" strokeWidth="1.4">
          <animate
            attributeName="stroke-opacity"
            values="0.45;1;0.45"
            dur="2.8s"
            repeatCount="indefinite"
          />
        </circle>
        <path
          d="M72.5 26.2L75 28.7L79.8 23.6"
          stroke="#3B82F6"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="12"
        >
          <animate
            attributeName="stroke-dashoffset"
            values="12;12;0;0;12"
            keyTimes="0;0.45;0.65;0.88;1"
            dur="3.6s"
            repeatCount="indefinite"
          />
        </path>
      </svg>
    );
  }

  if (kind === "clarity") {
    return (
      <svg
        viewBox="0 0 88 52"
        fill="none"
        className="h-12 w-auto text-[var(--color-text-primary)]"
        aria-hidden="true"
      >
        <path
          d="M4 26H30C42 26 42 14 56 14H82"
          stroke="currentColor"
          strokeOpacity="0.55"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M30 26C42 26 42 38 56 38H82"
          stroke="currentColor"
          strokeOpacity="0.28"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeDasharray="3 4"
        />
        <circle cx="8" cy="26" r="2.8" fill="currentColor" fillOpacity="0.7" />
        <circle cx="78" cy="14" r="3" fill="#3B82F6" />
        <circle cx="78" cy="38" r="3" fill="#EAB393" />
        <circle r="2.2" fill="#3B82F6">
          <animateMotion
            dur="2.8s"
            repeatCount="indefinite"
            path="M4 26H30C42 26 42 14 56 14H78"
          />
          <animate
            attributeName="opacity"
            values="0;1;1;0"
            keyTimes="0;0.1;0.88;1"
            dur="2.8s"
            repeatCount="indefinite"
          />
        </circle>
        <circle r="2" fill="#EAB393">
          <animateMotion
            dur="3.4s"
            begin="0.9s"
            repeatCount="indefinite"
            path="M30 26C42 26 42 38 56 38H78"
          />
          <animate
            attributeName="opacity"
            values="0;1;1;0"
            keyTimes="0;0.12;0.88;1"
            dur="3.4s"
            begin="0.9s"
            repeatCount="indefinite"
          />
        </circle>
      </svg>
    );
  }

  if (kind === "accounts") {
    return (
      <svg
        viewBox="0 0 88 52"
        fill="none"
        className="h-12 w-auto text-[var(--color-text-primary)]"
        aria-hidden="true"
      >
        {/* Tiga kartu sumber dana (Bank, E-Wallet, Tunai) */}
        <rect
          x="4"
          y="6"
          width="34"
          height="11"
          rx="3.5"
          stroke="currentColor"
          strokeOpacity="0.65"
          strokeWidth="1.4"
        />
        <line
          x1="10"
          y1="11.5"
          x2="24"
          y2="11.5"
          stroke="#3B82F6"
          strokeWidth="1.6"
          strokeLinecap="round"
        />

        <rect
          x="4"
          y="20.5"
          width="34"
          height="11"
          rx="3.5"
          stroke="currentColor"
          strokeOpacity="0.5"
          strokeWidth="1.4"
        />
        <line
          x1="10"
          y1="26"
          x2="28"
          y2="26"
          stroke="currentColor"
          strokeOpacity="0.65"
          strokeWidth="1.6"
          strokeLinecap="round"
        />

        <rect
          x="4"
          y="35"
          width="34"
          height="11"
          rx="3.5"
          stroke="currentColor"
          strokeOpacity="0.35"
          strokeWidth="1.4"
        />
        <line
          x1="10"
          y1="40.5"
          x2="20"
          y2="40.5"
          stroke="#EAB393"
          strokeWidth="1.6"
          strokeLinecap="round"
        />

        {/* Jalur sinkronisasi ke ringkasan saldo */}
        <path
          d="M38 11.5H50C56 11.5 56 26 64 26H70"
          stroke="currentColor"
          strokeOpacity="0.35"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <path
          d="M38 26H70"
          stroke="currentColor"
          strokeOpacity="0.35"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <path
          d="M38 40.5H50C56 40.5 56 26 64 26H70"
          stroke="currentColor"
          strokeOpacity="0.35"
          strokeWidth="1.3"
          strokeLinecap="round"
        />

        {/* Pulse sync dari akun ke pusat saldo */}
        <circle r="2.1" fill="#3B82F6">
          <animateMotion
            dur="2.6s"
            repeatCount="indefinite"
            path="M38 11.5H50C56 11.5 56 26 64 26H70"
          />
          <animate
            attributeName="opacity"
            values="0;1;1;0"
            keyTimes="0;0.12;0.85;1"
            dur="2.6s"
            repeatCount="indefinite"
          />
        </circle>
        <circle r="2" fill="#EAB393">
          <animateMotion
            dur="3.1s"
            begin="0.8s"
            repeatCount="indefinite"
            path="M38 40.5H50C56 40.5 56 26 64 26H70"
          />
          <animate
            attributeName="opacity"
            values="0;1;1;0"
            keyTimes="0;0.12;0.85;1"
            dur="3.1s"
            begin="0.8s"
            repeatCount="indefinite"
          />
        </circle>

        {/* Node saldo terpadu */}
        <circle cx="77" cy="26" r="7.5" stroke="#3B82F6" strokeWidth="1.5">
          <animate
            attributeName="stroke-opacity"
            values="0.5;1;0.5"
            dur="2.6s"
            repeatCount="indefinite"
          />
        </circle>
        <circle cx="77" cy="26" r="2.8" fill="#3B82F6" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 88 52"
      fill="none"
      className="h-12 w-auto text-[var(--color-text-primary)]"
      aria-hidden="true"
    >
      <path
        d="M4 42H84"
        stroke="currentColor"
        strokeOpacity="0.2"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M4 36L20 31L34 34L50 21L64 25L80 12"
        stroke="currentColor"
        strokeOpacity="0.72"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="110"
      >
        <animate
          attributeName="stroke-dashoffset"
          values="110;0;0;110"
          keyTimes="0;0.52;0.86;1"
          dur="4s"
          repeatCount="indefinite"
        />
      </path>
      <path
        d="M4 36L20 31L34 34L50 21L64 25L80 12V42H4V36Z"
        fill="#3B82F6"
        fillOpacity="0.08"
      >
        <animate
          attributeName="fill-opacity"
          values="0;0.1;0.1;0"
          keyTimes="0;0.55;0.86;1"
          dur="4s"
          repeatCount="indefinite"
        />
      </path>
      <circle cx="80" cy="12" r="3.2" fill="#3B82F6">
        <animate
          attributeName="r"
          values="2.6;4;2.6"
          dur="2s"
          repeatCount="indefinite"
        />
        <animate
          attributeName="opacity"
          values="0.65;1;0.65"
          dur="2s"
          repeatCount="indefinite"
        />
      </circle>
    </svg>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeNext(searchParams.get("next"));
  const urlError = searchParams.get("error");

  const initialUrlError =
    urlError === "confirm_failed"
      ? "Link verifikasi tidak valid atau sudah kedaluwarsa. Silakan coba lagi."
      : urlError === "auth_callback_failed"
        ? "Autentikasi gagal diselesaikan. Silakan masuk kembali."
        : null;

  const [mode, setMode] = useState<"login" | "register" | "forgot">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [error, setError] = useState<string | null>(initialUrlError);
  const [info, setInfo] = useState<string | null>(null);

  if (!isSupabaseConfigured()) {
    return <SetupRequired />;
  }

  function scrollToAuth(targetMode?: "login" | "register") {
    if (targetMode) {
      setMode(targetMode);
      setError(null);
      setInfo(null);
    }
    const el = document.getElementById("auth-section");
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!email.trim()) {
      setError("Email wajib diisi");
      return;
    }

    if (mode !== "forgot" && !password) {
      setError("Kata sandi wajib diisi");
      return;
    }

    if (mode === "register") {
      if (!fullName.trim()) {
        setError("Nama wajib diisi");
        return;
      }
      if (password.length < 6) {
        setError("Kata sandi minimal 6 karakter");
        return;
      }
      if (password !== confirmPassword) {
        setError("Konfirmasi kata sandi tidak cocok");
        return;
      }
    }

    setLoading(true);
    let navigating = false;
    try {
      const supabase = createClient();

      if (mode === "forgot") {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset-password`,
          }
        );

        if (resetError) {
          setError(resetError.message);
          return;
        }

        setInfo(
          "Link reset kata sandi telah dikirim ke email Anda. Silakan cek kotak masuk."
        );
        setMode("login");
        return;
      }

      if (mode === "login") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (signInError) {
          if (signInError.message.toLowerCase().includes("invalid login")) {
            setError("Email atau kata sandi salah");
          } else if (
            signInError.message.toLowerCase().includes("email not confirmed")
          ) {
            setError(
              "Email belum dikonfirmasi. Cek kotak masuk Anda untuk link verifikasi."
            );
          } else {
            setError(signInError.message);
          }
          return;
        }

        navigating = true;
        setRedirecting(true);
        router.replace(nextPath);
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim(),
            },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
          },
        });

        if (signUpError) {
          setError(signUpError.message);
          return;
        }

        if (data.session) {
          navigating = true;
          setRedirecting(true);
          router.replace(nextPath);
        } else {
          setInfo(
            "Pendaftaran berhasil. Silakan cek email Anda untuk mengonfirmasi akun lalu masuk kembali."
          );
          setMode("login");
          setPassword("");
          setConfirmPassword("");
        }
      }
    } catch {
      setError("Terjadi kesalahan koneksi. Periksa konfigurasi Supabase Anda.");
    } finally {
      // Pertahankan loading overlay sampai halaman tujuan selesai dimuat
      if (!navigating) {
        setLoading(false);
      }
    }
  }

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-[var(--color-bg)]">
      {/* Animated 3D Background Canvas */}
      <Animated3DBackground />

      {/* Foreground Content */}
      <div className="relative z-10">
        {/* Quiet Sticky Top Navigation */}
        <header className="sticky top-0 z-20 border-b border-[var(--color-border)]/70 bg-[var(--color-bg)]/95 md:bg-[var(--color-bg)]/75 md:backdrop-blur-md">
          <div className="mx-auto flex h-16 w-full items-center justify-between px-5 sm:px-8 lg:max-w-[80%]">
            <SakuinLogo size={30} showWordmark />
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => scrollToAuth("register")}
                className="inline-flex h-10 items-center rounded-lg bg-[#3B82F6] px-4 text-xs font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_14px_-4px_rgba(59,130,246,0.6)] transition-colors hover:bg-[#2563EB] active:scale-[0.98] sm:h-9 sm:px-3.5"
              >
                Mulai Gratis
              </button>
              <ThemeToggle compact />
            </div>
          </div>
        </header>

        {/* SECTION 1: Hero Landing Page (Title, Caption, CTA, Mouse-Interactive 3D Exploded View) */}
        <section
          id="hero-section"
          className="mx-auto grid min-h-[calc(100dvh-64px)] w-full grid-cols-1 items-center gap-10 px-5 py-12 sm:px-8 lg:max-w-[80%] lg:grid-cols-12 lg:gap-12 lg:py-16"
        >
          <div className="animate-page-enter space-y-6 lg:col-span-6">
            <h1 className="text-[40px] font-medium leading-[1.08] tracking-tight text-[var(--color-text-primary)] sm:text-[54px]">
              Kendalikan keuangan lebih{" "}
              <span className="relative inline-block">
                <span className="relative z-10">tenang</span>
                <svg
                  viewBox="0 0 140 16"
                  fill="none"
                  className="pointer-events-none absolute -bottom-1 left-0 w-full"
                  aria-hidden="true"
                >
                  <path
                    d="M3 11C34 5 78 4 137 10"
                    stroke="#3B82F6"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    className="animate-draw-stroke"
                  />
                </svg>
              </span>
              , tanpa{" "}
              <span className="relative inline-block px-1">
                <span className="relative z-10">rumit</span>
                <svg
                  viewBox="0 0 132 54"
                  fill="none"
                  className="pointer-events-none absolute -inset-x-2 -inset-y-1 h-[calc(100%+8px)] w-[calc(100%+16px)]"
                  aria-hidden="true"
                >
                  <path
                    d="M14 27C10 11 45 5 80 6C116 7 128 19 121 33C113 48 64 51 28 45C9 42 5 33 16 20"
                    stroke="#EAB393"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    className="animate-draw-stroke-delay"
                  />
                </svg>
              </span>
            </h1>

            <p className="max-w-lg text-base leading-relaxed text-[var(--color-text-secondary)]">
              Dari pengeluaran harian hingga tagihan rutin, catat dengan cepat
              dalam satu tempat. Pantau saldo setiap rekening secara jelas dan
              kenali pola belanjamu setiap bulan.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => scrollToAuth("login")}
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#3B82F6] px-6 text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_8px_22px_-6px_rgba(59,130,246,0.65)] transition-[background-color,transform] hover:bg-[#2563EB] active:scale-[0.98]"
              >
                <span>Masuk ke Sakuin</span>
                <ArrowDown className="h-4 w-4" strokeWidth={1.8} />
              </button>
              <button
                type="button"
                onClick={() => scrollToAuth("register")}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-card-top)]/75 px-5 text-sm font-medium text-[var(--color-text-primary)] backdrop-blur-sm transition-colors hover:border-[#3B82F6]/45 hover:text-[#3B82F6] active:scale-[0.98]"
              >
                Buat Akun Baru
              </button>
            </div>
          </div>

          <div
            className="animate-card-in lg:col-span-6"
            style={{ animationDelay: "120ms" }}
          >
            <ExplodedFeatureShowcase />
          </div>
        </section>

        {/* SECTION 2: Friendly Value Propositions (Bento Grid) */}
        <section className="mx-auto w-full px-5 py-12 sm:px-8 lg:max-w-[80%]">
          <RevealOnScroll className="mb-8 max-w-xl">
            <h2 className="text-2xl font-medium tracking-tight text-[var(--color-text-primary)] sm:text-3xl">
              Pencatatan terasa lebih ringan
            </h2>
            <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
              Tanpa rumus rumit atau tabel yang melelahkan. Setiap informasi
              penting tersaji jelas dalam sekali lihat.
            </p>
          </RevealOnScroll>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12">
            {/* 01: Priority Featured Bento Card (AI Quick-Add Highlight) */}
            <RevealOnScroll
              delay={0}
              className="h-full md:col-span-2 lg:col-span-6 lg:row-span-2"
            >
              <div className="tactile-card relative flex h-full flex-col justify-between border-[#3B82F6]/40 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_18px_42px_-20px_rgba(59,130,246,0.38)] transition-[border-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[#3B82F6]/65 sm:p-6">
                {/* Subtle primary ambient tint exclusive to priority card */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_55%_at_12%_0%,rgba(59,130,246,0.14),transparent_65%),radial-gradient(ellipse_55%_45%_at_95%_100%,rgba(234,179,147,0.09),transparent_65%)]"
                />

                <div className="relative z-10 flex h-full flex-col justify-between gap-5">
                  <div>
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <h3 className="text-xl font-medium tracking-tight text-[var(--color-text-primary)] sm:text-2xl">
                        {VALUE_PROPS[0].title}
                      </h3>
                      <span className="shrink-0 font-mono text-[11px] font-semibold text-[#3B82F6]">
                        {VALUE_PROPS[0].number}
                      </span>
                    </div>

                    <p className="max-w-xl text-xs leading-relaxed text-[var(--color-text-secondary)] sm:text-[13px]">
                      {VALUE_PROPS[0].desc}
                    </p>
                  </div>

                  {/* Interactive AI + Manual Quick-Add Preview */}
                  <AiQuickAddShowcase />


                </div>
              </div>
            </RevealOnScroll>

            {/* 02: Wide Top-Right Bento Card */}
            <RevealOnScroll
              delay={90}
              className="h-full md:col-span-2 lg:col-span-6"
            >
              <div className="tactile-card flex h-full flex-col justify-between gap-4 p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[var(--color-border-strong)] sm:flex-row sm:items-center">
                <div className="flex-1">
                  <span className="mb-2 inline-block font-mono text-[11px] text-[var(--color-text-muted)]">
                    {VALUE_PROPS[1].number}
                  </span>
                  <h3 className="text-base font-medium text-[var(--color-text-primary)]">
                    {VALUE_PROPS[1].title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                    {VALUE_PROPS[1].desc}
                  </p>
                </div>
                <div className="flex shrink-0 items-center justify-start rounded-xl border border-[var(--color-border)] bg-[var(--color-nested)]/70 px-4 py-3 sm:justify-center">
                  <ValuePropIllustration kind={VALUE_PROPS[1].key} />
                </div>
              </div>
            </RevealOnScroll>

            {/* 03: Bottom-Right Left Bento Card */}
            <RevealOnScroll
              delay={160}
              className="h-full md:col-span-1 lg:col-span-3"
            >
              <div className="tactile-card flex h-full flex-col justify-start gap-4 p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[var(--color-border-strong)]">
                <div className="flex items-start justify-between gap-3">
                  <ValuePropIllustration kind={VALUE_PROPS[2].key} />
                  <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                    {VALUE_PROPS[2].number}
                  </span>
                </div>
                <div>
                  <h3 className="text-[15px] font-medium text-[var(--color-text-primary)]">
                    {VALUE_PROPS[2].title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                    {VALUE_PROPS[2].desc}
                  </p>
                </div>
              </div>
            </RevealOnScroll>

            {/* 04: Bottom-Right Right Bento Card */}
            <RevealOnScroll
              delay={230}
              className="h-full md:col-span-1 lg:col-span-3"
            >
              <div className="tactile-card flex h-full flex-col justify-start gap-4 p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[var(--color-border-strong)]">
                <div className="flex items-start justify-between gap-3">
                  <ValuePropIllustration kind={VALUE_PROPS[3].key} />
                  <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                    {VALUE_PROPS[3].number}
                  </span>
                </div>
                <div>
                  <h3 className="text-[15px] font-medium text-[var(--color-text-primary)]">
                    {VALUE_PROPS[3].title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                    {VALUE_PROPS[3].desc}
                  </p>
                </div>
              </div>
            </RevealOnScroll>
          </div>
        </section>

        {/* SECTION 3: Login / Register Section (Below Landing Page) */}
        <section
          id="auth-section"
          className="mx-auto flex min-h-[80dvh] w-full flex-col items-center justify-center px-5 py-16 sm:px-8 lg:max-w-[80%]"
        >
          <RevealOnScroll className="mb-8 text-center">
            <SakuinLogo size={42} className="justify-center" />
            <h2 className="mt-4 text-2xl font-medium tracking-tight text-[var(--color-text-primary)] sm:text-3xl">
              {mode === "login"
                ? "Selamat datang"
                : mode === "register"
                  ? "Mulai kelola keuanganmu bersama Sakuin"
                  : "Atur ulang kata sandi"}
            </h2>
            <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
              {mode === "login"
                ? "Masuk untuk melihat ringkasan saldo, mutasi, dan tren terbarumu."
                : mode === "register"
                  ? "Gratis digunakan. Kategori dan sumber dana dasar langsung tersedia otomatis."
                  : "Masukkan email terdaftar, dan kami akan mengirimkan tautan pemulihan."}
            </p>
          </RevealOnScroll>

          <RevealOnScroll delay={140} className="w-full max-w-md">
          <div
            className={`tactile-card w-full overflow-hidden p-6 transition-[min-height,padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] sm:p-7 ${
              mode === "register"
                ? "min-h-[490px]"
                : mode === "login"
                  ? "min-h-[325px]"
                  : "min-h-[235px]"
            }`}
          >
            {mode !== "forgot" && (
              <div className="relative mb-5 grid grid-cols-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] p-1 font-mono text-[11px]">
                {/* Sliding active highlight pill */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-md bg-[#3B82F6]/20 shadow-[inset_0_1px_0_rgba(59,130,246,0.28)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{
                    transform:
                      mode === "register"
                        ? "translateX(calc(100% + 0px))"
                        : "translateX(0)",
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError(null);
                    setInfo(null);
                  }}
                  className={`relative z-10 h-10 rounded-md font-semibold transition-colors duration-200 sm:h-8 ${
                    mode === "login"
                      ? "text-[#3B82F6]"
                      : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                  }`}
                >
                  MASUK
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setError(null);
                    setInfo(null);
                  }}
                  className={`relative z-10 h-10 rounded-md font-semibold transition-colors duration-200 sm:h-8 ${
                    mode === "register"
                      ? "text-[#3B82F6]"
                      : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                  }`}
                >
                  DAFTAR
                </button>
              </div>
            )}

            {error && (
              <div className="mb-4 flex items-start gap-2 rounded-lg border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] px-3 py-2 text-sm text-[var(--color-expense)]">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  strokeWidth={1.6}
                />
                <span>{error}</span>
              </div>
            )}

            {info && (
              <div className="mb-4 flex items-start gap-2 rounded-lg border border-[var(--color-income-border)] bg-[var(--color-income-bg)] px-3 py-2 text-sm text-[var(--color-income)]">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0"
                  strokeWidth={1.6}
                />
                <span>{info}</span>
              </div>
            )}

            <form key={mode} onSubmit={handleSubmit} className="space-y-4">
              {mode === "register" && (
                <div
                  className="animate-field-in"
                  style={{ animationDelay: "30ms" }}
                >
                  <label
                    htmlFor="full-name"
                    className="tactile-label mb-2 block"
                  >
                    Nama
                  </label>
                  <div className="relative">
                    <User
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
                      strokeWidth={1.6}
                    />
                    <input
                      id="full-name"
                      type="text"
                      autoComplete="name"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Nama lengkap Anda"
                      className="tactile-input h-11 w-full pl-9 pr-3 text-sm sm:h-10"
                    />
                  </div>
                </div>
              )}

              <div
                className="animate-field-in"
                style={{
                  animationDelay: mode === "register" ? "85ms" : "30ms",
                }}
              >
                <label htmlFor="email" className="tactile-label mb-2 block">
                  Email
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
                    strokeWidth={1.6}
                  />
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="tactile-input h-11 w-full pl-9 pr-3 text-sm sm:h-10"
                  />
                </div>
              </div>

              {mode !== "forgot" && (
                <div
                  className="animate-field-in"
                  style={{
                    animationDelay: mode === "register" ? "140ms" : "85ms",
                  }}
                >
                  <div className="mb-2 flex items-center justify-between">
                    <label htmlFor="password" className="tactile-label">
                      Kata sandi
                    </label>
                    {mode === "login" && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode("forgot");
                          setError(null);
                          setInfo(null);
                        }}
                        className="font-mono text-[11px] text-[var(--color-text-secondary)] transition-colors hover:text-[#3B82F6]"
                      >
                        Lupa sandi?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
                      strokeWidth={1.6}
                    />
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={
                        mode === "login" ? "current-password" : "new-password"
                      }
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="tactile-input h-11 w-full pl-9 pr-10 text-sm sm:h-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text-primary)]"
                      aria-label="Tampilkan atau sembunyikan kata sandi"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" strokeWidth={1.6} />
                      ) : (
                        <Eye className="h-4 w-4" strokeWidth={1.6} />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {mode === "register" && (
                <div
                  className="animate-field-in"
                  style={{ animationDelay: "195ms" }}
                >
                  <label
                    htmlFor="confirm-password"
                    className="tactile-label mb-2 block"
                  >
                    Konfirmasi sandi
                  </label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
                      strokeWidth={1.6}
                    />
                    <input
                      id="confirm-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Ulangi kata sandi"
                      className="tactile-input h-11 w-full pl-9 pr-3 text-sm sm:h-10"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#3B82F6] text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_18px_-6px_rgba(59,130,246,0.55)] transition-colors hover:bg-[#2563EB] active:scale-[0.98] disabled:opacity-60 sm:h-10"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {mode === "login"
                  ? "Masuk"
                  : mode === "register"
                    ? "Buat Akun"
                    : "Kirim Link Reset"}
              </button>
            </form>

            {mode === "forgot" && (
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className="mt-4 w-full text-center font-mono text-xs text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
              >
                Kembali ke halaman masuk
              </button>
            )}
          </div>
          </RevealOnScroll>

          <button
            type="button"
            onClick={() => {
              document
                .getElementById("hero-section")
                ?.scrollIntoView({ behavior: "smooth" });
            }}
            className="mt-8 inline-flex items-center gap-1.5 font-mono text-xs text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text-primary)]"
          >
            <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.6} />
            Kembali ke atas
          </button>
        </section>
      </div>

      {/* Full-screen Loading Overlay saat autentikasi */}
      <ModalPortal open={loading} align="center">
        <div className="animate-panel-in tactile-card flex w-full max-w-xs flex-col items-center gap-3 p-6 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#3B82F6]/30 bg-[#3B82F6]/12 text-[#3B82F6]">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
          <div>
            <p className="text-sm font-medium text-[var(--color-text-primary)]">
              {redirecting
                ? "Berhasil! Membuka Sakuin..."
                : mode === "login"
                  ? "Sedang masuk..."
                  : mode === "register"
                    ? "Membuat akun..."
                    : "Mengirim link reset..."}
            </p>
            <p className="mt-1 font-mono text-xs text-[var(--color-text-secondary)]">
              {redirecting
                ? "Menyiapkan ringkasan keuangan Anda"
                : "Mohon tunggu sebentar"}
            </p>
          </div>
        </div>
      </ModalPortal>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="tactile-backdrop flex min-h-dvh items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-[#3B82F6]" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
