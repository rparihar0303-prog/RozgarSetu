/*
  Rozgar Setu — Schema Part 2 (Hardened)
  Tables:
    worker_profiles
    worker_skills
    worker_availability
    worker_unavailable_dates
    employers

  Prerequisites:
    - Schema Part 1 has created public.profiles and public.skills.
    - Run this migration using the Supabase SQL Editor as a database owner.

  Security design:
    - Base-table RLS limits authenticated users to their own records and admins.
    - Public discovery uses narrow views with explicit filters and columns.
    - Sensitive unavailable dates/reasons are never exposed through a public view.
    - Users cannot update verification/reputation fields through ordinary client grants.
    - Admin changes to protected fields should go through a trusted server-side operation.
*/

BEGIN;

-- ============================================================
-- 1. WORKER PROFILES
-- ============================================================

CREATE TABLE IF NOT EXISTS public.worker_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid()
        UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
    experience_years INTEGER NOT NULL DEFAULT 0
        CHECK (experience_years >= 0),
    expected_wage NUMERIC(10,2)
        CHECK (expected_wage IS NULL OR expected_wage > 0),
    wage_basis TEXT NOT NULL DEFAULT 'daily'
        CHECK (wage_basis IN ('hourly', 'daily', 'monthly', 'per_job')),
    preferred_employment_type TEXT NOT NULL DEFAULT 'both'
        CHECK (preferred_employment_type IN ('full_time', 'part_time', 'contract', 'both')),
    languages TEXT[] NOT NULL DEFAULT ARRAY['Hindi']::TEXT[],
    public_profile_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    verification_status TEXT NOT NULL DEFAULT 'unverified'
        CHECK (verification_status IN ('unverified', 'pending', 'verified', 'rejected')),
    rating_average NUMERIC(3,2) NOT NULL DEFAULT 0
        CHECK (rating_average >= 0 AND rating_average <= 5),
    total_reviews INTEGER NOT NULL DEFAULT 0 CHECK (total_reviews >= 0),
    total_jobs_completed INTEGER NOT NULL DEFAULT 0 CHECK (total_jobs_completed >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.worker_profiles ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- 2. WORKER SKILLS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.worker_skills (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    worker_id UUID NOT NULL DEFAULT auth.uid()
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    skill_id UUID NOT NULL
        REFERENCES public.skills(id) ON DELETE CASCADE,
    experience_years INTEGER NOT NULL DEFAULT 0 CHECK (experience_years >= 0),
    qualification_description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (worker_id, skill_id)
);

ALTER TABLE public.worker_skills ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- 3. WORKER AVAILABILITY
-- ============================================================

CREATE TABLE IF NOT EXISTS public.worker_availability (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    worker_id UUID NOT NULL DEFAULT auth.uid()
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    weekday INTEGER NOT NULL CHECK (weekday BETWEEN 0 AND 6),
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    available BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (worker_id, weekday),
    CHECK (end_time > start_time)
);

ALTER TABLE public.worker_availability ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- 4. WORKER UNAVAILABLE DATES (PRIVATE)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.worker_unavailable_dates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    worker_id UUID NOT NULL DEFAULT auth.uid()
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    start_datetime TIMESTAMPTZ NOT NULL,
    end_datetime TIMESTAMPTZ NOT NULL,
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (end_datetime > start_datetime)
);

ALTER TABLE public.worker_unavailable_dates ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- 5. EMPLOYERS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.employers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_user_id UUID NOT NULL DEFAULT auth.uid()
        UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
    company_name TEXT NOT NULL,
    business_category TEXT,
    description TEXT,
    logo_url TEXT,
    city TEXT,
    address TEXT,
    website TEXT,
    verification_status TEXT NOT NULL DEFAULT 'unverified'
        CHECK (verification_status IN ('unverified', 'pending', 'verified', 'rejected')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.employers ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- 6. RLS POLICIES — WORKER PROFILES
-- ============================================================

DROP POLICY IF EXISTS "worker_read_own_extended_profile" ON public.worker_profiles;
DROP POLICY IF EXISTS "worker_insert_own_extended_profile" ON public.worker_profiles;
DROP POLICY IF EXISTS "worker_update_own_extended_profile" ON public.worker_profiles;
DROP POLICY IF EXISTS "public_read_verified_worker_profiles" ON public.worker_profiles;
DROP POLICY IF EXISTS "admin_manage_worker_profiles" ON public.worker_profiles;
DROP POLICY IF EXISTS "worker_delete_own_extended_profile" ON public.worker_profiles;

CREATE POLICY "worker_read_own_extended_profile"
ON public.worker_profiles
FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()));

