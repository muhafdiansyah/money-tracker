# DompetKu — Tracker Keuangan Pribadi

Aplikasi web responsif (*mobile-first* & PWA-ready) untuk mencatat transaksi harian, mengelola kategori pemasukan & pengeluaran, memantau saldo seluruh sumber dana (Bank, E-Wallet, Investasi, Lainnya), menetapkan target pengeluaran rutin bulanan, serta menganalisis tren keuangan multi-periode melalui dashboard interaktif bertema *Tactile Analytics Interface* (mendukung **Light & Dark Mode**).

---

## Dokumentasi Fitur Lengkap (A–Z)

Berikut penjelasan mendetail seluruh fitur yang tersedia di **DompetKu**, mulai dari cara kerja, aturan perhitungan, hingga integrasi antar halaman.

---

### A. Autentikasi, Sesi Persisten 30 Hari & Keamanan Data
1. **Daftar Akun Baru (`/login` → Tab `DAFTAR`)**
   - Input **Nama**, **Email**, dan **Kata Sandi** (minimal 6 karakter, disertai konfirmasi kata sandi & tombol tampil/sembunyikan).
   - Nama langsung disimpan ke `auth.users.raw_user_meta_data.full_name`.
   - Saat akun baru berhasil dibuat, **trigger database `on_auth_user_created`** otomatis membuatkan:
     - **4 sumber dana awal:** `Dompet Tunai`, `Rekening Bank`, `E-Wallet`, `Portofolio Investasi`
     - **5 kategori pemasukan:** `Gaji`, `Freelance`, `Bonus & THR`, `Hasil Investasi`, `Pemasukan Lainnya`
     - **8 kategori pengeluaran:** `Makan & Minum`, `Transportasi`, `Belanja Harian`, `Tagihan & Utilitas`, `Kesehatan`, `Hiburan`, `Pendidikan`, `Pengeluaran Lainnya`
2. **Masuk (`/login` → Tab `MASUK`)**
   - Validasi email & password dengan pesan error berbahasa Indonesia (misalnya kredensial salah atau email belum dikonfirmasi).
   - Menampilkan **overlay loading full-screen** (`Sedang masuk...`) selama proses autentikasi hingga dashboard siap ditampilkan.
3. **Sesi Persisten 30 Hari (Tetap Login Meski Aplikasi Di-update)**
   - Browser client, server client, dan middleware Supabase menggunakan konfigurasi cookie persisten (`Max-Age=2592000` detik / **30 hari**, `SameSite=Lax`, `Path=/`).
   - Dilengkapi mekanisme *session keepalive* di `AppShell.tsx` yang menyegarkan sesi otomatis saat tab kembali aktif (`visibilitychange`), perangkat kembali online (`online`), maupun secara berkala tiap 6 jam.
   - Karena refresh token disimpan di cookie & dikelola terpisah dari deployment web, pengguna pada perangkat yang sama tidak akan ter-logout saat aplikasi di-deploy ulang.
   - Saat pengguna menekan **Keluar**, cookie dihapus (`maxAge: 0`) dan ditampilkan overlay loading (`Keluar dari akun...`) sebelum dialihkan ke `/login`.
4. **Proteksi Route & Row Level Security (RLS)**
   - `src/middleware.ts` melindungi seluruh halaman aplikasi dan mengarahkan pengguna tanpa sesi ke `/login?next=<path>`.
   - Seluruh tabel (`accounts`, `categories`, `transactions`) menerapkan kebijakan RLS `auth.uid() = user_id` sehingga data setiap pengguna terisolasi total.

---

### B. Pengaturan Akun: Edit Nama, Ganti Password & Lupa Password
1. **Edit Nama Profil**
   - Tersedia lewat tombol ikon **Pensil (`Pencil`)** di bagian bawah sidebar.
   - Untuk akun lama yang belum memiliki nama, sistem otomatis menampilkan default **`"User"`**.
   - Perubahan nama disimpan via `supabase.auth.updateUser({ data: { full_name } })` dan langsung diperbarui di sidebar disertai toast notifikasi.
