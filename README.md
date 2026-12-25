# DompetKu — Tracker Keuangan (Next.js + Tailwind + Supabase)

Aplikasi web responsif (*mobile-first* & PWA-ready) untuk mencatat transaksi harian, mengelola kategori pemasukan & pengeluaran, memantau saldo sumber dana (Bank, E-Wallet, Investasi, Tunai), serta menganalisis arus kas melalui dashboard interaktif.

## Fitur Utama

1. **Autentikasi Supabase** — Login, Daftar akun baru, proteksi route otomatis via middleware, dan *Row Level Security (RLS)* per pengguna.
2. **Transaksi** — Input cepat (*Quick-Add modal* dari tombol `+` di desktop maupun bottom-bar mobile), tombol nominal cepat (`+10rb`, `+25rb`, dll.), pilihan kategori 1-tap, dukungan **Pengeluaran**, **Pemasukan**, dan **Transfer antar Sumber Dana**, serta filter **Bulan**, **Kategori**, **Tipe**, dan pencarian catatan.
3. **Kategori Pemasukan & Pengeluaran** — CRUD lengkap dengan kustomisasi ikon & warna.
4. **Sumber Dana** — CRUD Bank, E-Wallet, Investasi, Tunai, dll., dengan perhitungan saldo berjalan otomatis serta fitur arsip aman untuk akun yang sudah bertransaksi.
5. **Dashboard Keuangan** — Filter **Bulan** dan **Kategori**, kartu KPI (Total Saldo, Pemasukan, Pengeluaran, Arus Kas Bersih & Rasio Tabungan), grafik Tren Arus Kas, grafik komposisi per Kategori, ringkasan Sumber Dana, dan daftar transaksi terbaru.

## Cara Setup

### 1. Siapkan Proyek Supabase
1. Buat proyek baru di [supabase.com](https://supabase.com).
2. Buka **SQL Editor → New Query**.
3. Salin seluruh isi file `supabase/schema.sql`, lalu klik **Run**.
   - Script ini akan membuat tabel `accounts`, `categories`, `transactions`, mengaktifkan RLS, dan memasang trigger agar pengguna baru otomatis mendapat kategori & sumber dana awal.
4. *(Opsional untuk development cepat)*: Di **Authentication → Providers → Email**, Anda dapat mematikan **Confirm email** jika ingin langsung masuk setelah daftar tanpa verifikasi email.

### 2. Konfigurasi Environment Variables
Salin `.env.local.example` menjadi `.env.local`, lalu isi dari **Supabase Dashboard → Project Settings → API Keys**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

### 3. Jalankan Aplikasi
Pastikan **Node.js (v20 LTS atau terbaru)** sudah terpasang, lalu jalankan:

```bash
npm install
npm run dev
```

Buka `http://localhost:3000` di browser (atau akses lewat IP lokal / deploy ke Vercel untuk langsung dipakai & di-*install* sebagai PWA di HP).
