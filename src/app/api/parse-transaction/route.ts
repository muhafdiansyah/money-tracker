import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

interface AccountOption {
  id: string;
  name: string;
  type: string;
}

interface CategoryOption {
  id: string;
  name: string;
  type: "INCOME" | "EXPENSE";
}

interface ParseRequestBody {
  text?: string;
  today?: string;
  accounts?: AccountOption[];
  categories?: CategoryOption[];
}

export interface ParsedTransactionDraft {
  type: "INCOME" | "EXPENSE" | "TRANSFER";
  amount: number;
  note: string;
  date: string; // YYYY-MM-DD
  category_id: string | null;
  account_id: string | null;
  to_account_id: string | null;
  admin_fee: number;
  is_incidental: boolean;
}

const GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.5-flash",
  "gemini-flash-latest",
];

export async function GET() {
  const configured = Boolean(process.env.GEMINI_API_KEY?.trim());
  return NextResponse.json({ configured });
}

export async function POST(request: Request) {
  try {
    // 1. Pastikan pengguna terautentikasi
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Sesi Anda berakhir. Silakan masuk kembali." },
        { status: 401 }
      );
    }

    // 2. Pastikan GEMINI_API_KEY tersedia
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "Fitur AI belum aktif karena GEMINI_API_KEY belum diatur di environment server. Anda tetap dapat mengisi transaksi secara manual.",
        },
        { status: 503 }
      );
    }

    // 3. Validasi payload (mendukung teks panjang / bulk hingga 4000 karakter)
    const body = (await request.json()) as ParseRequestBody;
    const text = (body.text ?? "").trim();
    if (!text) {
      return NextResponse.json(
        { error: "Masukkan catatan transaksi terlebih dahulu." },
        { status: 400 }
      );
    }
    if (text.length > 4000) {
      return NextResponse.json(
        { error: "Teks terlalu panjang (maksimal 4.000 karakter per proses)." },
        { status: 400 }
      );
    }

    const today =
      body.today && /^\d{4}-\d{2}-\d{2}$/.test(body.today)
        ? body.today
        : new Date().toISOString().slice(0, 10);

    const accounts = Array.isArray(body.accounts) ? body.accounts : [];
    const categories = Array.isArray(body.categories) ? body.categories : [];

    const systemPrompt = `Anda adalah asisten parser transaksi keuangan pribadi Indonesia (Rupiah / IDR) untuk aplikasi Sakuin.
Tugas Anda: ubah catatan bahasa natural pengguna (baik 1 transaksi maupun banyak transaksi / bulk sekaligus) menjadi array JSON terstruktur.

Tanggal hari ini: ${today} (format YYYY-MM-DD). Jika pengguna menulis tanggal tanpa tahun (misal "26 Des"), gunakan tahun dari tanggal hari ini (${today.slice(0, 4)}).

Daftar Sumber Dana pengguna (gunakan "id" yang cocok persis, atau null jika tidak disebutkan):
${JSON.stringify(accounts)}

Daftar Kategori pengguna (gunakan "id" yang cocok persis sesuai tipe INCOME/EXPENSE, atau null untuk TRANSFER):
${JSON.stringify(categories)}

Aturan parsing (termasuk format bulk/multi-baris):
1. Jika pengguna menulis header kelompok seperti:
   "26 Des - BNI
   Kopi 25rb
   Jajan 10rb"
   maka SEMUA baris transaksi di bawah header tersebut mewarisi tanggal ("26 Des") dan sumber dana ("BNI") dari header di atasnya sampai ada header baru.
2. "type": "EXPENSE" (default untuk pembelian/bayar/pengeluaran), "INCOME" (gaji/bonus/terima/pemasukan/freelance/dividen), atau "TRANSFER" (transfer/pindah/top up antar sumber dana).
3. "amount": bilangan bulat positif dalam Rupiah (contoh: "25rb" -> 25000, "1.5jt" -> 1500000, "50k" -> 50000, "5000000" -> 5000000).
4. "note": keterangan singkat dan rapi (contoh: "Kopi", "Jajan", "Gaji", "Baju").
5. "date": format YYYY-MM-DD. Hitung relatif terhadap ${today} (misal "kemarin" = ${today} minus 1 hari, jika tidak disebut gunakan ${today}).
6. "account_id": cocokkan nama bank/ewallet/tunai yang disebut dengan daftar Sumber Dana pengguna. Untuk TRANSFER, ini adalah akun asal.
7. "to_account_id": HANYA diisi untuk TRANSFER (akun tujuan), selain TRANSFER wajib null.
8. "category_id": pilih kategori yang paling relevan dari daftar Kategori pengguna dengan tipe yang sesuai. Untuk TRANSFER wajib null.
9. "admin_fee": biaya admin/transfer dalam Rupiah (bilangan bulat >= 0), 0 jika tidak disebut.
10. "is_incidental": true jika pengeluaran bersifat khusus/tidak rutin (operasi, rumah sakit, konser, menikah, renovasi rumah), selain itu false.

Kembalikan HANYA objek JSON valid dengan format:
{
  "items": [
    {
      "type": "EXPENSE" | "INCOME" | "TRANSFER",
      "amount": number,
      "note": string,
      "date": "YYYY-MM-DD",
      "category_id": string | null,
      "account_id": string | null,
      "to_account_id": string | null,
      "admin_fee": number,
      "is_incidental": boolean
    }
  ]
}`;

    let lastStatus = 500;
    let lastErrorDetail = "";
    let rawText: string | null = null;

    const requestBody = JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `${systemPrompt}\n\nCatatan pengguna:\n"""\n${text}\n"""`,
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
      },
    });

    // Coba endpoint Google AI Studio dulu (mendukung AIza... maupun AQ. terbaru),
    // lalu fallback ke Vertex AI Express Mode jika ditolak 401/403.
    const endpointsToTry = [
      (model: string) =>
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      ...(apiKey.startsWith("AQ.")
        ? [
            (model: string) =>
              `https://aiplatform.googleapis.com/v1/publishers/google/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          ]
        : []),
    ];

    outer: for (const buildEndpoint of endpointsToTry) {
      let shouldTryNextEndpoint = false;

      for (const model of GEMINI_MODELS) {
        const endpoint = buildEndpoint(model);
        const isAiStudio = endpoint.includes("generativelanguage.googleapis.com");
        const res = await fetch(endpoint, {
          method: "POST",
          headers: isAiStudio
            ? {
                "Content-Type": "application/json",
                "x-goog-api-key": apiKey,
              }
            : {
                "Content-Type": "application/json",
              },
          body: requestBody,
        });

        lastStatus = res.status;

        if (res.ok) {
          const payload = await res.json();
          const parts = payload?.candidates?.[0]?.content?.parts;
          const candidateText = Array.isArray(parts)
            ? parts
                .filter(
                  (part: { thought?: boolean; text?: string }) =>
                    !part?.thought && typeof part?.text === "string"
                )
                .map((part: { text?: string }) => part.text ?? "")
                .join("")
                .trim()
            : "";
          if (candidateText) {
            rawText = candidateText;
            break outer;
          }
          console.error(
            `[parse-transaction] Empty candidate from ${model}:`,
            JSON.stringify(payload)
          );
          continue;
        }

        const errorText = await res.text().catch(() => "");
        lastErrorDetail = errorText;
        console.error(
          `[parse-transaction] Gemini ${model} error ${res.status}:`,
          errorText
        );

        if (res.status === 429) {
          return NextResponse.json(
            {
              error:
                "Kuota gratis Gemini API sedang mencapai batas sementara. Coba lagi beberapa saat atau isi form secara manual.",
            },
            { status: 429 }
          );
        }

        // Jika 401/403, coba endpoint alternatif (Vertex AI Express Mode) jika tersedia
        if (res.status === 401 || res.status === 403) {
          shouldTryNextEndpoint = true;
          break;
        }

        if (res.status !== 404 && res.status !== 400 && res.status < 500) {
          break outer;
        }
      }

      if (!shouldTryNextEndpoint) {
        break;
      }
    }

    if (!rawText && (lastStatus === 401 || lastStatus === 403)) {
      let googleMsg = "";
      try {
        const parsedErr = JSON.parse(lastErrorDetail) as {
          error?: { message?: string };
        };
        googleMsg = parsedErr?.error?.message ?? "";
      } catch {
        googleMsg = lastErrorDetail.slice(0, 200);
      }
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY tidak valid atau tidak memiliki izin akses. Silakan periksa konfigurasi API key Anda.",
          detail: googleMsg || undefined,
        },
        { status: 403 }
      );
    }

    if (!rawText) {
      let friendlyError =
        "AI tidak dapat memahami teks tersebut. Coba tulis lebih jelas atau isi form secara manual.";

      if (lastStatus >= 500) {
        friendlyError =
          "Layanan Gemini AI sedang mengalami gangguan sementara. Silakan isi form secara manual.";
      } else if (lastStatus === 400 && /api[_ ]?key/i.test(lastErrorDetail)) {
        friendlyError =
          "Format GEMINI_API_KEY tidak valid. Pastikan menggunakan API key dari Google AI Studio (umumnya diawali 'AIza...').";
      } else if (lastStatus === 404) {
        friendlyError =
          "Model Gemini AI tidak ditemukan atau tidak tersedia untuk API key ini.";
      }

      return NextResponse.json(
        {
          error: friendlyError,
          detail: lastErrorDetail ? lastErrorDetail.slice(0, 300) : undefined,
        },
        { status: 502 }
      );
    }

    const cleaned = rawText
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    const parsedJson = JSON.parse(cleaned) as
      | { items?: Partial<ParsedTransactionDraft>[] }
      | Partial<ParsedTransactionDraft>[]
      | Partial<ParsedTransactionDraft>;

    const rawItems: Partial<ParsedTransactionDraft>[] = Array.isArray(parsedJson)
      ? parsedJson
      : "items" in parsedJson && Array.isArray(parsedJson.items)
        ? parsedJson.items
        : [parsedJson as Partial<ParsedTransactionDraft>];

    const validAccountIds = new Set(accounts.map((a) => a.id));
    const validCategoryIds = new Set(categories.map((c) => c.id));

    const items: ParsedTransactionDraft[] = rawItems
      .map((parsed) => {
        const type: ParsedTransactionDraft["type"] =
          parsed.type === "INCOME" ||
          parsed.type === "EXPENSE" ||
          parsed.type === "TRANSFER"
            ? parsed.type
            : "EXPENSE";

        const amount =
          typeof parsed.amount === "number" && Number.isFinite(parsed.amount)
            ? Math.max(0, Math.round(parsed.amount))
            : 0;

        const admin_fee =
          type !== "INCOME" &&
          typeof parsed.admin_fee === "number" &&
          Number.isFinite(parsed.admin_fee)
            ? Math.max(0, Math.round(parsed.admin_fee))
            : 0;

        const date =
          typeof parsed.date === "string" &&
          /^\d{4}-\d{2}-\d{2}$/.test(parsed.date)
            ? parsed.date
            : today;

        const account_id =
          typeof parsed.account_id === "string" &&
          validAccountIds.has(parsed.account_id)
            ? parsed.account_id
            : null;

        const to_account_id =
          type === "TRANSFER" &&
          typeof parsed.to_account_id === "string" &&
          validAccountIds.has(parsed.to_account_id) &&
          parsed.to_account_id !== account_id
            ? parsed.to_account_id
            : null;

        const category_id =
          type !== "TRANSFER" &&
          typeof parsed.category_id === "string" &&
          validCategoryIds.has(parsed.category_id)
            ? parsed.category_id
            : null;

        return {
          type,
          amount,
          note: typeof parsed.note === "string" ? parsed.note.trim() : "",
          date,
          category_id,
          account_id,
          to_account_id,
          admin_fee,
          is_incidental:
            type === "EXPENSE" ? Boolean(parsed.is_incidental) : false,
        };
      })
      .filter((item) => item.amount > 0 || item.note.length > 0);

    if (items.length === 0) {
      return NextResponse.json(
        {
          error:
            "Tidak ada transaksi yang berhasil dikenali dari teks tersebut. Pastikan nominal dan keterangan tertulis jelas.",
        },
        { status: 422 }
      );
    }

    return NextResponse.json({ items });
  } catch {
    return NextResponse.json(
      {
        error:
          "Terjadi kesalahan saat memproses teks dengan AI. Anda tetap dapat mengisi transaksi secara manual.",
      },
      { status: 500 }
    );
  }
}