2. **Ganti Kata Sandi (Saat Sudah Login)**
   - Tersedia lewat tombol ikon **Kunci (`KeyRound`)** di samping tombol edit nama (atau tab **Kata Sandi** di modal **Pengaturan Akun**).
   - Meminta **Kata Sandi Baru** (min. 6 karakter) dan **Konfirmasi Kata Sandi**, dengan tombol tampil/sembunyikan.
   - Menyediakan opsi pintas **"Atau kirim link reset ke email"** langsung dari modal yang sama.
3. **Lupa Kata Sandi (Saat Belum Login)**
   - Klik **Lupa sandi?** pada halaman `/login`, masukkan email akun, lalu Supabase akan mengirimkan link pemulihan ke kotak masuk email.
   - Link tersebut mengarah ke `/auth/callback?next=/auth/reset-password`, di mana pengguna dapat mengatur kata sandi baru secara aman (dengan dukungan tema light/dark dan tombol tampil/sembunyikan kata sandi).

---

### C. Pengaturan Limit / Target Pengeluaran Bulanan & Alert Otomatis
Fitur ini membantu menjaga disiplin pengeluaran **rutin** setiap bulan tanpa terdistorsi oleh biaya darurat/insidental.

- **Lokasi Pengaturan:** Widget **Target Pengeluaran Rutin Bulanan** pada halaman **Dashboard (`/`)** (tampil saat mode filter **Bulan** aktif dan bukan `Semua`).
- **Cara Kerja Penyimpanan:** Disimpan pada metadata akun (`user_metadata.monthly_budget`) menggunakan Supabase Auth sehingga **otomatis tersinkron lintas perangkat** (web & mobile) tanpa perlu membuat tabel tambahan.
- **Aturan Perhitungan:**
  - **Hanya menghitung pengeluaran rutin** (`type = 'EXPENSE'` dan `is_incidental = false`).
  - Pengeluaran khusus/insidental **dikecualikan** dari perhitungan limit agar evaluasi anggaran bulanan tetap mencerminkan biaya hidup sesungguhnya.
  - Isi nilai **`0`** untuk menonaktifkan peringatan target.
- **Progress Bar & Tingkat Alert:**
  - **Aman (`< 80%`):** Progress bar **hijau**, menampilkan persentase terpakai & sisa anggaran.
  - **Peringatan Mendekati Batas (`80% – 100%`):** Muncul **banner kuning** (`Pengeluaran rutin mendekati target`) lengkap dengan sisa anggaran & tombol cepat **Ubah Target**.
  - **Melebihi Limit (`> 100%`):** Muncul **banner alert merah** (`Pengeluaran rutin melebihi target bulanan`) lengkap dengan total terpakai, nominal kelebihan, persentase pemakaian, & tombol **Ubah Target**.

---

### D. Pengeluaran Khusus (Insidental)
Dirancang untuk memisahkan biaya tidak rutin / sekali waktu agar analisis biaya hidup bulanan tetap akurat.

- **Contoh Penggunaan:** biaya rumah sakit, operasi, menikah, membangun/renovasi rumah, beli kendaraan, liburan besar, nonton konser, dsb.
- **Cara Menandai:** Pada modal **Catat / Edit Transaksi**, ketika tipe transaksi adalah **Keluar (Pengeluaran)**, centang opsi **`Pengeluaran khusus (insidental)`**.
- **Penyimpanan Database:** Disimpan pada kolom `is_incidental BOOLEAN NOT NULL DEFAULT false` di tabel `public.transactions`.
- **Dampak Otomatis di Seluruh Aplikasi:**
  1. **Dashboard (`/`)**:
     - Kartu KPI **Pengeluaran** menampilkan **Pengeluaran Rutin** sebagai angka utama.
     - Jika terdapat transaksi insidental di periode tersebut, di bawah angka utama otomatis muncul rincian **`Rutin · +Insidental Rp ...`**.
     - Perhitungan **Target Pengeluaran Bulanan** tidak ikut membengkak akibat biaya insidental.
  2. **Transaksi (`/transactions`)**:
     - Setiap transaksi insidental diberi **badge amber `Insidental`** agar mudah dikenali secara visual.
     - Tersedia filter khusus sifat transaksi: **`Semua Sifat`**, **`Rutin`**, dan **`Insidental`**.
  3. **Tren (`/trends`)**:
     - Tersedia checkbox **`Sertakan pengeluaran insidental`** untuk membandingkan kurva **pengeluaran rutin murni** vs **total pengeluaran keseluruhan (rutin + insidental)**.

