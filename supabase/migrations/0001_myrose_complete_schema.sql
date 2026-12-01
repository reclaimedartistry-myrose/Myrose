-- ============================================================================
-- MY ROSE — Production Supabase PostgreSQL Schema & Row Level Security (RLS)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- Helper: Verify whether current authenticated user is an active administrator
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users au
    WHERE au.user_id = auth.uid()
      AND au.is_active = TRUE
  );
$$;

-- ----------------------------------------------------------------------------
-- Helper: Verify whether current authenticated customer holds an active 24h pass
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.has_active_membership()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.memberships m
    JOIN public.users u ON u.id = m.user_id
    WHERE m.user_id = auth.uid()
      AND m.status = 'active'
      AND m.expires_at > NOW()
      AND u.age_verified = TRUE
      AND u.email_verified = TRUE
  );
$$;

-- ----------------------------------------------------------------------------
-- 1. users — Customer and member accounts
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('customer', 'member', 'admin')),
  gender TEXT,
  date_of_birth DATE,
  preferred_location TEXT DEFAULT 'Uyo, Akwa Ibom',
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  age_verified BOOLEAN NOT NULL DEFAULT FALSE,
  age_verified_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 2. approved_emails — Authorised female-member email addresses
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.approved_emails (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'awaiting_registration'
    CHECK (status IN ('awaiting_registration', 'registered', 'revoked')),
  added_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  used_by_user_id UUID UNIQUE REFERENCES public.users(id) ON DELETE SET NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 3. member_profiles — Public profile information (ONLY public fields!)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.member_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  nickname TEXT NOT NULL,
  age INTEGER NOT NULL CHECK (age >= 18),
  general_location TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'Akwa Ibom',
  lga TEXT NOT NULL DEFAULT 'Uyo',
  short_bio TEXT NOT NULL DEFAULT '',
  about_me TEXT NOT NULL DEFAULT '',
  interests TEXT[] NOT NULL DEFAULT '{}',
  hobbies TEXT[] NOT NULL DEFAULT '{}',
  personality TEXT NOT NULL DEFAULT '',
  connection_preference TEXT NOT NULL DEFAULT '',
  languages TEXT[] NOT NULL DEFAULT '{}',
  primary_photo_url TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('awaiting_registration', 'draft', 'pending_review', 'approved', 'rejected', 'suspended')),
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_member_profiles_status_approved_at
  ON public.member_profiles(status, approved_at DESC);
CREATE INDEX IF NOT EXISTS idx_member_profiles_location
  ON public.member_profiles(state, general_location);

-- ----------------------------------------------------------------------------
-- 4. private_member_details — Strictly restricted residential & identity records
--    Customers NEVER have SELECT access to this table under any circumstance.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.private_member_details (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  legal_first_name TEXT NOT NULL DEFAULT '',
  legal_last_name TEXT NOT NULL DEFAULT '',
  date_of_birth DATE,
  residential_address TEXT NOT NULL DEFAULT '',
  phone_number TEXT NOT NULL DEFAULT '',
  emergency_contact_name TEXT NOT NULL DEFAULT '',
  emergency_contact_phone TEXT NOT NULL DEFAULT '',
  emergency_contact_relationship TEXT NOT NULL DEFAULT '',
  id_document_type TEXT NOT NULL DEFAULT '',
  id_document_storage_path TEXT,
  consent_accurate_info BOOLEAN NOT NULL DEFAULT FALSE,
  consent_age_18 BOOLEAN NOT NULL DEFAULT FALSE,
  consent_profile_review BOOLEAN NOT NULL DEFAULT FALSE,
  consent_display_photos BOOLEAN NOT NULL DEFAULT FALSE,
  consent_display_public_info BOOLEAN NOT NULL DEFAULT FALSE,
  consent_terms_privacy BOOLEAN NOT NULL DEFAULT FALSE,
  consented_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 5. member_photos — Photographs and approval status
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.member_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  profile_id UUID REFERENCES public.member_profiles(id) ON DELETE CASCADE,
  photo_url TEXT NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  approval_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 6. profile_applications — Registration and approval workflow
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profile_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  profile_id UUID REFERENCES public.member_profiles(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('awaiting_registration', 'draft', 'pending_review', 'corrections_requested', 'approved', 'rejected', 'suspended')),
  draft_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  admin_notes TEXT,
  correction_notes TEXT,
  reviewed_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  submitted_at TIMESTAMPTZ,
  reviewed_at TIMESTAMPTZ,
  last_saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 7. memberships — Daily customer access (exact 24h rolling window from payment)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  payment_id UUID,
  starts_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  duration_hours INTEGER NOT NULL DEFAULT 24,
  capture_strikes INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'expired', 'revoked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_memberships_user_expires
  ON public.memberships(user_id, expires_at DESC);

-- ----------------------------------------------------------------------------
-- 8. payments — Paystack transactions (idempotent via unique reference)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  reference TEXT NOT NULL UNIQUE,
  amount_ngn INTEGER NOT NULL CHECK (amount_ngn > 0),
  amount_kobo INTEGER NOT NULL CHECK (amount_kobo > 0),
  currency TEXT NOT NULL DEFAULT 'NGN',
  channel TEXT,
  provider TEXT NOT NULL DEFAULT 'paystack',
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'success', 'failed', 'abandoned')),
  paystack_response JSONB,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 9. locations — Nigerian states, LGAs and towns (Akwa Ibom prioritised)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  town TEXT NOT NULL,
  lga TEXT NOT NULL,
  state TEXT NOT NULL,
  is_akwa_ibom BOOLEAN NOT NULL DEFAULT FALSE,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  sort_order INTEGER NOT NULL DEFAULT 100
);