CREATE POLICY "worker_insert_own_extended_profile"
ON public.worker_profiles
FOR INSERT TO authenticated
WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'worker'
          AND p.account_status = 'active'
    )
);

CREATE POLICY "worker_update_own_extended_profile"
ON public.worker_profiles
FOR UPDATE TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'worker'
          AND p.account_status = 'active'
    )
);

CREATE POLICY "worker_delete_own_extended_profile"
ON public.worker_profiles
FOR DELETE TO authenticated
USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'worker'
          AND p.account_status = 'active'
    )
);

CREATE POLICY "admin_manage_worker_profiles"
ON public.worker_profiles
FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'admin'
          AND p.account_status = 'active'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'admin'
          AND p.account_status = 'active'
    )
);


-- ============================================================
-- 7. RLS POLICIES — WORKER SKILLS
-- ============================================================

DROP POLICY IF EXISTS "worker_manage_own_skills" ON public.worker_skills;
DROP POLICY IF EXISTS "public_read_worker_skills" ON public.worker_skills;
DROP POLICY IF EXISTS "worker_read_own_skills" ON public.worker_skills;
DROP POLICY IF EXISTS "admin_manage_worker_skills" ON public.worker_skills;

CREATE POLICY "worker_read_own_skills"
ON public.worker_skills
FOR SELECT TO authenticated
USING (worker_id = (SELECT auth.uid()));

CREATE POLICY "worker_manage_own_skills"
ON public.worker_skills
FOR ALL TO authenticated
USING (
    worker_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'worker'
          AND p.account_status = 'active'
    )
)
WITH CHECK (
    worker_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'worker'
          AND p.account_status = 'active'
    )
);

CREATE POLICY "admin_manage_worker_skills"
ON public.worker_skills
FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'admin'
          AND p.account_status = 'active'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'admin'
          AND p.account_status = 'active'
    )
);


-- ============================================================
-- 8. RLS POLICIES — WORKER AVAILABILITY
-- ============================================================

DROP POLICY IF EXISTS "worker_manage_own_availability" ON public.worker_availability;
DROP POLICY IF EXISTS "public_read_availability" ON public.worker_availability;
DROP POLICY IF EXISTS "worker_read_own_availability" ON public.worker_availability;
DROP POLICY IF EXISTS "admin_manage_worker_availability" ON public.worker_availability;

CREATE POLICY "worker_read_own_availability"
ON public.worker_availability
FOR SELECT TO authenticated
USING (worker_id = (SELECT auth.uid()));

CREATE POLICY "worker_manage_own_availability"
ON public.worker_availability
FOR ALL TO authenticated
USING (
    worker_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'worker'
          AND p.account_status = 'active'
    )
)
WITH CHECK (
    worker_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'worker'
          AND p.account_status = 'active'
    )
);

CREATE POLICY "admin_manage_worker_availability"
ON public.worker_availability
FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'admin'
          AND p.account_status = 'active'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'admin'
          AND p.account_status = 'active'
    )
);


-- ============================================================
-- 9. RLS POLICIES — WORKER UNAVAILABLE DATES (PRIVATE)
-- ============================================================

DROP POLICY IF EXISTS "worker_manage_own_unavailable_dates" ON public.worker_unavailable_dates;
DROP POLICY IF EXISTS "public_read_unavailable_dates" ON public.worker_unavailable_dates;
DROP POLICY IF EXISTS "worker_read_own_unavailable_dates" ON public.worker_unavailable_dates;
DROP POLICY IF EXISTS "admin_manage_worker_unavailable_dates" ON public.worker_unavailable_dates;

CREATE POLICY "worker_read_own_unavailable_dates"
ON public.worker_unavailable_dates
FOR SELECT TO authenticated
USING (worker_id = (SELECT auth.uid()));

CREATE POLICY "worker_manage_own_unavailable_dates"
ON public.worker_unavailable_dates
FOR ALL TO authenticated
USING (
    worker_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'worker'
          AND p.account_status = 'active'
    )
)
WITH CHECK (
    worker_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'worker'
          AND p.account_status = 'active'
    )
);

CREATE POLICY "admin_manage_worker_unavailable_dates"
ON public.worker_unavailable_dates
FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'admin'
          AND p.account_status = 'active'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'admin'
          AND p.account_status = 'active'
    )
);