---

### E. Dashboard Ringkasan (`/`)
Fokus menyajikan kondisi keuangan periode aktif dengan informasi yang padat namun mudah dipindai:
- **Filter Bulan & Rentang Tanggal (`Date Range`) + Filter Kategori:** dapat beralih cepat antara mode **Bulan** (navigasi bulan sebelumnya/berikutnya, date picker bulan, atau tombol **`Semua`**) dan mode **Rentang** (input custom tanggal `Dari` s/d `Sampai`).
- **4 Kartu KPI Seragam** (dengan animasi *counting* `CountUpIDR` dan ikon kotak konsisten):
  1. **Total Saldo** (`Wallet`, biru) — total saldo seluruh akun aktif, dilengkapi tombol **show/hide saldo** (`Eye` / `EyeOff`) di dalam header card.
  2. **Pemasukan** (`TrendingUp`, hijau) — total pemasukan periode terpilih.
  3. **Pengeluaran** (`TrendingDown`, merah) — total pengeluaran rutin (plus info `+Insidental` bila ada).
  4. **Selisih** (`Activity`, netral / merah jika negatif) — arus kas bersih beserta **rasio tabungan (%)**.
- **Widget Target Pengeluaran Rutin Bulanan** (lihat poin C).
- **Grafik Arus Kas (`BarChart`)**: perbandingan pemasukan (hijau) & pengeluaran (merah) harian saat filter bulan/rentang aktif, atau bulanan saat mode `Semua`.
- **Distribusi Per Kategori**: daftar berperingkat lengkap dengan ikon kategori, persentase, nominal Rupiah, dan progress bar; memiliki switcher **Pengeluaran | Pemasukan** yang pas di dalam container.
- **Ringkasan Sumber Dana & Transaksi Terbaru**: akses cepat klik **Kelola** ke `/accounts`, **Semua** ke `/transactions`, atau klik langsung baris transaksi untuk mengedit.

---

### F. Analisis Tren Multi-Periode (`/trends`)
Halaman khusus untuk membaca pola pertumbuhan keuangan jangka menengah dan panjang:
- **Filter Rentang Waktu:** pilihan cepat **`3 Bulan`**, **`6 Bulan`**, **`1 Tahun`**, **`2 Tahun`**, **`3 Tahun`**, dan **`Semua`** (otomatis menghitung rentang dari transaksi paling awal hingga bulan berjalan).
- **Toggle Insidental:** **`Sertakan pengeluaran insidental`** untuk menganalisis tren pengeluaran rutin murni vs total keseluruhan.
- **3 Kartu Ringkasan Seragam:** **Saldo Akhir** (dilengkapi tombol show/hide saldo di dalam card), **Rata-rata Pemasukan**, dan **Rata-rata Pengeluaran** per bulan.
- **3 Grafik Area Interaktif (`AreaChart`)**:
  1. **Tren Pengeluaran** (merah)
  2. **Tren Pemasukan** (hijau)
  3. **Tren Jumlah Saldo** (biru — saldo kumulatif akhir bulan seluruh sumber dana aktif, mengikuti status show/hide saldo)

---