-- ----------------------------------------------------------------------------
-- 10. admin_users — Authorised administrators
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  role_level TEXT NOT NULL DEFAULT 'super_admin',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 11. notifications — Email and application notifications
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  recipient_email TEXT NOT NULL,
  event_type TEXT NOT NULL,
  subject TEXT NOT NULL,
  body_text TEXT NOT NULL,
  delivery_status TEXT NOT NULL DEFAULT 'sent',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 12. audit_logs — Administrative actions trail
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  details JSONB,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 13. reports — Customer reports and moderation records
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  reported_profile_id UUID REFERENCES public.member_profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'under_review', 'resolved', 'dismissed')),
  resolution_notes TEXT,
  resolved_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

-- ----------------------------------------------------------------------------
-- Additional operational tables: platform_settings & user_blocks
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  blocked_profile_id UUID NOT NULL REFERENCES public.member_profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (blocker_user_id, blocked_profile_id)
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approved_emails ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.private_member_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;

-- Users: own record or admin
CREATE POLICY users_select_own_or_admin ON public.users
  FOR SELECT USING (id = auth.uid() OR public.is_admin());
CREATE POLICY users_update_own_or_admin ON public.users
  FOR UPDATE USING (id = auth.uid() OR public.is_admin());

-- Approved emails: strictly admin only
CREATE POLICY approved_emails_admin_all ON public.approved_emails
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Member profiles: ONLY approved profiles visible to customers WITH active membership;
-- members can view/edit their own draft; admins have full moderation access.
CREATE POLICY member_profiles_customer_active_pass ON public.member_profiles
  FOR SELECT USING (
    (status = 'approved' AND public.has_active_membership())
    OR user_id = auth.uid()
    OR public.is_admin()
  );
CREATE POLICY member_profiles_member_write_own ON public.member_profiles
  FOR ALL USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

-- Private member details: NEVER accessible to customers! Only owning member or admin.
CREATE POLICY private_details_strict_isolation ON public.private_member_details
  FOR ALL USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

-- Member photos: approved photos of approved profiles to active members; own or admin
CREATE POLICY member_photos_read ON public.member_photos
  FOR SELECT USING (
    (
      approval_status = 'approved'
      AND public.has_active_membership()
      AND EXISTS (
        SELECT 1 FROM public.member_profiles mp
        WHERE mp.id = profile_id AND mp.status = 'approved'
      )
    )
    OR user_id = auth.uid()
    OR public.is_admin()
  );
CREATE POLICY member_photos_write ON public.member_photos
  FOR ALL USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

-- Profile applications: owning member or admin
CREATE POLICY profile_applications_own_or_admin ON public.profile_applications
  FOR ALL USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

-- Memberships & Payments: read own or admin; write strictly via server service role / admin
CREATE POLICY memberships_read_own_or_admin ON public.memberships
  FOR SELECT USING (user_id = auth.uid() OR public.is_admin());
CREATE POLICY payments_read_own_or_admin ON public.payments
  FOR SELECT USING (user_id = auth.uid() OR public.is_admin());

-- Locations: public read for discovery selector
CREATE POLICY locations_public_read ON public.locations
  FOR SELECT USING (TRUE);
CREATE POLICY locations_admin_write ON public.locations
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Admin users & Audit logs: strictly admin only
CREATE POLICY admin_users_admin_only ON public.admin_users
  FOR SELECT USING (public.is_admin());
CREATE POLICY audit_logs_admin_only ON public.audit_logs
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Notifications: recipient user or admin
CREATE POLICY notifications_own_or_admin ON public.notifications
  FOR SELECT USING (user_id = auth.uid() OR public.is_admin());

-- Reports: authenticated customer can insert; admin manages all
CREATE POLICY reports_insert_authenticated ON public.reports
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND reporter_user_id = auth.uid());
CREATE POLICY reports_select_own_or_admin ON public.reports
  FOR SELECT USING (reporter_user_id = auth.uid() OR public.is_admin());
CREATE POLICY reports_admin_update ON public.reports
  FOR UPDATE USING (public.is_admin());

