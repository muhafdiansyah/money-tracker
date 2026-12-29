"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
  Wallet,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { SetupRequired } from "@/components/SetupRequired";
import { ThemeToggle } from "@/components/ThemeProvider";
import { ModalPortal } from "@/components/ui/ModalPortal";

function sanitizeNext(next: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return "/";
  }
  return next;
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
  const [error, setError] = useState<string | null>(initialUrlError);
  const [info, setInfo] = useState<string | null>(null);

  if (!isSupabaseConfigured()) {
    return <SetupRequired />;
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

        router.push(nextPath);
        router.refresh();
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
          router.push(nextPath);
          router.refresh();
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
      setLoading(false);
    }
  }

  return (
    <div className="tactile-backdrop relative flex min-h-dvh flex-col justify-center px-4 py-10">
      <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>

      <div className="animate-tactile-in mx-auto w-full max-w-sm">
        {/* Brand */}
        <div className="mb-8">
          <div className="mb-3 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#3B82F6] text-white shadow-[0_6px_16px_-4px_rgba(59,130,246,0.6)]">
              <Wallet className="h-4.5 w-4.5" strokeWidth={1.75} />
            </div>
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
              DompetKu
            </span>
          </div>
          <h1 className="text-[32px] font-medium leading-[1.08] tracking-tight text-[var(--color-text-primary)]">
            Akses akun
          </h1>
          <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
            Catatan keuangan pribadi untuk arus kas dan saldo rekening
          </p>
        </div>

        {/* Auth Card */}
        <div className="tactile-card p-6">
          {mode !== "forgot" ? (
            <div className="mb-6 grid grid-cols-2 gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-nested)] p-1 font-mono text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                  setInfo(null);
                }}
                className={`h-8 rounded-md font-semibold transition-colors ${
                  mode === "login"
                    ? "bg-[#3B82F6]/20 text-[#3B82F6]"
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
                className={`h-8 rounded-md font-semibold transition-colors ${
                  mode === "register"
                    ? "bg-[#3B82F6]/20 text-[#3B82F6]"
                    : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                DAFTAR
              </button>
            </div>
          ) : (
            <div className="mb-5">
              <h2 className="text-base font-medium text-[var(--color-text-primary)]">
                Reset kata sandi
              </h2>
              <p className="mt-1 font-mono text-xs text-[var(--color-text-secondary)]">
                Masukkan email akun untuk menerima link pemulihan
              </p>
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

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label htmlFor="full-name" className="tactile-label mb-2 block">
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
                    className="tactile-input h-10 w-full pl-9 pr-3 text-sm"
                  />
                </div>
              </div>
            )}

            <div>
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
                  className="tactile-input h-10 w-full pl-9 pr-3 text-sm"
                />
              </div>
            </div>

            {mode !== "forgot" && (
              <div>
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
                    className="tactile-input h-10 w-full pl-9 pr-10 text-sm"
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
              <div>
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
                    className="tactile-input h-10 w-full pl-9 pr-3 text-sm"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#3B82F6] text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_18px_-6px_rgba(59,130,246,0.55)] transition-colors hover:bg-[#2563EB] disabled:cursor-not-allowed disabled:opacity-60"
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

          {mode === "register" && (
            <p className="mt-4 text-center font-mono text-[11px] text-[var(--color-text-secondary)]">
              Kategori dan sumber dana dasar dibuat otomatis untuk akun baru
            </p>
          )}
        </div>
      </div>

      {/* Full-screen Loading Overlay saat autentikasi */}
      <ModalPortal open={loading} align="center">
        <div className="animate-panel-in tactile-card flex w-full max-w-xs flex-col items-center gap-3 p-6 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#3B82F6]/30 bg-[#3B82F6]/12 text-[#3B82F6]">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
          <div>
            <p className="text-sm font-medium text-[var(--color-text-primary)]">
              {mode === "login"
                ? "Sedang masuk..."
                : mode === "register"
                  ? "Membuat akun..."
                  : "Mengirim link reset..."}
            </p>
            <p className="mt-1 font-mono text-xs text-[var(--color-text-secondary)]">
              Mohon tunggu sebentar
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