-- ============================================================
-- 10. RLS POLICIES — EMPLOYERS
-- ============================================================

DROP POLICY IF EXISTS "employer_manage_own_company" ON public.employers;
DROP POLICY IF EXISTS "public_read_employers" ON public.employers;
DROP POLICY IF EXISTS "admin_manage_employers" ON public.employers;
DROP POLICY IF EXISTS "employer_read_own_company" ON public.employers;

CREATE POLICY "employer_read_own_company"
ON public.employers
FOR SELECT TO authenticated
USING (owner_user_id = (SELECT auth.uid()));

CREATE POLICY "employer_manage_own_company"
ON public.employers
FOR ALL TO authenticated
USING (
    owner_user_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'employer'
          AND p.account_status = 'active'
    )
)
WITH CHECK (
    owner_user_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'employer'
          AND p.account_status = 'active'
    )
);

CREATE POLICY "admin_manage_employers"
ON public.employers
FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'admin'
          AND p.account_status = 'active'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'admin'
          AND p.account_status = 'active'
    )
);


-- ============================================================
-- 11. RESTRICT BASE-TABLE GRANTS
-- ============================================================
-- These are client-role grants. The service_role is privileged and
-- must only be used in trusted server-side code, never in a browser.

REVOKE ALL ON public.worker_profiles FROM anon;
REVOKE ALL ON public.worker_skills FROM anon;
REVOKE ALL ON public.worker_availability FROM anon;
REVOKE ALL ON public.worker_unavailable_dates FROM anon;
REVOKE ALL ON public.employers FROM anon;

REVOKE ALL ON public.worker_profiles FROM authenticated;
REVOKE ALL ON public.worker_skills FROM authenticated;
REVOKE ALL ON public.worker_availability FROM authenticated;
REVOKE ALL ON public.worker_unavailable_dates FROM authenticated;
REVOKE ALL ON public.employers FROM authenticated;

-- Worker profile: authenticated users can read permitted rows;
-- workers can insert only user-editable fields; protected fields are not
-- client-writable. Protected admin changes need a trusted server operation.
GRANT SELECT ON public.worker_profiles TO authenticated;

GRANT INSERT (
    user_id,
    experience_years,
    expected_wage,
    wage_basis,
    preferred_employment_type,
    languages,
    public_profile_enabled
)
ON public.worker_profiles TO authenticated;

GRANT UPDATE (
    experience_years,
    expected_wage,
    wage_basis,
    preferred_employment_type,
    languages,
    public_profile_enabled,
    updated_at
)
ON public.worker_profiles TO authenticated;

GRANT DELETE ON public.worker_profiles TO authenticated;

-- Skills: own rows are protected by RLS.
GRANT SELECT, INSERT, UPDATE, DELETE
ON public.worker_skills TO authenticated;

-- Availability: own rows are protected by RLS.
GRANT SELECT, INSERT, UPDATE, DELETE
ON public.worker_availability TO authenticated;

-- Unavailable dates/reasons are private; RLS permits own rows and admins.
GRANT SELECT, INSERT, UPDATE, DELETE
ON public.worker_unavailable_dates TO authenticated;

-- Employer: do not grant client updates to verification_status or owner_user_id.
GRANT SELECT ON public.employers TO authenticated;

GRANT INSERT (
    owner_user_id,
    company_name,
    business_category,
    description,
    logo_url,
    city,
    address,
    website
)
ON public.employers TO authenticated;

GRANT UPDATE (
    company_name,
    business_category,
    description,
    logo_url,
    city,
    address,
    website,
    updated_at
)
ON public.employers TO authenticated;

GRANT DELETE ON public.employers TO authenticated;


-- ============================================================
-- 12. PUBLIC DISCOVERY VIEWS
-- ============================================================
-- These views expose only selected columns and explicitly filter rows.
-- They use the view owner's permissions, so keep the view definitions
-- narrow, do not add untrusted functions, and review the owner/grants.
-- Do not grant direct SELECT on the underlying tables to anon.

CREATE OR REPLACE VIEW public.public_worker_profiles
WITH (security_barrier = true)
AS
SELECT
    wp.user_id AS worker_id,
    p.display_name,
    p.avatar_url,
    p.city,
    p.area,
    p.bio,
    wp.experience_years,
    wp.expected_wage,
    wp.wage_basis,
    wp.preferred_employment_type,
    wp.languages,
    wp.rating_average,
    wp.total_reviews,
    wp.total_jobs_completed