### G. Manajemen Transaksi (`/transactions`)
- **Input Cepat (Global Quick-Add Modal)** lewat tombol **`Catat Transaksi`** di sidebar atau tombol **`+`** tengah pada navigasi bawah mobile.
- **3 Tipe Transaksi:** **Keluar (Pengeluaran)**, **Masuk (Pemasukan)**, dan **Transfer antar Sumber Dana** (validasi otomatis agar akun asal & tujuan tidak sama).
- **Keterangan sebagai Judul Utama:** input **Keterangan** diletakkan di posisi utama di bawah nominal (wajib diisi untuk Pemasukan & Pengeluaran, opsional untuk Transfer), misalnya `Kopi susu pagi`, `Roti`, `Gaji bulanan`. Judul utama baris transaksi menampilkan keterangan tersebut, sedangkan subjudul menampilkan nama kategori & sumber dana.
- **Tombol Nominal Cepat:** `+10rb`, `+25rb`, `+50rb`, `+100rb`, `+250rb`, dan `Reset` untuk input cepat di HP.
- **Pemilihan Kategori 1-Tap** lengkap dengan ikon & warna kategori masing-masing.
- **Pintasan Tanggal:** tombol `Hari ini` dan `Kemarin`.
- **Filter Lengkap:** Mode **Bulan / Rentang Tanggal**, **Kategori**, **Tipe** (`Semua` / `Pengeluaran` / `Pemasukan` / `Transfer`), **Sifat** (`Semua Sifat` / `Rutin` / `Insidental`), dan **Pencarian** keterangan/kategori/akun.
- **Pengelompokan per Tanggal:** transaksi dikelompokkan otomatis berdasarkan hari (`Hari Ini`, `Kemarin`, tanggal) lengkap dengan selisih arus kas harian.
- **Ikon & Warna Kategori:** setiap baris transaksi menampilkan ikon & warna dari kategorinya (`ArrowLeftRight` untuk Transfer) serta badge `Insidental` dan **`+Rp ... admin`** bila berlaku.
- **Hapus Aman:** menggunakan modal konfirmasi kustom (`ConfirmModal`) sebelum menghapus secara permanen.

### G.1. Biaya Admin / Transfer (`admin_fee`)
Untuk kasus seperti transfer antar bank, top up e-wallet, atau pembayaran tagihan dengan biaya tambahan tanpa perlu *dobel input*:
- Tersedia kolom **Biaya Admin / Transfer (opsional)** pada modal transaksi untuk tipe **Keluar** dan **Transfer**, lengkap dengan tombol nominal cepat (**`Rp 1.000`**, **`Rp 2.500`**, **`Rp 6.500`**) dan pratinjau **`Total keluar`**.
- **Perhitungan Otomatis:**
  - Saldo **akun asal** otomatis terpotong `nominal + biaya admin` (saldo akun tujuan transfer tetap menerima `nominal` utuh).
  - Biaya admin otomatis dihitung ke total pengeluaran, selisih/arus kas, target anggaran rutin, dan grafik tren.
  - Disimpan di kolom `admin_fee BIGINT NOT NULL DEFAULT 0 CHECK (admin_fee >= 0)` pada tabel `public.transactions`.

### G.2. Export Riwayat Transaksi (Excel `.xlsx` & PDF)
Pada header halaman **Transaksi (`/transactions`)**, tersedia tombol **Excel** dan **PDF** yang mengekspor data persis sesuai **filter aktif** (bulan / rentang tanggal, kategori, tipe, sifat rutin/insidental, dan pencarian):
- **Excel (`.xlsx`)**: terdiri dari 2 sheet — **`Ringkasan`** (periode, akun, filter, total pemasukan, pengeluaran, biaya admin, selisih) dan **`Transaksi`** (tabel detail termasuk kolom `Biaya Admin` dan `Total Dampak`).
- **PDF**: laporan *landscape* A4 siap cetak lengkap dengan header, ringkasan KPI, dan tabel terformat (`jspdf-autotable`).

### G.3. Quick-Add AI Bahasa Natural & Bulk Input (Gemini API Free Tier)
Di bagian atas modal **Catat Transaksi**, tersedia panel **Quick-Add AI (Teks / Bulk)** yang dapat di-*expand* menjadi `textarea` multi-baris (hingga **4.000 karakter**):
- **Indikator Status Koneksi:** otomatis mengecek kesiapan API key via `GET /api/parse-transaction` dan menampilkan badge **`● AI Siap`** (hijau) atau **`● API Key Belum Diatur`** (amber).
- **Mendukung Single & Bulk Input:**
  - *Single:* `"kopi susu 25rb pakai BCA kemarin"`
  - *Bulk multi-baris:* mewarisi tanggal & sumber dana dari baris header kelompok, misalnya:
    ```text
    26 Des - BNI
    Kopi 25rb
    Jajan 10rb

    27 Des - GoPay
    Baju - 50000
    ```
