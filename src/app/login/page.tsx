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
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { SetupRequired } from "@/components/SetupRequired";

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
    <div className="flex min-h-dvh flex-col justify-center bg-[#fafafa] px-4 py-10">
      <div className="mx-auto w-full max-w-sm">
        {/* Brand */}
        <div className="mb-8">
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm bg-[#047857]" />
            <h1 className="text-lg font-semibold leading-none text-[#171717]">
              DompetKu
            </h1>
          </div>
          <p className="mt-2 text-sm text-[#525252]">
            Catatan keuangan pribadi untuk arus kas dan saldo rekening
          </p>
        </div>

        {/* Auth Card */}
        <div className="rounded-xl border border-black/[0.08] bg-white p-6">
          {mode !== "forgot" ? (
            <div className="mb-6 grid grid-cols-2 gap-1 rounded-lg border border-black/[0.08] bg-[#f4f4f5] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                  setInfo(null);
                }}
                className={`h-8 rounded-md text-xs transition-colors duration-150 ${
                  mode === "login"
                    ? "bg-white font-medium text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
                    : "text-[#525252] hover:text-[#171717]"
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError(null);
                  setInfo(null);
                }}
                className={`h-8 rounded-md text-xs transition-colors duration-150 ${
                  mode === "register"
                    ? "bg-white font-medium text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
                    : "text-[#525252] hover:text-[#171717]"
                }`}
              >
                Daftar baru
              </button>
            </div>
          ) : (
            <div className="mb-5">
              <h2 className="text-[15px] font-medium text-[#171717]">
                Reset kata sandi
              </h2>
              <p className="mt-1 text-xs text-[#737373]">
                Masukkan email akun Anda untuk menerima link pemulihan
              </p>
            </div>
          )}

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-[#dc2626]">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                strokeWidth={1.5}
              />
              <span>{error}</span>
            </div>
          )}

          {info && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-[#065f46]">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0"
                strokeWidth={1.5}
              />
              <span>{info}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-xs text-[#525252]"
              >
                Email
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373]"
                  strokeWidth={1.5}
                />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="h-10 w-full rounded-lg border border-black/[0.08] bg-white pl-9 pr-3 text-sm text-[#171717] placeholder:text-[#737373] outline-none transition-colors focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
                />
              </div>
            </div>

            {mode !== "forgot" && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label
                    htmlFor="password"
                    className="block text-xs text-[#525252]"
                  >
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
                      className="text-xs text-[#525252] transition-colors hover:text-[#171717]"
                    >
                      Lupa kata sandi
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373]"
                    strokeWidth={1.5}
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
                    className="h-10 w-full rounded-lg border border-black/[0.08] bg-white pl-9 pr-10 text-sm text-[#171717] placeholder:text-[#737373] outline-none transition-colors focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[#737373] transition-colors hover:text-[#171717]"
                    aria-label="Tampilkan atau sembunyikan kata sandi"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={1.5} />
                    )}
                  </button>
                </div>
              </div>
            )}

            {mode === "register" && (
              <div>
                <label
                  htmlFor="confirm-password"
                  className="mb-2 block text-xs text-[#525252]"
                >
                  Konfirmasi kata sandi
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373]"
                    strokeWidth={1.5}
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
                    className="h-10 w-full rounded-lg border border-black/[0.08] bg-white pl-9 pr-3 text-sm text-[#171717] placeholder:text-[#737373] outline-none transition-colors focus:border-[#047857] focus:ring-2 focus:ring-[#047857]/20"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#047857] text-sm font-medium text-white transition-colors duration-150 hover:bg-[#065f46] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === "login"
                ? "Masuk"
                : mode === "register"
                  ? "Buat akun"
                  : "Kirim link reset"}
            </button>
          </form>

          {mode === "forgot" && (
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className="mt-4 w-full text-center text-xs text-[#525252] transition-colors hover:text-[#171717]"
            >
              Kembali ke halaman masuk
            </button>
          )}

          {mode === "register" && (
            <p className="mt-4 text-center text-xs text-[#737373]">
              Kategori dan sumber dana dasar dibuat otomatis untuk akun baru
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[#fafafa]">
          <Loader2 className="h-5 w-5 animate-spin text-[#737373]" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