FROM public.worker_profiles AS wp
JOIN public.profiles AS p ON p.id = wp.user_id
WHERE wp.public_profile_enabled = TRUE
  AND wp.verification_status = 'verified'
  AND p.role = 'worker'
  AND p.account_status = 'active';

CREATE OR REPLACE VIEW public.public_worker_skills
WITH (security_barrier = true)
AS
SELECT
    ws.worker_id,
    ws.skill_id,
    s.name AS skill_name,
    ws.experience_years
FROM public.worker_skills AS ws
JOIN public.worker_profiles AS wp ON wp.user_id = ws.worker_id
JOIN public.profiles AS p ON p.id = ws.worker_id
JOIN public.skills AS s ON s.id = ws.skill_id
WHERE wp.public_profile_enabled = TRUE
  AND wp.verification_status = 'verified'
  AND p.role = 'worker'
  AND p.account_status = 'active'
  AND s.active = TRUE;

CREATE OR REPLACE VIEW public.public_worker_availability
WITH (security_barrier = true)
AS
SELECT
    wa.worker_id,
    wa.weekday,
    wa.start_time,
    wa.end_time,
    wa.available
FROM public.worker_availability AS wa
JOIN public.worker_profiles AS wp ON wp.user_id = wa.worker_id
JOIN public.profiles AS p ON p.id = wa.worker_id
WHERE wp.public_profile_enabled = TRUE
  AND wp.verification_status = 'verified'
  AND p.role = 'worker'
  AND p.account_status = 'active';

CREATE OR REPLACE VIEW public.public_employers
WITH (security_barrier = true)
AS
SELECT
    e.id,
    e.company_name,
    e.business_category,
    e.description,
    e.logo_url,
    e.city,
    e.website
FROM public.employers AS e
JOIN public.profiles AS p ON p.id = e.owner_user_id
WHERE e.verification_status = 'verified'
  AND p.role = 'employer'
  AND p.account_status = 'active';


-- Grant only view access for anonymous/public discovery.
REVOKE ALL ON public.public_worker_profiles FROM anon, authenticated;
REVOKE ALL ON public.public_worker_skills FROM anon, authenticated;
REVOKE ALL ON public.public_worker_availability FROM anon, authenticated;
REVOKE ALL ON public.public_employers FROM anon, authenticated;

GRANT SELECT ON public.public_worker_profiles TO anon, authenticated;
GRANT SELECT ON public.public_worker_skills TO anon, authenticated;
GRANT SELECT ON public.public_worker_availability TO anon, authenticated;
GRANT SELECT ON public.public_employers TO anon, authenticated;


-- ============================================================
-- 13. UPDATED_AT TRIGGERS
-- ============================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS worker_profiles_set_updated_at
ON public.worker_profiles;

CREATE TRIGGER worker_profiles_set_updated_at
BEFORE UPDATE ON public.worker_profiles
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS worker_availability_set_updated_at
ON public.worker_availability;

CREATE TRIGGER worker_availability_set_updated_at
BEFORE UPDATE ON public.worker_availability
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS employers_set_updated_at
ON public.employers;

CREATE TRIGGER employers_set_updated_at
BEFORE UPDATE ON public.employers
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


-- ============================================================
-- 14. INDEXES
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_worker_profiles_verification
ON public.worker_profiles(verification_status);

CREATE INDEX IF NOT EXISTS idx_worker_profiles_public_lookup
ON public.worker_profiles(public_profile_enabled, verification_status);

CREATE INDEX IF NOT EXISTS idx_worker_skills_worker
ON public.worker_skills(worker_id);

CREATE INDEX IF NOT EXISTS idx_worker_skills_skill
ON public.worker_skills(skill_id);

CREATE INDEX IF NOT EXISTS idx_worker_availability_worker_weekday
ON public.worker_availability(worker_id, weekday);

CREATE INDEX IF NOT EXISTS idx_worker_unavailable_dates_worker
ON public.worker_unavailable_dates(worker_id);

CREATE INDEX IF NOT EXISTS idx_employers_owner_user
ON public.employers(owner_user_id);

CREATE INDEX IF NOT EXISTS idx_employers_verification_status
ON public.employers(verification_status);


COMMIT;

/*
  Application notes:
  1. Public discovery must query the public_* views, not base tables.
  2. Do not expose Supabase service_role/secret keys in frontend code.
  3. Protected verification/rating changes must use a trusted server-side
     operation or carefully authorized RPC.
  4. Test this migration in a development project first.
  5. This file assumes Schema Part 1 exists and does not secure other tables.
*/