- **Verifikasi 2 Langkah (Aman dari Salah Input):** AI tidak langsung menyimpan ke database. Hasil parsing ditampilkan di kartu **Preview Hasil AI** (tipe, keterangan, nominal, tanggal, kategori/tujuan, biaya admin, insidental):
  - **1 transaksi:** klik **`Terapkan ke Form`** untuk mengisi otomatis form, lalu periksa & klik **`Simpan Transaksi`**.
  - **Banyak transaksi (bulk):** pengguna dapat menghapus item yang tidak diinginkan lalu klik **`Verifikasi & Simpan N Transaksi`**.
- **Error Handling Ramah Pengguna:** menampilkan pesan error berbahasa Indonesia yang jelas jika API key belum diatur, kuota *free tier* tercapai (`429`), atau koneksi gagal — tanpa mengganggu input manual.
- **Header & Footer Tetap pada Modal:** judul **Catat Transaksi** di atas dan tombol **Simpan Transaksi / Hapus** di bawah tetap menempel (*fixed*) dan tidak ikut ter-scroll saat isi form panjang.

---

### H. Sumber Dana Terkelompok (`/accounts`)
- **Kartu Total Saldo Aktif** dengan tombol **show/hide saldo** (`Eye` / `EyeOff`) di dalam header card. Default tampilan saldo di seluruh aplikasi adalah **tersembunyi (`Rp ••••••`)**.
- **4 Card Pengelompokan Padat** (grid 2×2 desktop, 1 kolom mobile):
  1. **Bank (`BNK`)**
  2. **E-Wallet (`EWL`)**
  3. **Investasi (`INV`)**
  4. **Lainnya (`OTH`)** — menggabungkan akun bertipe `Tunai` dan `Lainnya` (seperti uang tunai atau piutang / uang dipinjamkan).
- Setiap card menampilkan **total saldo kelompok**, jumlah akun, daftar detail per akun (ikon, nama, jumlah transaksi `tx`, saldo per akun, tombol **Edit** & **Arsip/Hapus**), serta tombol cepat **`+ Tambah <Jenis>`** yang langsung membuka modal dengan tipe akun terpilih.
- **Arsip Aman:** jika akun sudah memiliki riwayat transaksi (`transaction_count > 0`), sistem tidak menghapusnya permanen melainkan menawarkan **Arsipkan** melalui modal konfirmasi kustom; akun terarsip dapat ditampilkan dan diaktifkan kembali kapan saja.

### H.1. Detail Mutasi per Akun (`/accounts/[id]`)
Klik salah satu baris akun pada halaman **Sumber Dana** untuk membuka halaman mutasi khusus akun tersebut:
- **Riwayat Lengkap per Akun:** menampilkan transaksi **masuk**, **keluar**, **transfer masuk**, **transfer keluar**, serta **biaya admin** yang memotong akun asal.
- **Saldo Berjalan:** setiap baris transaksi menampilkan **`Saldo: Rp ...`** tepat setelah transaksi tersebut dieksekusi (dihitung secara kronologis sejak saldo awal akun).
- **Ringkasan Periode & Filter:** 3 kartu ringkasan (**Saldo Akhir Periode** dengan tombol show/hide saldo, **Total Masuk**, **Total Keluar**) + filter **Bulan**, **Rentang Tanggal**, dan **Kategori**.
- **Aksi Langsung:** klik baris transaksi untuk membuka modal **Edit / Hapus Transaksi**; sepenuhnya mendukung tema terang/gelap dan sembunyikan saldo.

---

### I. Kategori Keuangan (`/categories`)
- Tab **Pengeluaran** dan **Pemasukan** lengkap dengan jumlah masing-masing kategori.
- CRUD penuh dengan pilihan **ikon** (`lucide-react`) dan **warna penanda** agar langsung terhubung ke grafik, transaksi, dan modal quick-add.
- **Penghapusan Aman:** menghapus kategori tidak menghapus transaksi terkait; transaksi lama otomatis diberi label `Tanpa kategori`.

---

