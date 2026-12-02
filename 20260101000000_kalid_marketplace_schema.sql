-- ==============================================================================
-- KALID MARKETPLACE - NON-DESTRUCTIVE IDEMPOTENT SCHEMA & SECURITY MIGRATION
-- Safe to run against an existing Supabase database. Does NOT drop existing data.
-- ==============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. PROFILES & ROLES (Extends auth.users safely)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  username TEXT UNIQUE,
  avatar_url TEXT,
  phone TEXT,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'seller', 'moderator', 'admin', 'super_admin')),
  permissions JSONB DEFAULT '[]'::jsonb,
  is_verified BOOLEAN DEFAULT FALSE,
  is_suspended BOOLEAN DEFAULT FALSE,
  preferred_language TEXT DEFAULT 'en' CHECK (preferred_language IN ('en', 'am')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Safely add missing columns if profiles already existed
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'user';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS permissions JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT FALSE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_suspended BOOLEAN DEFAULT FALSE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS preferred_language TEXT DEFAULT 'en';

-- 2. WALLETS & FINANCIAL LEDGER
CREATE TABLE IF NOT EXISTS public.wallets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID UNIQUE NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  available_balance NUMERIC(14, 2) NOT NULL DEFAULT 0.00 CHECK (available_balance >= 0),
  escrow_balance NUMERIC(14, 2) NOT NULL DEFAULT 0.00 CHECK (escrow_balance >= 0),
  currency TEXT NOT NULL DEFAULT 'ETB',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  wallet_id UUID NOT NULL REFERENCES public.wallets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('deposit', 'withdrawal', 'escrow_lock', 'escrow_release', 'escrow_refund', 'fee')),
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'completed', 'rejected', 'cancelled')),
  payment_method TEXT, -- e.g., Telebirr, CBE, Chapa, Bank Transfer
  reference_code TEXT,
  proof_url TEXT,
  admin_notes TEXT,
  processed_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. SOCIAL MEDIA & DIGITAL ASSETS MARKETPLACE LISTINGS
CREATE TABLE IF NOT EXISTS public.listings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  seller_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('TikTok', 'Instagram', 'YouTube', 'Telegram', 'Facebook', 'X', 'Snapchat', 'Other')),
  category TEXT NOT NULL DEFAULT 'Entertainment',
  account_handle TEXT,
  followers_count INTEGER NOT NULL DEFAULT 0,
  engagement_rate NUMERIC(5, 2) DEFAULT 0.00,
  monetized BOOLEAN DEFAULT FALSE,
  price NUMERIC(14, 2) NOT NULL CHECK (price > 0),
  currency TEXT NOT NULL DEFAULT 'ETB',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'pending_review', 'active', 'sold', 'suspended')),
  screenshots JSONB DEFAULT '[]'::jsonb,
  ai_verified_summary TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. ESCROW ORDERS MANAGEMENT
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  listing_id UUID NOT NULL REFERENCES public.listings(id),
  buyer_id UUID NOT NULL REFERENCES public.profiles(id),
  seller_id UUID NOT NULL REFERENCES public.profiles(id),
  amount NUMERIC(14, 2) NOT NULL,
  platform_fee NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
  status TEXT NOT NULL DEFAULT 'escrow_held' CHECK (status IN ('pending_payment', 'escrow_held', 'credentials_delivered', 'completed', 'disputed', 'refunded', 'cancelled')),
  delivery_notes TEXT,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. REALTIME CONVERSATIONS & MESSAGES (WITH ADMIN INTERVENTION)
CREATE TABLE IF NOT EXISTS public.conversations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  listing_id UUID REFERENCES public.listings(id) ON DELETE SET NULL,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  buyer_id UUID NOT NULL REFERENCES public.profiles(id),
  seller_id UUID NOT NULL REFERENCES public.profiles(id),
  admin_intervened BOOLEAN DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'flagged', 'closed')),
  last_message_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id),
  sender_role TEXT NOT NULL DEFAULT 'user', -- 'user', 'admin', 'system'
  content TEXT NOT NULL,
  is_admin_intervention BOOLEAN DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. DISPUTE MANAGEMENT & AI CASE SUMMARIES
