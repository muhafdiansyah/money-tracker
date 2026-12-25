import { Database, KeyRound, Terminal, Wallet } from "lucide-react";

export function SetupRequired() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
            <Wallet className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Konfigurasi Supabase Diperlukan
            </h1>
            <p className="text-sm text-slate-500">
              Hubungkan proyek Supabase Anda untuk mulai menggunakan DompetKu.
            </p>
          </div>
        </div>

        <ol className="space-y-4 text-sm text-slate-700">
          <li className="flex gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-4">
            <Database className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <p className="font-semibold text-slate-900">
                1. Jalankan Skema SQL di Supabase
              </p>
              <p className="mt-1 text-slate-600">
                Buka <strong>Supabase Dashboard → SQL Editor → New Query</strong>,
                salin seluruh isi file{" "}
                <code className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-xs">
                  supabase/schema.sql
                </code>
                , lalu klik <strong>Run</strong>.
              </p>
            </div>
          </li>

          <li className="flex gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-4">
            <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <p className="font-semibold text-slate-900">
                2. Isi Environment Variables
              </p>
              <p className="mt-1 text-slate-600">
                Salin{" "}
                <code className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-xs">
                  .env.local.example
                </code>{" "}
                menjadi{" "}
                <code className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-xs">
                  .env.local
                </code>{" "}
                lalu isi{" "}
                <code className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-xs">
                  NEXT_PUBLIC_SUPABASE_URL
                </code>{" "}
                dan{" "}
                <code className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-xs">
                  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
                </code>{" "}
                dari <strong>Project Settings → API Keys</strong>.
              </p>
            </div>
          </li>

          <li className="flex gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-4">
            <Terminal className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <p className="font-semibold text-slate-900">
                3. Restart Server Next.js
              </p>
              <p className="mt-1 text-slate-600">
                Jalankan ulang{" "}
                <code className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-xs">
                  npm run dev
                </code>{" "}
                lalu refresh halaman ini.
              </p>
            </div>
          </li>
        </ol>
      </div>
    </div>
  );
}