### J. Tema, Konsistensi UI, Animasi & Responsivitas
- **Light / Dark Mode:** dapat diganti kapan saja dari sidebar, header mobile, halaman login, maupun reset password; tersimpan di `localStorage`, mengikuti preferensi sistem, dan dilengkapi script anti-flash di `<head>`. Grafik Recharts menyesuaikan warna grid, sumbu, dan tooltip secara dinamis.
- **Skema Warna Semantik Konsisten:** **Hijau** untuk Pemasukan, **Merah** untuk Pengeluaran, **Biru** (`#3B82F6`) untuk aksi utama & saldo, **Amber** untuk insidental & peringatan target.
- **Animasi & Feedback Smooth:**
  - Counting nominal Rupiah (`CountUpIDR`), card entrance stagger (`animate-card-in`), dan hover/active micro-interactions.
  - Indikator navigasi instan (spinner pada item menu aktif, top progress bar biru, transisi fade konten, dan label `Memuat <Halaman>...`) ditambah shimmer skeleton (`loading.tsx`) saat berpindah rute.
  - Overlay loading full-screen saat proses login, daftar, reset password, dan logout.
  - **Custom Modal Konfirmasi & Toast Notification** (bebas dari `window.confirm` / `window.alert`).
- **Full-Screen Overlay & Responsivitas 1920×1080:**
  - Seluruh modal & overlay dirender via **`ModalPortal` (`createPortal` ke `document.body`)** sehingga backdrop gelap dan blur selalu menutupi 100% layar penuh termasuk sidebar pada monitor lebar (`1920×1080`).
  - Konten utama menggunakan lebar fluid (`w-full max-w-[1920px]`) dan seluruh kartu menggunakan `overflow: hidden` + `min-w-0` + tipografi responsif sehingga angka miliaran maupun pill switcher tidak pernah keluar dari batas card.
- **Scrollbar Minimalis & Kursor Pointer:**
  - Scrollbar pada modal, preview AI, dan daftar panjang bergaya tipis (`6px`) transparan yang otomatis mengikuti warna tema light/dark.
  - Seluruh elemen interaktif (`button`, `a[href]`, `select`, `checkbox`, `input[type="date"]`, dll.) menggunakan `cursor: pointer` secara konsisten (dan `cursor: not-allowed` saat `disabled`).

---

## Flowchart Fitur & Alur Sistem

```mermaid
flowchart TD
    A["Pengguna membuka DompetKu"] --> B{"Sesi Supabase aktif?<br/>(Cookie persisten 30 hari)"}
    B -- "Tidak" --> C["Halaman Login (/login)"]
    C --> C1["Masuk (Email & Password)"]
    C --> C2["Daftar Baru (Nama, Email, Password)"]
    C --> C3["Lupa Sandi -> Email Reset -> /auth/reset-password"]
    C2 --> D["Trigger DB: on_auth_user_created<br/>(Seed akun & kategori default)"]
    C1 --> E["Overlay Loading -> Dashboard (/)"]
    D --> E
    C3 --> C

    B -- "Ya" --> E
    E --> F["Sidebar & Navigasi Mobile<br/>(AppShell + Prefetch + Loading Bar)"]

    F --> G["Dashboard (/)"]
    G --> G1["Filter Bulan / Rentang Tanggal / Kategori"]
    G --> G2["KPI Cards (Saldo, Pemasukan, Pengeluaran Rutin, Selisih)"]
    G --> G3["Target Pengeluaran Bulanan & Alert (>=80% / >100%)"]
    G --> G4["Grafik Arus Kas & Distribusi Kategori"]

    F --> H["Tren (/trends)"]
    H --> H1["Filter 3B / 6B / 1T / 2T / 3T / Semua"]
    H --> H2["Toggle Sertakan Pengeluaran Insidental"]
    H --> H3["Grafik Tren Pengeluaran, Pemasukan & Saldo"]

    F --> I["Transaksi (/transactions)"]
    I --> I1["Filter Bulan/Rentang, Tipe, Sifat (Rutin/Insidental) & Cari"]
    I --> I2["Daftar dikelompokkan per tanggal + Ikon Kategori"]

    F --> J["Sumber Dana (/accounts)"]
    J --> J1["4 Card Grup: Bank, E-Wallet, Investasi, Lainnya"]
    J --> J2["CRUD & Arsip Akun"]

    F --> K["Kategori (/categories)"]
    K --> K1["CRUD Kategori Pemasukan & Pengeluaran"]

    F --> L["Tombol + Catat Transaksi (Modal Global)"]
    L --> L1["Pilih Tipe: Keluar / Masuk / Transfer"]
    L1 --> L2["Input Nominal, Keterangan, Kategori, Akun, Tanggal"]
    L2 --> L3{"Tipe = Pengeluaran?"}
    L3 -- "Ya" --> L4["Opsi Centang: Pengeluaran Khusus (Insidental)"]
    L3 -- "Tidak" --> L5["Simpan ke Supabase (RLS)"]
    L4 --> L5
    L5 --> M["Refresh Saldo & Grafik Otomatis + Toast Notifikasi"]

    F --> N["Pengaturan Akun & Tema"]
    N --> N1["Edit Nama Profil / Ganti Password / Reset via Email"]
    N --> N2["Toggle Light / Dark Mode"]
    N --> N3["Logout (Overlay Loading -> /login)"]
```