CREATE TABLE IF NOT EXISTS public.disputes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL REFERENCES public.orders(id),
  conversation_id UUID REFERENCES public.conversations(id),
  opened_by UUID NOT NULL REFERENCES public.profiles(id),
  reason TEXT NOT NULL,
  evidence JSONB DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved_buyer', 'resolved_seller', 'closed')),
  ai_summary TEXT,
  resolution_notes TEXT,
  resolved_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  type TEXT DEFAULT 'info',
  link TEXT,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. IMMUTABLE AUDIT LOGS
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor_id UUID REFERENCES public.profiles(id),
  actor_role TEXT,
  action TEXT NOT NULL,
  target_table TEXT NOT NULL,
  target_id TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- AUTOMATIC PROFILE & WALLET CREATION ON USER SIGNUP
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    'user'
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.wallets (user_id, available_balance, escrow_balance, currency)
  VALUES (NEW.id, 0.00, 0.00, 'ETB')
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ==============================================================================
-- HELPER FUNCTION: CHECK IF CURRENT USER IS ADMIN / SUPER ADMIN
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role IN ('moderator', 'admin', 'super_admin')
      AND is_suspended = FALSE
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- ==============================================================================
-- SECURE FINANCIAL RPC FUNCTIONS (ATOMIC ESCROW & WALLET OPERATIONS)
-- ==============================================================================

-- RPC 1: Create Escrow Order (Deducts buyer available_balance -> moves to escrow)
CREATE OR REPLACE FUNCTION public.create_escrow_order(p_listing_id UUID)
RETURNS UUID AS $$
DECLARE
  v_buyer_id UUID := auth.uid();
  v_listing RECORD;
  v_wallet RECORD;
  v_fee NUMERIC(14, 2);
  v_total NUMERIC(14, 2);
  v_order_id UUID;
  v_conv_id UUID;
BEGIN
  IF v_buyer_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_listing FROM public.listings WHERE id = p_listing_id AND status = 'active' FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Listing not available';
  END IF;

  IF v_listing.seller_id = v_buyer_id THEN
    RAISE EXCEPTION 'Cannot purchase your own listing';
  END IF;

  v_fee := ROUND(v_listing.price * 0.05, 2); -- 5% platform escrow fee
  v_total := v_listing.price;

  SELECT * INTO v_wallet FROM public.wallets WHERE user_id = v_buyer_id FOR UPDATE;
  IF v_wallet.available_balance < v_total THEN
    RAISE EXCEPTION 'Insufficient wallet balance. Please deposit funds first.';
  END IF;

  -- Deduct available, add to escrow
  UPDATE public.wallets
  SET available_balance = available_balance - v_total,
      escrow_balance = escrow_balance + v_total,
      updated_at = NOW()
  WHERE id = v_wallet.id;

  -- Mark listing sold
  UPDATE public.listings SET status = 'sold', updated_at = NOW() WHERE id = p_listing_id;

  -- Create order
  INSERT INTO public.orders (listing_id, buyer_id, seller_id, amount, platform_fee, status)
  VALUES (p_listing_id, v_buyer_id, v_listing.seller_id, v_total, v_fee, 'escrow_held')
  RETURNING id INTO v_order_id;

  -- Log wallet transaction
  INSERT INTO public.wallet_transactions (wallet_id, user_id, type, amount, status, reference_code)
  VALUES (v_wallet.id, v_buyer_id, 'escrow_lock', v_total, 'completed', 'ORD-' || left(v_order_id::text, 8));

  -- Ensure conversation exists
  INSERT INTO public.conversations (listing_id, order_id, buyer_id, seller_id)
  VALUES (p_listing_id, v_order_id, v_buyer_id, v_listing.seller_id)
  RETURNING id INTO v_conv_id;

  INSERT INTO public.messages (conversation_id, sender_id, sender_role, content)
  VALUES (v_conv_id, v_buyer_id, 'system', 'Escrow order #' || left(v_order_id::text, 8) || ' created. Funds (' || v_total || ' ETB) are securely held in escrow.');

  -- Audit log
  INSERT INTO public.audit_logs (actor_id, actor_role, action, target_table, target_id, metadata)
  VALUES (v_buyer_id, 'user', 'CREATE_ESCROW_ORDER', 'orders', v_order_id::text, jsonb_build_object('amount', v_total, 'listing_id', p_listing_id));

  RETURN v_order_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC 2: Release Escrow Funds to Seller (Buyer confirmation or Admin resolution)