-- Platform settings: public paywall keys readable; admin writable
CREATE POLICY platform_settings_public_paywall ON public.platform_settings
  FOR SELECT USING (
    key IN (
      'daily_membership_price_ngn',
      'membership_duration_hours',
      'payment_description',
      'promotional_text',
      'membership_available'
    )
    OR public.is_admin()
  );
CREATE POLICY platform_settings_admin_write ON public.platform_settings
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- User blocks: own blocks only
CREATE POLICY user_blocks_own ON public.user_blocks
  FOR ALL USING (blocker_user_id = auth.uid())
  WITH CHECK (blocker_user_id = auth.uid());

-- ============================================================================
-- AUTOMATIC SUPER-ADMIN AUTHORISATION FOR CONFIGURED OWNER EMAIL
-- ============================================================================
CREATE OR REPLACE FUNCTION public.elevate_configured_super_admins()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF LOWER(TRIM(NEW.email)) IN ('artistryreclaimed@gmail.com', 'admin@myrose.ng') THEN
    NEW.role := 'admin';
    NEW.email_verified := TRUE;
    NEW.age_verified := TRUE;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_elevate_super_admin_before_users ON public.users;
CREATE TRIGGER trg_elevate_super_admin_before_users
  BEFORE INSERT OR UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.elevate_configured_super_admins();

CREATE OR REPLACE FUNCTION public.sync_configured_admin_users_row()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF LOWER(TRIM(NEW.email)) IN ('artistryreclaimed@gmail.com', 'admin@myrose.ng') THEN
    INSERT INTO public.admin_users (user_id, role_level, is_active)
    VALUES (NEW.id, 'super_admin', TRUE)
    ON CONFLICT (user_id) DO UPDATE
      SET role_level = 'super_admin',
          is_active = TRUE;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_super_admin_after_users ON public.users;
CREATE TRIGGER trg_sync_super_admin_after_users
  AFTER INSERT OR UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_configured_admin_users_row();

-- ============================================================================
-- APPROVED ROSE PRICE TAG & CUSTOMER BOOKINGS (10% COMPANY COMMISSION)
-- ============================================================================
ALTER TABLE public.member_profiles
  ADD COLUMN IF NOT EXISTS price_tag_ngn INTEGER NOT NULL DEFAULT 50000 CHECK (price_tag_ngn >= 1000);

CREATE TABLE IF NOT EXISTS public.rose_bookings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_code TEXT NOT NULL UNIQUE,
  customer_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  profile_id UUID NOT NULL REFERENCES public.member_profiles(id) ON DELETE CASCADE,
  member_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  rose_nickname TEXT NOT NULL,
  meeting_city TEXT NOT NULL,
  meeting_location_details TEXT NOT NULL,
  preferred_date_time TEXT,
  special_notes TEXT,
  payment_option TEXT NOT NULL CHECK (payment_option IN ('pay_now', 'pay_on_arrival', 'pay_before_departure')),
  base_price_ngn INTEGER NOT NULL,
  surcharge_percent INTEGER NOT NULL DEFAULT 0,
  surcharge_ngn INTEGER NOT NULL DEFAULT 0,
  total_amount_ngn INTEGER NOT NULL,
  company_commission_ngn INTEGER NOT NULL,
  rose_earnings_ngn INTEGER NOT NULL,
  payment_reference TEXT,
  payment_status TEXT NOT NULL DEFAULT 'pending',
  booking_status TEXT NOT NULL DEFAULT 'confirmed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rose_bookings_customer ON public.rose_bookings(customer_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rose_bookings_member ON public.rose_bookings(member_user_id, created_at DESC);

ALTER TABLE public.rose_bookings ENABLE ROW LEVEL SECURITY;

CREATE POLICY rose_bookings_participant_or_admin_read ON public.rose_bookings
  FOR SELECT USING (
    customer_user_id = auth.uid()
    OR member_user_id = auth.uid()
    OR public.is_admin()
  );

CREATE POLICY rose_bookings_active_customer_insert ON public.rose_bookings
  FOR INSERT WITH CHECK (
    (customer_user_id = auth.uid() AND public.has_active_membership())
    OR public.is_admin()
  );

-- ============================================================================
-- ROSE DASHBOARD OVERVIEW STATS, 50MB VIDEO/PHOTO MEDIA & CONCIERGE AGENT DESK
-- ============================================================================
ALTER TABLE public.member_profiles
  ADD COLUMN IF NOT EXISTS views_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.member_photos
  ADD COLUMN IF NOT EXISTS media_type TEXT NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video')),
  ADD COLUMN IF NOT EXISTS file_size_bytes BIGINT NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.agent_support_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  member_nickname TEXT NOT NULL,
  member_email TEXT NOT NULL,
  topic TEXT NOT NULL DEFAULT 'General Assistance',
  message TEXT NOT NULL,
  agent_reply TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'replied', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.agent_support_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY agent_support_messages_own_or_admin ON public.agent_support_messages
  FOR ALL USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());