---

## Tech Stack

| Kategori | Teknologi | Peran |
| :--- | :--- | :--- |
| **Framework** | [Next.js 15](https://nextjs.org/) (App Router) | Routing, SSR, middleware proteksi sesi, dan optimasi bundle |
| **UI Library** | [React 19](https://react.dev/) | Komponen antarmuka, Context API, React Portals |
| **Bahasa** | [TypeScript 5](https://www.typescriptlang.org/) | *Type safety* menyeluruh untuk data & komponen |
| **Styling** | [Tailwind CSS v4](https://tailwindcss.com/) | Utilitas styling responsif & tema dinamis CSS variables |
| **Tipografi** | `Inter` & `JetBrains Mono` (`next/font/google`) | Hierarki teks utama dan angka tabular / label metadata |
| **Visualisasi Data** | [Recharts](https://recharts.org/) | Grafik `BarChart` arus kas & `AreaChart` tren bulanan |
| **Ikon** | [Lucide React](https://lucide.dev/) | Ikon garis konsisten untuk navigasi, kategori, & aksi |
| **AI Parsing** | [Google Gemini API](https://aistudio.google.com/apikey) (`gemini-2.5-flash` / `gemini-2.0-flash`) | Quick-Add bahasa natural & *bulk input* transaksi via `/api/parse-transaction` |
| **Export Data** | [SheetJS (`xlsx`)](https://sheetjs.com/), [jsPDF](https://github.com/parallax/jsPDF), `jspdf-autotable` | Export riwayat transaksi ke Excel (`.xlsx`) & PDF sesuai filter aktif |
| **Backend & Auth** | [Supabase](https://supabase.com/) (`@supabase/supabase-js`, `@supabase/ssr`) | Autentikasi email/password, PostgreSQL, trigger otomatis, & RLS |
| **Hosting & CI/CD** | [Vercel](https://vercel.com/) | Deployment production & preview otomatis |

---

## Struktur Proyek

```text
money-tracker/
├── supabase/
│   └── schema.sql                 # Skema tabel, index, RLS, & trigger user baru
├── src/
│   ├── middleware.ts              # Entry point proteksi route & refresh sesi
│   ├── app/
│   │   ├── globals.css            # Token warna light/dark & animasi keyframes
│   │   ├── layout.tsx             # Root layout, font, & script anti-flash tema
│   │   ├── login/page.tsx         # Halaman Masuk, Daftar, & Lupa Kata Sandi
│   │   ├── api/
│   │   │   └── parse-transaction/route.ts  # Endpoint AI Quick-Add (Gemini API)
│   │   ├── auth/
│   │   │   ├── callback/route.ts
│   │   │   ├── confirm/route.ts
│   │   │   ├── reset-password/page.tsx
│   │   │   └── signout/route.ts
│   │   └── (app)/                 # Route terproteksi (dalam AppShell)
│   │       ├── layout.tsx         # Verifikasi sesi server & initial user metadata
│   │       ├── loading.tsx        # Shimmer skeleton saat transisi route
│   │       ├── page.tsx           # Dashboard Ringkasan & Target Anggaran
│   │       ├── trends/page.tsx    # Analisis Tren Multi-Periode
│   │       ├── transactions/page.tsx
│   │       ├── accounts/
│   │       │   ├── page.tsx
│   │       │   └── [id]/page.tsx  # Detail mutasi & saldo berjalan per akun
│   │       └── categories/page.tsx
│   ├── components/
│   │   ├── AppShell.tsx           # Sidebar, mobile nav, modal profil, toast & confirm
│   │   ├── MonthCategoryFilter.tsx# Filter Bulan / Rentang Tanggal / Kategori
│   │   ├── ThemeProvider.tsx      # State & toggle Light / Dark Mode
│   │   ├── TransactionModal.tsx   # Modal tambah/edit transaksi & insidental
│   │   ├── SetupRequired.tsx      # Panduan jika env Supabase belum diisi
│   │   └── ui/
│   │       ├── BalanceToggle.tsx  # Tombol show/hide saldo seragam
│   │       ├── ConfirmModal.tsx   # Modal konfirmasi kustom
│   │       ├── CountUpIDR.tsx     # Animasi counting nominal Rupiah
│   │       └── ModalPortal.tsx    # Portal overlay full-screen
│   ├── lib/
│   │   ├── export.ts              # Helper export riwayat transaksi (XLSX & PDF)
│   │   ├── finance.ts             # Perhitungan saldo berjalan & tren bulanan
│   │   ├── format.ts              # Formatter Rupiah, tanggal, & rentang
│   │   ├── icons.tsx              # Daftar ikon & warna dinamis
│   │   └── supabase/
│   │       ├── client.ts          # Browser client (cookie persisten 30 hari)
│   │       ├── server.ts          # Server client (cookie persisten 30 hari)
│   │       ├── middleware.ts      # Session refresh & proteksi akses
│   │       ├── cookies.ts         # Konfigurasi persistensi cookie 30 hari
│   │       └── env.ts             # Helper validasi environment variables
│   └── types/
│       └── database.ts            # Definisi tipe TypeScript database
└── DESIGN.md                      # Spesifikasi Tactile Analytics Interface
```

---

## Skema Database Supabase

Tabel utama berada di schema `public` dengan **Row Level Security (RLS)** aktif (`auth.uid() = user_id`):

- **`public.accounts`** — Sumber dana (`BANK`, `EWALLET`, `INVESTMENT`, `CASH`, `OTHER`), saldo awal, warna, ikon, dan status arsip.
- **`public.categories`** — Kategori (`INCOME`, `EXPENSE`), warna, dan ikon.
- **`public.transactions`** — Transaksi (`INCOME`, `EXPENSE`, `TRANSFER`), nominal (`BIGINT`), biaya admin (`admin_fee BIGINT DEFAULT 0`), tanggal (`DATE`), relasi kategori & sumber dana, keterangan (`note`), serta penanda pengeluaran khusus **`is_incidental`** (`BOOLEAN`).
- **Trigger `on_auth_user_created`** (schema `private`) — otomatis membuat 4 sumber dana awal dan 13 kategori default setiap kali pengguna baru mendaftar.
- **Metadata User (`auth.users.raw_user_meta_data`)**: menyimpan `full_name` (nama profil) dan `monthly_budget` (target pengeluaran rutin bulanan).

---

## Panduan Setup Lokal

### 1. Siapkan Proyek Supabase
1. Buat proyek baru di [supabase.com](https://supabase.com).
2. Buka **SQL Editor → New Query**.
3. Salin seluruh isi [supabase/schema.sql](supabase/schema.sql), lalu klik **Run**.

### 2. Konfigurasi Environment Variables
Salin `.env.local.example` menjadi `.env.local`, lalu isi dari **Supabase Dashboard → Project Settings → API Keys**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...

# Opsional: untuk fitur Quick-Add AI Bahasa Natural (Gemini API Free Tier)
GEMINI_API_KEY=AIzaSy...
```

### 3. Jalankan Aplikasi
Pastikan **Node.js v20+** sudah terpasang:

```bash
npm install
npm run dev
```

Buka `http://localhost:3000` di browser.

### 4. Deploy ke Vercel
Pastikan variabel `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` sudah ditambahkan pada **Project Settings → Environment Variables** di Vercel, lalu jalankan:

```bash
npx vercel --prod
```

*(Atau hubungkan repositori GitHub di Vercel Dashboard agar setiap push ke branch `main` otomatis ter-deploy.)*
