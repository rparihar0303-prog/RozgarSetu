/*
# Rozgar Setu — Schema Part 2: Worker Profiles, Skills, Availability, Employers

## New Tables
- worker_profiles: Extended worker data (experience, wages, verification, ratings)
- worker_skills: Junction linking workers to their skills
- worker_availability: Weekly availability schedule per worker
- worker_unavailable_dates: Date ranges when worker is unavailable
- employers: Company/organisation profiles for employer-role users

## Security
- Workers have full CRUD on their own extended profile, skills, availability
- Public can read verified/public worker profiles, skills, and availability
- Admins can manage all worker profiles and employers
- Employers manage their own company profile; public can read all employers
- Owner columns default to auth.uid() so frontend inserts work without passing the ID
*/

-- ============================================================
-- WORKER PROFILES
-- ============================================================
CREATE TABLE IF NOT EXISTS worker_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  experience_years integer NOT NULL DEFAULT 0 CHECK (experience_years >= 0),
  expected_wage numeric(10,2) CHECK (expected_wage > 0),
  wage_basis text DEFAULT 'daily' CHECK (wage_basis IN ('hourly', 'daily', 'monthly', 'per_job')),
  preferred_employment_type text DEFAULT 'both' CHECK (preferred_employment_type IN ('full_time', 'part_time', 'contract', 'both')),
  languages text[] DEFAULT ARRAY['Hindi'],
  public_profile_enabled boolean NOT NULL DEFAULT true,
  verification_status text NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified', 'pending', 'verified', 'rejected')),
  rating_average numeric(3,2) DEFAULT 0 CHECK (rating_average >= 0 AND rating_average <= 5),
  total_reviews integer NOT NULL DEFAULT 0,
  total_jobs_completed integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE worker_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "worker_read_own_extended_profile" ON worker_profiles;
CREATE POLICY "worker_read_own_extended_profile" ON worker_profiles FOR SELECT
  TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "worker_insert_own_extended_profile" ON worker_profiles;
CREATE POLICY "worker_insert_own_extended_profile" ON worker_profiles FOR INSERT
  TO authenticated WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "worker_update_own_extended_profile" ON worker_profiles;
CREATE POLICY "worker_update_own_extended_profile" ON worker_profiles FOR UPDATE
  TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "public_read_verified_worker_profiles" ON worker_profiles;
CREATE POLICY "public_read_verified_worker_profiles" ON worker_profiles FOR SELECT
  TO anon, authenticated USING (public_profile_enabled = true);

DROP POLICY IF EXISTS "admin_manage_worker_profiles" ON worker_profiles;
CREATE POLICY "admin_manage_worker_profiles" ON worker_profiles FOR ALL
  TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

-- ============================================================
-- WORKER SKILLS
-- ============================================================
CREATE TABLE IF NOT EXISTS worker_skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  skill_id uuid NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  experience_years integer NOT NULL DEFAULT 0 CHECK (experience_years >= 0),
  qualification_description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(worker_id, skill_id)
);

ALTER TABLE worker_skills ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "worker_manage_own_skills" ON worker_skills;
CREATE POLICY "worker_manage_own_skills" ON worker_skills FOR ALL
  TO authenticated
  USING (worker_id = auth.uid())
  WITH CHECK (worker_id = auth.uid());

DROP POLICY IF EXISTS "public_read_worker_skills" ON worker_skills;
CREATE POLICY "public_read_worker_skills" ON worker_skills FOR SELECT
  TO anon, authenticated USING (true);

-- ============================================================
-- WORKER AVAILABILITY
-- ============================================================
CREATE TABLE IF NOT EXISTS worker_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  weekday integer NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_time time NOT NULL,
  end_time time NOT NULL,
  available boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(worker_id, weekday)
);

ALTER TABLE worker_availability ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "worker_manage_own_availability" ON worker_availability;
CREATE POLICY "worker_manage_own_availability" ON worker_availability FOR ALL
  TO authenticated
  USING (worker_id = auth.uid())
  WITH CHECK (worker_id = auth.uid());

DROP POLICY IF EXISTS "public_read_availability" ON worker_availability;
CREATE POLICY "public_read_availability" ON worker_availability FOR SELECT
  TO anon, authenticated USING (true);

-- ============================================================
-- WORKER UNAVAILABLE DATES
-- ============================================================
CREATE TABLE IF NOT EXISTS worker_unavailable_dates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  start_datetime timestamptz NOT NULL,
  end_datetime timestamptz NOT NULL,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_datetime > start_datetime)
);

ALTER TABLE worker_unavailable_dates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "worker_manage_own_unavailable_dates" ON worker_unavailable_dates;
CREATE POLICY "worker_manage_own_unavailable_dates" ON worker_unavailable_dates FOR ALL
  TO authenticated
  USING (worker_id = auth.uid())
  WITH CHECK (worker_id = auth.uid());

DROP POLICY IF EXISTS "public_read_unavailable_dates" ON worker_unavailable_dates;
CREATE POLICY "public_read_unavailable_dates" ON worker_unavailable_dates FOR SELECT
  TO anon, authenticated USING (true);

-- ============================================================
-- EMPLOYERS
-- ============================================================
CREATE TABLE IF NOT EXISTS employers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL DEFAULT auth.uid() UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  company_name text NOT NULL,
  business_category text,
  description text,
  logo_url text,
  city text,
  address text,
  website text,
  verification_status text NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified', 'pending', 'verified', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE employers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "employer_manage_own_company" ON employers;
CREATE POLICY "employer_manage_own_company" ON employers FOR ALL
  TO authenticated
  USING (owner_user_id = auth.uid())
  WITH CHECK (owner_user_id = auth.uid());

DROP POLICY IF EXISTS "public_read_employers" ON employers;
CREATE POLICY "public_read_employers" ON employers FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "admin_manage_employers" ON employers;
CREATE POLICY "admin_manage_employers" ON employers FOR ALL
  TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

-- Indexes
CREATE INDEX IF NOT EXISTS idx_worker_profiles_verification ON worker_profiles(verification_status);
CREATE INDEX IF NOT EXISTS idx_worker_skills_worker ON worker_skills(worker_id);
CREATE INDEX IF NOT EXISTS idx_worker_skills_skill ON worker_skills(skill_id);
