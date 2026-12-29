"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Wallet,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ThemeToggle } from "@/components/ThemeProvider";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError("Kata sandi baru minimal 6 karakter");
      return;
    }
    if (password !== confirmPassword) {
      setError("Konfirmasi kata sandi tidak cocok");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });

      if (updateError) {
        setError(updateError.message);
        return;
      }

      setSuccess(true);
      setTimeout(() => {
        router.push("/");
        router.refresh();
      }, 1200);
    } catch {
      setError("Gagal memperbarui kata sandi. Coba lagi.");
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
        <div className="mb-8">
          <div className="mb-3 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#3B82F6] text-white shadow-[0_6px_16px_-4px_rgba(59,130,246,0.6)]">
              <Wallet className="h-4.5 w-4.5" strokeWidth={1.75} />
            </div>
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
              DompetKu
            </span>
          </div>
          <h1 className="text-[28px] font-medium leading-[1.1] tracking-tight text-[var(--color-text-primary)]">
            Atur Kata Sandi Baru
          </h1>
          <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
            Masukkan kata sandi baru untuk akun DompetKu Anda
          </p>
        </div>

        <div className="tactile-card p-6">
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-[var(--color-expense-border)] bg-[var(--color-expense-bg)] px-3 py-2 text-sm text-[var(--color-expense)]">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                strokeWidth={1.6}
              />
              <span>{error}</span>
            </div>
          )}

          {success ? (
            <div className="flex flex-col items-center py-4 text-center">
              <CheckCircle2
                className="mb-3 h-10 w-10 text-[var(--color-income)]"
                strokeWidth={1.6}
              />
              <p className="font-medium text-[var(--color-text-primary)]">
                Kata sandi berhasil diperbarui
              </p>
              <p className="mt-1 font-mono text-xs text-[var(--color-text-secondary)]">
                Mengalihkan ke dashboard...
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="new-password"
                  className="tactile-label mb-2 block"
                >
                  Kata Sandi Baru
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
                    strokeWidth={1.6}
                  />
                  <input
                    id="new-password"
                    type={showPassword ? "text" : "password"}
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
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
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

              <div>
                <label
                  htmlFor="confirm-new-password"
                  className="tactile-label mb-2 block"
                >
                  Konfirmasi Kata Sandi Baru
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
                    strokeWidth={1.6}
                  />
                  <input
                    id="confirm-new-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi baru"
                    className="tactile-input h-10 w-full pl-9 pr-3 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#3B82F6] text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_18px_-6px_rgba(59,130,246,0.55)] transition-colors hover:bg-[#2563EB] disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Simpan Kata Sandi Baru
              </button>

              <div className="text-center">
                <Link
                  href="/login"
                  className="font-mono text-xs text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
                >
                  Kembali ke halaman masuk
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
