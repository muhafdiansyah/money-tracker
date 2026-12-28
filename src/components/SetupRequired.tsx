import { Database, KeyRound, Terminal, Wallet } from "lucide-react";

export function SetupRequired() {
  return (
    <div className="tactile-backdrop flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="tactile-card w-full max-w-xl p-6">
        <div className="mb-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3B82F6] text-white">
              <Wallet className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
              DompetKu / Setup
            </span>
          </div>
          <h1 className="mt-4 text-2xl font-medium text-[var(--color-text-primary)]">
            Konfigurasi Supabase diperlukan
          </h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            Hubungkan proyek Supabase untuk mulai mencatat transaksi
          </p>
        </div>

        <ol className="space-y-3 text-sm text-[var(--color-text-secondary)]">
          <li className="tactile-nested flex gap-3 p-4">
            <Database
              className="mt-0.5 h-4 w-4 shrink-0 text-[#3B82F6]"
              strokeWidth={1.6}
            />
            <div>
              <p className="font-medium text-[var(--color-text-primary)]">
                1. Jalankan skema SQL di Supabase
              </p>
              <p className="mt-1">
                Buka Supabase Dashboard, SQL Editor, lalu jalankan isi file{" "}
                <code className="rounded bg-[var(--color-card-top)] px-1.5 py-0.5 font-mono text-xs text-[var(--color-text-primary)]">
                  supabase/schema.sql
                </code>
              </p>
            </div>
          </li>

          <li className="tactile-nested flex gap-3 p-4">
            <KeyRound
              className="mt-0.5 h-4 w-4 shrink-0 text-[#3B82F6]"
              strokeWidth={1.6}
            />
            <div>
              <p className="font-medium text-[var(--color-text-primary)]">
                2. Isi environment variables
              </p>
              <p className="mt-1">
                Salin{" "}
                <code className="rounded bg-[var(--color-card-top)] px-1.5 py-0.5 font-mono text-xs text-[var(--color-text-primary)]">
                  .env.local.example
                </code>{" "}
                menjadi{" "}
                <code className="rounded bg-[var(--color-card-top)] px-1.5 py-0.5 font-mono text-xs text-[var(--color-text-primary)]">
                  .env.local
                </code>{" "}
                lalu isi{" "}
                <code className="rounded bg-[var(--color-card-top)] px-1.5 py-0.5 font-mono text-xs text-[var(--color-text-primary)]">
                  NEXT_PUBLIC_SUPABASE_URL
                </code>{" "}
                dan{" "}
                <code className="rounded bg-[var(--color-card-top)] px-1.5 py-0.5 font-mono text-xs text-[var(--color-text-primary)]">
                  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
                </code>
              </p>
            </div>
          </li>

          <li className="tactile-nested flex gap-3 p-4">
            <Terminal
              className="mt-0.5 h-4 w-4 shrink-0 text-[#3B82F6]"
              strokeWidth={1.6}
            />
            <div>
              <p className="font-medium text-[var(--color-text-primary)]">
                3. Restart server Next.js
              </p>
              <p className="mt-1">
                Jalankan ulang{" "}
                <code className="rounded bg-[var(--color-card-top)] px-1.5 py-0.5 font-mono text-xs text-[var(--color-text-primary)]">
                  npm run dev
                </code>{" "}
                lalu muat ulang halaman ini
              </p>
            </div>
          </li>
        </ol>
      </div>
    </div>
  );
}
