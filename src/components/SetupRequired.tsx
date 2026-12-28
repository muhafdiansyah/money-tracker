import { Database, KeyRound, Terminal } from "lucide-react";

export function SetupRequired() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#fafafa] px-4 py-10">
      <div className="w-full max-w-xl rounded-xl border border-black/[0.08] bg-white p-6">
        <div className="mb-6">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#047857]" />
            <span className="text-sm font-semibold text-[#171717]">
              DompetKu
            </span>
          </div>
          <h1 className="mt-4 text-xl font-medium text-[#171717]">
            Konfigurasi Supabase diperlukan
          </h1>
          <p className="mt-1 text-sm text-[#525252]">
            Hubungkan proyek Supabase untuk mulai mencatat transaksi
          </p>
        </div>

        <ol className="space-y-3 text-sm text-[#525252]">
          <li className="flex gap-3 rounded-lg border border-black/[0.06] bg-[#fafafa] p-4">
            <Database
              className="mt-0.5 h-4 w-4 shrink-0 text-[#737373]"
              strokeWidth={1.5}
            />
            <div>
              <p className="font-medium text-[#171717]">
                1. Jalankan skema SQL di Supabase
              </p>
              <p className="mt-1">
                Buka Supabase Dashboard, SQL Editor, lalu jalankan isi file{" "}
                <code className="rounded bg-[#f4f4f5] px-1.5 py-0.5 font-mono text-xs text-[#171717]">
                  supabase/schema.sql
                </code>
              </p>
            </div>
          </li>

          <li className="flex gap-3 rounded-lg border border-black/[0.06] bg-[#fafafa] p-4">
            <KeyRound
              className="mt-0.5 h-4 w-4 shrink-0 text-[#737373]"
              strokeWidth={1.5}
            />
            <div>
              <p className="font-medium text-[#171717]">
                2. Isi environment variables
              </p>
              <p className="mt-1">
                Salin{" "}
                <code className="rounded bg-[#f4f4f5] px-1.5 py-0.5 font-mono text-xs text-[#171717]">
                  .env.local.example
                </code>{" "}
                menjadi{" "}
                <code className="rounded bg-[#f4f4f5] px-1.5 py-0.5 font-mono text-xs text-[#171717]">
                  .env.local
                </code>{" "}
                lalu isi{" "}
                <code className="rounded bg-[#f4f4f5] px-1.5 py-0.5 font-mono text-xs text-[#171717]">
                  NEXT_PUBLIC_SUPABASE_URL
                </code>{" "}
                dan{" "}
                <code className="rounded bg-[#f4f4f5] px-1.5 py-0.5 font-mono text-xs text-[#171717]">
                  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
                </code>
              </p>
            </div>
          </li>

          <li className="flex gap-3 rounded-lg border border-black/[0.06] bg-[#fafafa] p-4">
            <Terminal
              className="mt-0.5 h-4 w-4 shrink-0 text-[#737373]"
              strokeWidth={1.5}
            />
            <div>
              <p className="font-medium text-[#171717]">
                3. Restart server Next.js
              </p>
              <p className="mt-1">
                Jalankan ulang{" "}
                <code className="rounded bg-[#f4f4f5] px-1.5 py-0.5 font-mono text-xs text-[#171717]">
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
