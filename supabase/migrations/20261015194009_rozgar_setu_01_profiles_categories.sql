sql
/*
  Rozgar Setu — Core Schema
  Tables: profiles, skill_categories, skills

  Includes:
  - Row Level Security (RLS)
  - Restricted public worker profiles
  - Protection against user role escalation
  - Admin-only category and skill management
  - Search indexes
*/

-- ============================================================
-- 1. EXTENSIONS
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;


-- ============================================================
-- 2. PROFILES
-- ============================================================

CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY
        REFERENCES auth.users(id) ON DELETE CASCADE,

    role TEXT NOT NULL DEFAULT 'customer'
        CHECK (role IN ('worker', 'customer', 'employer', 'admin')),

    display_name TEXT NOT NULL,
    avatar_url TEXT,
    phone TEXT,
    city TEXT,
    area TEXT,
    bio TEXT,

    account_status TEXT NOT NULL DEFAULT 'active'
        CHECK (
            account_status IN (
                'active',
                'suspended',
                'pending',
                'deleted'
            )
        ),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;


-- Remove old policies
DROP POLICY IF EXISTS "users_read_own_profile"
    ON public.profiles;

DROP POLICY IF EXISTS "users_insert_own_profile"
    ON public.profiles;

DROP POLICY IF EXISTS "users_update_own_profile"
    ON public.profiles;

DROP POLICY IF EXISTS "public_read_active_worker_profiles"
    ON public.profiles;


-- Users can read their own profile
CREATE POLICY "users_read_own_profile"
ON public.profiles
FOR SELECT
TO authenticated
USING (auth.uid() = id);


-- Users can create their own non-admin profile
CREATE POLICY "users_insert_own_profile"
ON public.profiles
FOR INSERT
TO authenticated
WITH CHECK (
    auth.uid() = id
    AND role <> 'admin'
);


-- Users can update their own profile
CREATE POLICY "users_update_own_profile"
ON public.profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);


-- ============================================================
-- 3. PROTECT ROLE AND ACCOUNT STATUS
-- ============================================================

/*
  Ordinary users must not be able to promote themselves
  to admin, change their role, or modify account status.

  Admins can change these fields through authorized operations.
*/

CREATE OR REPLACE FUNCTION public.protect_profile_privileges()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    -- Only enforce this restriction for authenticated requests.
    IF (SELECT auth.uid()) IS NOT NULL THEN

        IF NEW.role IS DISTINCT FROM OLD.role
           OR NEW.account_status IS DISTINCT FROM OLD.account_status
        THEN

            IF NOT EXISTS (
                SELECT 1
                FROM public.profiles AS p
                WHERE p.id = (SELECT auth.uid())
                  AND p.role = 'admin'
                  AND p.account_status = 'active'
            ) THEN
                RAISE EXCEPTION
                    'You are not authorized to change role or account status.';
            END IF;

        END IF;

    END IF;

    NEW.updated_at := NOW();

    RETURN NEW;
END;
$$;


DROP TRIGGER IF EXISTS "protect_profile_privileges_trigger"
    ON public.profiles;

CREATE TRIGGER "protect_profile_privileges_trigger"
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.protect_profile_privileges();


-- ============================================================
-- 4. PUBLIC WORKER PROFILES
-- ============================================================

/*
  Do not grant public access to the entire profiles table.

  This view exposes only fields intended for public discovery.
  Phone numbers and account status are not included.
*/

CREATE OR REPLACE VIEW public.public_worker_profiles AS
SELECT
    id,
    display_name,
    avatar_url,
    city,
    area,
    bio,
    created_at
FROM public.profiles
WHERE role = 'worker'
  AND account_status = 'active';


-- Remove direct table access from anonymous users.
REVOKE ALL ON public.profiles FROM anon;

-- Authenticated users need table access for their own profile.
GRANT SELECT, INSERT, UPDATE
ON public.profiles
TO authenticated;

-- Public users can read the restricted view.
GRANT SELECT
ON public.public_worker_profiles
TO anon, authenticated;


-- ============================================================
-- 5. SKILL CATEGORIES
-- ============================================================

CREATE TABLE IF NOT EXISTS public.skill_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    name TEXT NOT NULL UNIQUE,
    description TEXT,
    icon TEXT,

    active BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER NOT NULL DEFAULT 0,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


ALTER TABLE public.skill_categories ENABLE ROW LEVEL SECURITY;


DROP POLICY IF EXISTS "public_read_skill_categories"
    ON public.skill_categories;

DROP POLICY IF EXISTS "admin_manage_skill_categories"
    ON public.skill_categories;


-- Anyone can read active categories
CREATE POLICY "public_read_skill_categories"
ON public.skill_categories
FOR SELECT
TO anon, authenticated
USING (active = TRUE);


-- Only active admins can manage categories
CREATE POLICY "admin_manage_skill_categories"
ON public.skill_categories
FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.profiles AS p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'admin'
          AND p.account_status = 'active'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.profiles AS p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'admin'
          AND p.account_status = 'active'
    )
);


-- ============================================================
-- 6. SKILLS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.skills (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    name TEXT NOT NULL,

    category_id UUID NOT NULL
        REFERENCES public.skill_categories(id)
        ON DELETE CASCADE,

    description TEXT,

    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (name, category_id)
);


ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;


DROP POLICY IF EXISTS "public_read_skills"
    ON public.skills;

DROP POLICY IF EXISTS "admin_manage_skills"
    ON public.skills;


-- Anyone can read active skills
CREATE POLICY "public_read_skills"
ON public.skills
FOR SELECT
TO anon, authenticated
USING (active = TRUE);


-- Only active admins can manage skills
CREATE POLICY "admin_manage_skills"
ON public.skills
FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.profiles AS p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'admin'
          AND p.account_status = 'active'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.profiles AS p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'admin'
          AND p.account_status = 'active'
    )
);


-- ============================================================
-- 7. INDEXES
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_profiles_role
ON public.profiles(role);

CREATE INDEX IF NOT EXISTS idx_profiles_city
ON public.profiles(city);

CREATE INDEX IF NOT EXISTS idx_profiles_account_status
ON public.profiles(account_status);

CREATE INDEX IF NOT EXISTS idx_profiles_display_name_trgm
ON public.profiles
USING GIN (display_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_skills_name_trgm
ON public.skills
USING GIN (name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_skills_category_id
ON public.skills(category_id);

CREATE INDEX IF NOT EXISTS idx_skill_categories_sort_order
ON public.skill_categories(sort_order);


-- ============================================================
-- 8. COMPLETE
-- ============================================================

-- Core schema setup completed.


-- Automatically create a profile after user registration

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    selected_role TEXT;
BEGIN
    selected_role := CASE
        WHEN NEW.raw_user_meta_data ->> 'role'
             IN ('worker', 'customer', 'employer')
        THEN NEW.raw_user_meta_data ->> 'role'
        ELSE 'customer'
    END;

    INSERT INTO public.profiles (
        id,
        role,
        display_name,
        account_status
    )
    VALUES (
        NEW.id,
        selected_role,
        COALESCE(
            NULLIF(
                NEW.raw_user_meta_data ->> 'display_name',
                ''
            ),
            split_part(
                COALESCE(NEW.email, 'user@example.com'),
                '@',
                1
            )
        ),
        'active'
    )
    ON CONFLICT (id) DO NOTHING;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created
ON auth.users;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();
