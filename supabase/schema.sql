-- =============================================================================
-- Sakuin (Money Tracker) - Skema Database Supabase (PostgreSQL)
-- =============================================================================
-- Jalankan seluruh script ini di Supabase Dashboard -> SQL Editor -> New Query
-- =============================================================================

-- 1. Tabel Sumber Dana (Bank, E-Wallet, Investasi, Tunai, Lainnya)
CREATE TABLE IF NOT EXISTS public.accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  type TEXT NOT NULL CHECK (type IN ('BANK', 'EWALLET', 'INVESTMENT', 'CASH', 'OTHER')),
  initial_balance BIGINT NOT NULL DEFAULT 0,
  color TEXT NOT NULL DEFAULT '#10b981',
  icon TEXT NOT NULL DEFAULT 'wallet',
  is_archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Tabel Kategori (Pemasukan & Pengeluaran)
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  type TEXT NOT NULL CHECK (type IN ('INCOME', 'EXPENSE')),
  color TEXT NOT NULL DEFAULT '#6366f1',
  icon TEXT NOT NULL DEFAULT 'tag',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Tabel Transaksi (Pemasukan, Pengeluaran, & Transfer antar Sumber Dana)
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('INCOME', 'EXPENSE', 'TRANSFER')),
  amount BIGINT NOT NULL CHECK (amount > 0),
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE RESTRICT,
  to_account_id UUID REFERENCES public.accounts(id) ON DELETE RESTRICT,
  note TEXT NOT NULL DEFAULT '',
  is_incidental BOOLEAN NOT NULL DEFAULT false,
  admin_fee BIGINT NOT NULL DEFAULT 0 CHECK (admin_fee >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT transfer_requires_target CHECK (
    (type = 'TRANSFER' AND to_account_id IS NOT NULL AND to_account_id <> account_id)
    OR (type <> 'TRANSFER' AND to_account_id IS NULL)
  )
);

-- 4. Index untuk performa filter Bulan, Kategori, dan Sumber Dana (termasuk covering index FK)
CREATE INDEX IF NOT EXISTS idx_accounts_user ON public.accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_categories_user_type ON public.categories(user_id, type);
CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON public.transactions(user_id, date DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_user_category ON public.transactions(user_id, category_id);
CREATE INDEX IF NOT EXISTS idx_transactions_user_account ON public.transactions(user_id, account_id);
CREATE INDEX IF NOT EXISTS idx_transactions_account_id ON public.transactions(account_id);
CREATE INDEX IF NOT EXISTS idx_transactions_category_id ON public.transactions(category_id);
CREATE INDEX IF NOT EXISTS idx_transactions_to_account_id ON public.transactions(to_account_id);

-- 5. Aktifkan Row Level Security (RLS) & atur hak akses Data API secara eksplisit
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.accounts, public.categories, public.transactions FROM anon, authenticated;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.accounts, public.categories, public.transactions TO authenticated;

-- Policy untuk accounts (hanya user terautentikasi pemilik baris)
DROP POLICY IF EXISTS "Users can manage their own accounts" ON public.accounts;
CREATE POLICY "Users can manage their own accounts"
  ON public.accounts
  FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Policy untuk categories
DROP POLICY IF EXISTS "Users can manage their own categories" ON public.categories;
CREATE POLICY "Users can manage their own categories"
  ON public.categories
  FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Policy untuk transactions
DROP POLICY IF EXISTS "Users can manage their own transactions" ON public.transactions;
CREATE POLICY "Users can manage their own transactions"
  ON public.transactions
  FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- 6. Schema private untuk fungsi trigger SECURITY DEFINER (tidak terekspos ke Data API)
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

-- Fungsi Seed Data Awal Otomatis untuk Pengguna Baru
CREATE OR REPLACE FUNCTION private.seed_user_defaults(target_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Hanya seed jika user belum memiliki kategori & sumber dana
  IF NOT EXISTS (SELECT 1 FROM public.accounts WHERE user_id = target_user_id) THEN
    INSERT INTO public.accounts (user_id, name, type, initial_balance, color, icon) VALUES
      (target_user_id, 'Dompet Tunai', 'CASH', 0, '#10b981', 'banknote'),
      (target_user_id, 'Rekening Bank', 'BANK', 0, '#2563eb', 'landmark'),
      (target_user_id, 'E-Wallet', 'EWALLET', 0, '#0ea5e9', 'smartphone'),
      (target_user_id, 'Portofolio Investasi', 'INVESTMENT', 0, '#7c3aed', 'trending-up');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.categories WHERE user_id = target_user_id) THEN
    -- Kategori Pemasukan Default
    INSERT INTO public.categories (user_id, name, type, color, icon) VALUES
      (target_user_id, 'Gaji', 'INCOME', '#10b981', 'briefcase'),
      (target_user_id, 'Freelance', 'INCOME', '#0ea5e9', 'laptop'),
      (target_user_id, 'Bonus & THR', 'INCOME', '#f59e0b', 'gift'),
      (target_user_id, 'Hasil Investasi', 'INCOME', '#7c3aed', 'trending-up'),
      (target_user_id, 'Pemasukan Lainnya', 'INCOME', '#64748b', 'coins');

    -- Kategori Pengeluaran Default
    INSERT INTO public.categories (user_id, name, type, color, icon) VALUES
      (target_user_id, 'Makan & Minum', 'EXPENSE', '#f97316', 'utensils'),
      (target_user_id, 'Transportasi', 'EXPENSE', '#3b82f6', 'car'),
      (target_user_id, 'Belanja Harian', 'EXPENSE', '#ec4899', 'shopping-bag'),
      (target_user_id, 'Tagihan & Utilitas', 'EXPENSE', '#eab308', 'zap'),
      (target_user_id, 'Kesehatan', 'EXPENSE', '#ef4444', 'heart-pulse'),
      (target_user_id, 'Hiburan', 'EXPENSE', '#8b5cf6', 'film'),
      (target_user_id, 'Pendidikan', 'EXPENSE', '#06b6d4', 'graduation-cap'),
      (target_user_id, 'Kecantikan', 'EXPENSE', '#ec4899', 'scissors'),
      (target_user_id, 'Pakaian', 'EXPENSE', '#8b5cf6', 'shirt'),
      (target_user_id, 'Rumah', 'EXPENSE', '#0ea5e9', 'home'),
      (target_user_id, 'Sosial', 'EXPENSE', '#f97316', 'heart'),
      (target_user_id, 'Hadiah', 'EXPENSE', '#eab308', 'gift');
  END IF;
END;
$$;

-- Trigger otomatis saat user mendaftar via Supabase Auth
CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
BEGIN
  PERFORM private.seed_user_defaults(NEW.id);
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.seed_user_defaults(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION private.handle_new_user();