CREATE OR REPLACE FUNCTION public.release_escrow_order(p_order_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_order RECORD;
  v_seller_payout NUMERIC(14, 2);
  v_buyer_wallet_id UUID;
  v_seller_wallet_id UUID;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found';
  END IF;

  IF v_caller <> v_order.buyer_id AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only buyer or admin can release escrow';
  END IF;

  IF v_order.status NOT IN ('escrow_held', 'credentials_delivered', 'disputed') THEN
    RAISE EXCEPTION 'Order cannot be released in status %', v_order.status;
  END IF;

  v_seller_payout := v_order.amount - v_order.platform_fee;

  SELECT id INTO v_buyer_wallet_id FROM public.wallets WHERE user_id = v_order.buyer_id FOR UPDATE;
  SELECT id INTO v_seller_wallet_id FROM public.wallets WHERE user_id = v_order.seller_id FOR UPDATE;

  -- Deduct buyer escrow
  UPDATE public.wallets
  SET escrow_balance = GREATEST(0, escrow_balance - v_order.amount), updated_at = NOW()
  WHERE id = v_buyer_wallet_id;

  -- Credit seller available balance
  UPDATE public.wallets
  SET available_balance = available_balance + v_seller_payout, updated_at = NOW()
  WHERE id = v_seller_wallet_id;

  -- Update order
  UPDATE public.orders SET status = 'completed', completed_at = NOW(), updated_at = NOW() WHERE id = p_order_id;

  -- Log seller payout
  INSERT INTO public.wallet_transactions (wallet_id, user_id, type, amount, status, reference_code)
  VALUES (v_seller_wallet_id, v_order.seller_id, 'escrow_release', v_seller_payout, 'completed', 'REL-' || left(p_order_id::text, 8));

  INSERT INTO public.audit_logs (actor_id, actor_role, action, target_table, target_id, metadata)
  VALUES (v_caller, CASE WHEN public.is_admin() THEN 'admin' ELSE 'user' END, 'RELEASE_ESCROW', 'orders', p_order_id::text, jsonb_build_object('payout', v_seller_payout));

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC 3: Admin Approve/Reject Deposit or Withdrawal
CREATE OR REPLACE FUNCTION public.admin_process_transaction(p_tx_id UUID, p_decision TEXT, p_notes TEXT DEFAULT '')
RETURNS BOOLEAN AS $$
DECLARE
  v_admin UUID := auth.uid();
  v_tx RECORD;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin privileges required';
  END IF;

  SELECT * INTO v_tx FROM public.wallet_transactions WHERE id = p_tx_id FOR UPDATE;
  IF NOT FOUND OR v_tx.status <> 'pending' THEN
    RAISE EXCEPTION 'Pending transaction not found';
  END IF;

  IF p_decision = 'approved' THEN
    IF v_tx.type = 'deposit' THEN
      UPDATE public.wallets SET available_balance = available_balance + v_tx.amount, updated_at = NOW() WHERE id = v_tx.wallet_id;
    ELSIF v_tx.type = 'withdrawal' THEN
      UPDATE public.wallets SET available_balance = available_balance - v_tx.amount, updated_at = NOW() WHERE id = v_tx.wallet_id AND available_balance >= v_tx.amount;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Insufficient balance for withdrawal';
      END IF;
    END IF;
    UPDATE public.wallet_transactions SET status = 'completed', admin_notes = p_notes, processed_by = v_admin, updated_at = NOW() WHERE id = p_tx_id;
  ELSE
    UPDATE public.wallet_transactions SET status = 'rejected', admin_notes = p_notes, processed_by = v_admin, updated_at = NOW() WHERE id = p_tx_id;
  END IF;

  INSERT INTO public.audit_logs (actor_id, actor_role, action, target_table, target_id, metadata)
  VALUES (v_admin, 'admin', 'PROCESS_WALLET_TX_' || UPPER(p_decision), 'wallet_transactions', p_tx_id::text, jsonb_build_object('notes', p_notes, 'amount', v_tx.amount, 'type', v_tx.type));

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.disputes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles
DROP POLICY IF EXISTS "Public profiles readable" ON public.profiles;
CREATE POLICY "Public profiles readable" ON public.profiles FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Users update own profile or admin" ON public.profiles;
CREATE POLICY "Users update own profile or admin" ON public.profiles FOR UPDATE USING (auth.uid() = id OR public.is_admin());

-- Wallets
DROP POLICY IF EXISTS "Users view own wallet or admin" ON public.wallets;
CREATE POLICY "Users view own wallet or admin" ON public.wallets FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

-- Wallet Transactions
DROP POLICY IF EXISTS "Users view own transactions or admin" ON public.wallet_transactions;
CREATE POLICY "Users view own transactions or admin" ON public.wallet_transactions FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
DROP POLICY IF EXISTS "Users request deposit or withdrawal" ON public.wallet_transactions;
CREATE POLICY "Users request deposit or withdrawal" ON public.wallet_transactions FOR INSERT WITH CHECK (auth.uid() = user_id AND type IN ('deposit', 'withdrawal') AND status = 'pending');

-- Listings
DROP POLICY IF EXISTS "Active listings public, owners and admins see all" ON public.listings;
CREATE POLICY "Active listings public, owners and admins see all" ON public.listings FOR SELECT USING (status = 'active' OR seller_id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS "Sellers create listings" ON public.listings;
CREATE POLICY "Sellers create listings" ON public.listings FOR INSERT WITH CHECK (auth.uid() = seller_id);
DROP POLICY IF EXISTS "Sellers or admins update listings" ON public.listings;
CREATE POLICY "Sellers or admins update listings" ON public.listings FOR UPDATE USING (auth.uid() = seller_id OR public.is_admin());
DROP POLICY IF EXISTS "Sellers or admins delete listings" ON public.listings;
CREATE POLICY "Sellers or admins delete listings" ON public.listings FOR DELETE USING (auth.uid() = seller_id OR public.is_admin());

-- Orders
DROP POLICY IF EXISTS "Order participants and admins view orders" ON public.orders;
CREATE POLICY "Order participants and admins view orders" ON public.orders FOR SELECT USING (auth.uid() IN (buyer_id, seller_id) OR public.is_admin());
DROP POLICY IF EXISTS "Participants and admins update orders" ON public.orders;
CREATE POLICY "Participants and admins update orders" ON public.orders FOR UPDATE USING (auth.uid() IN (buyer_id, seller_id) OR public.is_admin());

-- Conversations & Messages (Includes Super Admin Monitoring & Intervention)
DROP POLICY IF EXISTS "Participants and admins view conversations" ON public.conversations;
CREATE POLICY "Participants and admins view conversations" ON public.conversations FOR SELECT USING (auth.uid() IN (buyer_id, seller_id) OR public.is_admin());
DROP POLICY IF EXISTS "Authenticated users start conversations" ON public.conversations;
CREATE POLICY "Authenticated users start conversations" ON public.conversations FOR INSERT WITH CHECK (auth.uid() IN (buyer_id, seller_id));
DROP POLICY IF EXISTS "Participants and admins update conversations" ON public.conversations;
CREATE POLICY "Participants and admins update conversations" ON public.conversations FOR UPDATE USING (auth.uid() IN (buyer_id, seller_id) OR public.is_admin());

DROP POLICY IF EXISTS "Participants and admins read messages" ON public.messages;
CREATE POLICY "Participants and admins read messages" ON public.messages FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.conversations c WHERE c.id = conversation_id AND (auth.uid() IN (c.buyer_id, c.seller_id) OR public.is_admin()))
);
DROP POLICY IF EXISTS "Participants and admins send messages" ON public.messages;
CREATE POLICY "Participants and admins send messages" ON public.messages FOR INSERT WITH CHECK (
  auth.uid() = sender_id AND EXISTS (SELECT 1 FROM public.conversations c WHERE c.id = conversation_id AND (auth.uid() IN (c.buyer_id, c.seller_id) OR public.is_admin()))
);

-- Disputes
DROP POLICY IF EXISTS "Participants and admins view disputes" ON public.disputes;
CREATE POLICY "Participants and admins view disputes" ON public.disputes FOR SELECT USING (
  opened_by = auth.uid() OR public.is_admin() OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND auth.uid() IN (o.buyer_id, o.seller_id))
);
DROP POLICY IF EXISTS "Participants create disputes" ON public.disputes;
CREATE POLICY "Participants create disputes" ON public.disputes FOR INSERT WITH CHECK (auth.uid() = opened_by);
DROP POLICY IF EXISTS "Admins update disputes" ON public.disputes;
CREATE POLICY "Admins update disputes" ON public.disputes FOR UPDATE USING (public.is_admin());

-- Notifications
DROP POLICY IF EXISTS "Users view and update own notifications" ON public.notifications;
CREATE POLICY "Users view and update own notifications" ON public.notifications FOR ALL USING (auth.uid() = user_id);

-- Audit Logs (Read-only for admins; inserted via server/RPC)
DROP POLICY IF EXISTS "Admins read audit logs" ON public.audit_logs;
CREATE POLICY "Admins read audit logs" ON public.audit_logs FOR SELECT USING (public.is_admin());

-- Enable Realtime on core interactive tables
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
