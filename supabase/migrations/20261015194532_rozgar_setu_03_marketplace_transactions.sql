/*
  Rozgar Setu — Schema Part 3: Marketplace Transactions (Hardened Baseline)

  Prerequisites:
    - Schema Part 1: public.profiles, public.skill_categories, public.skills
    - Schema Part 2: public.worker_profiles, public.worker_skills,
      public.worker_availability, public.worker_unavailable_dates, public.employers

  IMPORTANT:
    - Test on a development project and back up production before applying.
    - This file is designed for a fresh/compatible schema. CREATE TABLE IF NOT
      EXISTS does not retrofit constraints onto existing tables.
    - Sensitive state changes (payment verification, booking transitions,
      application decisions, job publication, certificate review, membership
      approval, complaint resolution, and audit logging) must be performed by
      trusted server-side code or carefully authorized database functions.
    - Never expose a Supabase service_role/secret key in browser code.
*/

BEGIN;

-- ============================================================
-- 1. JOBS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employer_id UUID NOT NULL DEFAULT auth.uid()
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL CHECK (length(trim(title)) > 0),
    description TEXT NOT NULL CHECK (length(trim(description)) > 0),
    category_id UUID REFERENCES public.skill_categories(id) ON DELETE SET NULL,
    workplace_type TEXT NOT NULL DEFAULT 'on_site'
        CHECK (workplace_type IN ('on_site', 'remote', 'hybrid')),
    city TEXT NOT NULL CHECK (length(trim(city)) > 0),
    location_description TEXT,
    wage_min NUMERIC(10,2) CHECK (wage_min IS NULL OR wage_min > 0),
    wage_max NUMERIC(10,2) CHECK (wage_max IS NULL OR wage_max > 0),
    wage_basis TEXT NOT NULL DEFAULT 'daily'
        CHECK (wage_basis IN ('hourly', 'daily', 'monthly', 'per_job')),
    employment_type TEXT NOT NULL DEFAULT 'full_time'
        CHECK (employment_type IN ('full_time', 'part_time', 'contract', 'temporary', 'daily_wage')),
    workers_required INTEGER NOT NULL DEFAULT 1 CHECK (workers_required > 0),
    shift_start TIME,
    shift_end TIME,
    start_date DATE,
    end_date DATE,
    application_deadline DATE,
    urgent BOOLEAN NOT NULL DEFAULT FALSE,
    status TEXT NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'published', 'paused', 'closed', 'filled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (wage_max IS NULL OR wage_min IS NULL OR wage_max >= wage_min),
    CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date),
    CHECK (
        application_deadline IS NULL OR end_date IS NULL
        OR application_deadline <= end_date
    )
);

ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- 2. JOB SKILLS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.job_skills (
    job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
    skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE RESTRICT,
    PRIMARY KEY (job_id, skill_id)
);

ALTER TABLE public.job_skills ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- 3. JOB APPLICATIONS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.job_applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
    worker_id UUID NOT NULL DEFAULT auth.uid()
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    cover_message TEXT,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'reviewed', 'shortlisted', 'accepted', 'rejected', 'withdrawn')),
    employer_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (job_id, worker_id)
);

ALTER TABLE public.job_applications ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- 4. BOOKINGS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL DEFAULT auth.uid()
        REFERENCES public.profiles(id) ON DELETE RESTRICT,
    worker_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    job_id UUID REFERENCES public.jobs(id) ON DELETE SET NULL,
    service_title TEXT NOT NULL CHECK (length(trim(service_title)) > 0),
    description TEXT,
    location TEXT NOT NULL CHECK (length(trim(location)) > 0),
    scheduled_start TIMESTAMPTZ NOT NULL,
    scheduled_end TIMESTAMPTZ,
    agreed_amount NUMERIC(10,2) CHECK (agreed_amount IS NULL OR agreed_amount > 0),
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'accepted', 'in_progress', 'completed', 'cancelled', 'rejected', 'cancellation_requested')),
    cancellation_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (scheduled_end IS NULL OR scheduled_end > scheduled_start),
    CHECK (customer_id <> worker_id)
);

ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- 5. BOOKING STATUS HISTORY (append-only to client roles)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.booking_status_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
    previous_status TEXT,
    new_status TEXT NOT NULL,
    changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.booking_status_history ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- 6. PAYMENT RECORDS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.payment_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE RESTRICT,
    worker_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    payer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    agreed_amount NUMERIC(10,2) NOT NULL CHECK (agreed_amount > 0),
    amount_received NUMERIC(10,2) NOT NULL DEFAULT 0
        CHECK (amount_received >= 0 AND amount_received <= agreed_amount),
    amount_pending NUMERIC(10,2)
        GENERATED ALWAYS AS (agreed_amount - amount_received) STORED,
    payment_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (payment_status IN ('pending', 'partially_paid', 'paid', 'disputed', 'cancelled')),
    payment_method TEXT,
    external_transaction_reference TEXT,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    verified_at TIMESTAMPTZ,
    verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    CHECK (payer_id <> worker_id),
    UNIQUE (external_transaction_reference)
);

ALTER TABLE public.payment_records ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- 7. REVIEWS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
    reviewer_id UUID NOT NULL DEFAULT auth.uid()
        REFERENCES public.profiles(id) ON DELETE RESTRICT,
    reviewee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (booking_id, reviewer_id),
    CHECK (reviewer_id <> reviewee_id)
);

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- 8. COMPLAINTS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.complaints (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
    submitted_by UUID NOT NULL DEFAULT auth.uid()
        REFERENCES public.profiles(id) ON DELETE RESTRICT,
    complaint_category TEXT NOT NULL,
    description TEXT NOT NULL CHECK (length(trim(description)) > 0),
    evidence_urls TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    status TEXT NOT NULL DEFAULT 'open'
        CHECK (status IN ('open', 'under_review', 'awaiting_information', 'resolved', 'rejected')),
    assigned_admin UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    resolution_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- 9. CERTIFICATES
-- ============================================================

CREATE TABLE IF NOT EXISTS public.certificates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    worker_id UUID NOT NULL DEFAULT auth.uid()
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL CHECK (length(trim(title)) > 0),
    issuing_organisation TEXT,
    issue_date DATE,
    document_url TEXT,
    verification_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (verification_status IN ('pending', 'approved', 'rejected')),
    reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    review_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- 10. NOTIFICATIONS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'info',
    related_entity_type TEXT,
    related_entity_id UUID,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- 11. SAVED WORKERS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.saved_workers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL DEFAULT auth.uid()
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    worker_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (customer_id, worker_id),
    CHECK (customer_id <> worker_id)
);

ALTER TABLE public.saved_workers ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- 12. COOPERATIVE MEMBERSHIPS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.cooperative_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    worker_id UUID NOT NULL DEFAULT auth.uid() UNIQUE
        REFERENCES public.profiles(id) ON DELETE CASCADE,
    membership_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (membership_status IN ('pending', 'active', 'suspended', 'terminated')),
    joined_at TIMESTAMPTZ,
    membership_metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.cooperative_memberships ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- 13. AUDIT LOGS (client roles cannot write)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    entity_type TEXT,
    entity_id UUID,
    metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- 14. DROP POLICIES FROM THIS SCHEMA VERSION
-- ============================================================

DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT schemaname, tablename, policyname
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename IN (
              'jobs', 'job_skills', 'job_applications', 'bookings',
              'booking_status_history', 'payment_records', 'reviews',
              'complaints', 'certificates', 'notifications', 'saved_workers',
              'cooperative_memberships', 'audit_logs'
          )
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I',
                       r.policyname, r.schemaname, r.tablename);
    END LOOP;
END $$;


-- ============================================================
-- 15. ADMIN CHECK HELPER
-- ============================================================

CREATE OR REPLACE FUNCTION public.is_active_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'admin'
          AND p.account_status = 'active'
    );
$$;

REVOKE ALL ON FUNCTION public.is_active_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_admin() TO authenticated;


-- ============================================================
-- 16. JOBS POLICIES
-- ============================================================

CREATE POLICY jobs_read_published_or_owner_or_admin
ON public.jobs FOR SELECT TO anon, authenticated
USING (
    status = 'published'
    OR employer_id = (SELECT auth.uid())
    OR (SELECT public.is_active_admin())
);

CREATE POLICY jobs_insert_active_employer
ON public.jobs FOR INSERT TO authenticated
WITH CHECK (
    employer_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'employer'
          AND p.account_status = 'active'
    )
    AND status = 'draft'
);

CREATE POLICY jobs_update_owner_or_admin
ON public.jobs FOR UPDATE TO authenticated
USING (
    (employer_id = (SELECT auth.uid())
     AND EXISTS (
         SELECT 1 FROM public.profiles p
         WHERE p.id = (SELECT auth.uid())
           AND p.role = 'employer'
           AND p.account_status = 'active'
     ))
    OR (SELECT public.is_active_admin())
)
WITH CHECK (
    (employer_id = (SELECT auth.uid())
     AND EXISTS (
         SELECT 1 FROM public.profiles p
         WHERE p.id = (SELECT auth.uid())
           AND p.role = 'employer'
           AND p.account_status = 'active'
     ))
    OR (SELECT public.is_active_admin())
);

CREATE POLICY jobs_delete_owner_or_admin
ON public.jobs FOR DELETE TO authenticated
USING (
    (employer_id = (SELECT auth.uid())
     AND EXISTS (
         SELECT 1 FROM public.profiles p
         WHERE p.id = (SELECT auth.uid())
           AND p.role = 'employer'
           AND p.account_status = 'active'
     ))
    OR (SELECT public.is_active_admin())
);


-- ============================================================
-- 17. JOB SKILLS POLICIES
-- ============================================================

CREATE POLICY job_skills_read_published_or_owner_or_admin
ON public.job_skills FOR SELECT TO anon, authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.jobs j
        WHERE j.id = job_id
          AND (
              j.status = 'published'
              OR j.employer_id = (SELECT auth.uid())
              OR (SELECT public.is_active_admin())
          )
    )
);

CREATE POLICY job_skills_insert_owner
ON public.job_skills FOR INSERT TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.jobs j
        WHERE j.id = job_id
          AND j.employer_id = (SELECT auth.uid())
          AND j.status IN ('draft', 'published', 'paused')
    )
    AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'employer'
          AND p.account_status = 'active'
    )
);

CREATE POLICY job_skills_update_owner
ON public.job_skills FOR UPDATE TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.jobs j
        WHERE j.id = job_id AND j.employer_id = (SELECT auth.uid())
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.jobs j
        WHERE j.id = job_id AND j.employer_id = (SELECT auth.uid())
    )
);

CREATE POLICY job_skills_delete_owner_or_admin
ON public.job_skills FOR DELETE TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.jobs j
        WHERE j.id = job_id AND j.employer_id = (SELECT auth.uid())
    )
    OR (SELECT public.is_active_admin())
);


-- ============================================================
-- 18. JOB APPLICATIONS POLICIES
-- ============================================================

CREATE POLICY applications_read_participants_or_admin
ON public.job_applications FOR SELECT TO authenticated
USING (
    worker_id = (SELECT auth.uid())
    OR EXISTS (
        SELECT 1 FROM public.jobs j
        WHERE j.id = job_id AND j.employer_id = (SELECT auth.uid())
    )
    OR (SELECT public.is_active_admin())
);

CREATE POLICY applications_insert_active_worker
ON public.job_applications FOR INSERT TO authenticated
WITH CHECK (
    worker_id = (SELECT auth.uid())
    AND status = 'pending'
    AND employer_notes IS NULL
    AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'worker'
          AND p.account_status = 'active'
    )
    AND EXISTS (
        SELECT 1 FROM public.jobs j
        WHERE j.id = job_id
          AND j.status = 'published'
          AND j.employer_id <> (SELECT auth.uid())
    )
);

CREATE POLICY applications_admin_manage
ON public.job_applications FOR ALL TO authenticated
USING ((SELECT public.is_active_admin()))
WITH CHECK ((SELECT public.is_active_admin()));


-- ============================================================
-- 19. BOOKINGS POLICIES
-- ============================================================

CREATE POLICY bookings_read_participants_or_admin
ON public.bookings FOR SELECT TO authenticated
USING (
    customer_id = (SELECT auth.uid())
    OR worker_id = (SELECT auth.uid())
    OR (SELECT public.is_active_admin())
);

CREATE POLICY bookings_insert_active_customer
ON public.bookings FOR INSERT TO authenticated
WITH CHECK (
    customer_id = (SELECT auth.uid())
    AND status = 'pending'
    AND EXISTS (
        SELECT 1 FROM public.profiles c
        WHERE c.id = (SELECT auth.uid())
          AND c.role = 'customer'
          AND c.account_status = 'active'
    )
    AND EXISTS (
        SELECT 1 FROM public.profiles w
        WHERE w.id = worker_id
          AND w.role = 'worker'
          AND w.account_status = 'active'
    )
);


-- No direct client UPDATE/DELETE policy for bookings.
-- Use a trusted backend/RPC to validate state transitions and pricing.
CREATE POLICY bookings_admin_read
ON public.bookings FOR SELECT TO authenticated
USING ((SELECT public.is_active_admin()));


-- ============================================================
-- 20. BOOKING HISTORY POLICIES
-- ============================================================

CREATE POLICY booking_history_read_participants_or_admin
ON public.booking_status_history FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.bookings b
        WHERE b.id = booking_id
          AND (b.customer_id = (SELECT auth.uid())
               OR b.worker_id = (SELECT auth.uid()))
    )
    OR (SELECT public.is_active_admin())
);

-- No client INSERT/UPDATE/DELETE policies: trusted trigger/backend only.


-- ============================================================
-- 21. PAYMENT POLICIES
-- ============================================================

CREATE POLICY payments_read_participants_or_admin
ON public.payment_records FOR SELECT TO authenticated
USING (
    payer_id = (SELECT auth.uid())
    OR worker_id = (SELECT auth.uid())
    OR (SELECT public.is_active_admin())
);

-- No client INSERT/UPDATE/DELETE policies.
-- Trusted server/webhook must validate gateway signatures and idempotency.


-- ============================================================
-- 22. REVIEWS POLICIES
-- ============================================================

CREATE POLICY reviews_read_authenticated_participants_or_admin
ON public.reviews FOR SELECT TO authenticated
USING (
    reviewer_id = (SELECT auth.uid())
    OR reviewee_id = (SELECT auth.uid())
    OR (SELECT public.is_active_admin())
);

CREATE POLICY reviews_insert_completed_booking_participant
ON public.reviews FOR INSERT TO authenticated
WITH CHECK (
    reviewer_id = (SELECT auth.uid())
    AND reviewer_id <> reviewee_id
    AND EXISTS (
        SELECT 1 FROM public.bookings b
        WHERE b.id = booking_id
          AND b.status = 'completed'
          AND (
              (b.customer_id = (SELECT auth.uid()) AND b.worker_id = reviewee_id)
              OR
              (b.worker_id = (SELECT auth.uid()) AND b.customer_id = reviewee_id)
          )
    )
);

CREATE POLICY reviews_admin_manage
ON public.reviews FOR ALL TO authenticated
USING ((SELECT public.is_active_admin()))
WITH CHECK ((SELECT public.is_active_admin()));


-- ============================================================
-- 23. COMPLAINTS POLICIES
-- ============================================================

CREATE POLICY complaints_read_submitter_participants_or_admin
ON public.complaints FOR SELECT TO authenticated
USING (
    submitted_by = (SELECT auth.uid())
    OR EXISTS (
        SELECT 1 FROM public.bookings b
        WHERE b.id = booking_id
          AND (b.customer_id = (SELECT auth.uid())
               OR b.worker_id = (SELECT auth.uid()))
    )
    OR (SELECT public.is_active_admin())
);

CREATE POLICY complaints_insert_own
ON public.complaints FOR INSERT TO authenticated
WITH CHECK (
    submitted_by = (SELECT auth.uid())
    AND status = 'open'
    AND assigned_admin IS NULL
    AND resolved_at IS NULL
    AND resolution_notes IS NULL
    AND (
        booking_id IS NULL
        OR EXISTS (
            SELECT 1 FROM public.bookings b
            WHERE b.id = booking_id
              AND (b.customer_id = (SELECT auth.uid())
                   OR b.worker_id = (SELECT auth.uid()))
        )
    )
);

CREATE POLICY complaints_admin_manage
ON public.complaints FOR ALL TO authenticated
USING ((SELECT public.is_active_admin()))
WITH CHECK ((SELECT public.is_active_admin()));


-- ============================================================
-- 24. CERTIFICATES POLICIES
-- ============================================================

CREATE POLICY certificates_read_owner_or_admin
ON public.certificates FOR SELECT TO authenticated
USING (
    worker_id = (SELECT auth.uid())
    OR (SELECT public.is_active_admin())
);

CREATE POLICY certificates_insert_pending_own
ON public.certificates FOR INSERT TO authenticated
WITH CHECK (
    worker_id = (SELECT auth.uid())
    AND verification_status = 'pending'
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
    AND review_notes IS NULL
    AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'worker'
          AND p.account_status = 'active'
    )
);

CREATE POLICY certificates_update_pending_own
ON public.certificates FOR UPDATE TO authenticated
USING (
    worker_id = (SELECT auth.uid())
    AND verification_status = 'pending'
)
WITH CHECK (
    worker_id = (SELECT auth.uid())
    AND verification_status = 'pending'
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
    AND review_notes IS NULL
);

CREATE POLICY certificates_delete_pending_own
ON public.certificates FOR DELETE TO authenticated
USING (
    worker_id = (SELECT auth.uid())
    AND verification_status = 'pending'
);

CREATE POLICY certificates_admin_manage
ON public.certificates FOR ALL TO authenticated
USING ((SELECT public.is_active_admin()))
WITH CHECK ((SELECT public.is_active_admin()));


-- ============================================================
-- 25. NOTIFICATIONS POLICIES
-- ============================================================

CREATE POLICY notifications_read_own
ON public.notifications FOR SELECT TO authenticated
USING (recipient_id = (SELECT auth.uid()));

CREATE POLICY notifications_mark_read_own
ON public.notifications FOR UPDATE TO authenticated
USING (recipient_id = (SELECT auth.uid()))
WITH CHECK (recipient_id = (SELECT auth.uid()));

CREATE POLICY notifications_admin_read
ON public.notifications FOR SELECT TO authenticated
USING ((SELECT public.is_active_admin()));

-- No client INSERT/DELETE policy. Trusted server generates notifications.


-- ============================================================
-- 26. SAVED WORKERS POLICIES
-- ============================================================

CREATE POLICY saved_workers_read_own_customer
ON public.saved_workers FOR SELECT TO authenticated
USING (customer_id = (SELECT auth.uid()));

CREATE POLICY saved_workers_insert_own_customer
ON public.saved_workers FOR INSERT TO authenticated
WITH CHECK (
    customer_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1 FROM public.profiles c
        WHERE c.id = (SELECT auth.uid())
          AND c.role = 'customer'
          AND c.account_status = 'active'
    )
    AND EXISTS (
        SELECT 1 FROM public.profiles w
        WHERE w.id = worker_id
          AND w.role = 'worker'
          AND w.account_status = 'active'
    )
);

CREATE POLICY saved_workers_delete_own_customer
ON public.saved_workers FOR DELETE TO authenticated
USING (customer_id = (SELECT auth.uid()));

-- No UPDATE policy needed for saved-worker bookmarks.


-- ============================================================
-- 27. COOPERATIVE MEMBERSHIPS POLICIES
-- ============================================================

CREATE POLICY memberships_read_owner_or_admin
ON public.cooperative_memberships FOR SELECT TO authenticated
USING (
    worker_id = (SELECT auth.uid())
    OR (SELECT public.is_active_admin())
);

CREATE POLICY memberships_insert_pending_worker
ON public.cooperative_memberships FOR INSERT TO authenticated
WITH CHECK (
    worker_id = (SELECT auth.uid())
    AND membership_status = 'pending'
    AND joined_at IS NULL
    AND membership_metadata = '{}'::JSONB
    AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'worker'
          AND p.account_status = 'active'
    )
);

CREATE POLICY memberships_admin_manage
ON public.cooperative_memberships FOR ALL TO authenticated
USING ((SELECT public.is_active_admin()))
WITH CHECK ((SELECT public.is_active_admin()));


-- ============================================================
-- 28. AUDIT LOG POLICIES
-- ============================================================

CREATE POLICY audit_logs_admin_read
ON public.audit_logs FOR SELECT TO authenticated
USING ((SELECT public.is_active_admin()));

-- No client INSERT/UPDATE/DELETE policies.
-- Audit records should be written by trusted backend code or triggers.


-- ============================================================
-- 29. RESTRICT CLIENT GRANTS
-- ============================================================
-- Revoke broad grants first, then grant only the client operations needed.
-- RLS still applies to all client-role operations.
-- Privileged service-role credentials must never be placed in frontend code.

REVOKE ALL ON public.jobs FROM anon, authenticated;
REVOKE ALL ON public.job_skills FROM anon, authenticated;
REVOKE ALL ON public.job_applications FROM anon, authenticated;
REVOKE ALL ON public.bookings FROM anon, authenticated;
REVOKE ALL ON public.booking_status_history FROM anon, authenticated;
REVOKE ALL ON public.payment_records FROM anon, authenticated;
REVOKE ALL ON public.reviews FROM anon, authenticated;
REVOKE ALL ON public.complaints FROM anon, authenticated;
REVOKE ALL ON public.certificates FROM anon, authenticated;
REVOKE ALL ON public.notifications FROM anon, authenticated;
REVOKE ALL ON public.saved_workers FROM anon, authenticated;
REVOKE ALL ON public.cooperative_memberships FROM anon, authenticated;
REVOKE ALL ON public.audit_logs FROM anon, authenticated;

-- Jobs: public discovery uses a view; authenticated users may read permitted
-- rows, create draft jobs, and update only ordinary content fields.
GRANT SELECT ON public.jobs TO authenticated;
GRANT INSERT (
    employer_id, title, description, category_id, workplace_type, city,
    location_description, wage_min, wage_max, wage_basis, employment_type,
    workers_required, shift_start, shift_end, start_date, end_date,
    application_deadline, urgent
) ON public.jobs TO authenticated;
GRANT UPDATE (
    title, description, category_id, workplace_type, city, location_description,
    wage_min, wage_max, wage_basis, employment_type, workers_required,
    shift_start, shift_end, start_date, end_date, application_deadline, urgent,
    updated_at
) ON public.jobs TO authenticated;
GRANT DELETE ON public.jobs TO authenticated;

-- Job skills: RLS checks job ownership and visibility.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_skills TO authenticated;

-- Applications: users can read permitted rows and submit applications.
-- Status/notes changes are reserved for trusted operations/admin.
GRANT SELECT ON public.job_applications TO authenticated;
GRANT INSERT (job_id, worker_id, cover_message)
ON public.job_applications TO authenticated;

-- Bookings: users can read permitted rows and create pending bookings.
-- No direct client UPDATE/DELETE grants.
GRANT SELECT ON public.bookings TO authenticated;
GRANT INSERT (
    customer_id, worker_id, job_id, service_title, description, location,
    scheduled_start, scheduled_end, agreed_amount
) ON public.bookings TO authenticated;

-- Booking history: read only for authorized participants/admin.
GRANT SELECT ON public.booking_status_history TO authenticated;

-- Payment records: read only for participants/admin.
GRANT SELECT ON public.payment_records TO authenticated;

-- Reviews: read permitted rows and insert reviews; no client edit/delete.
GRANT SELECT ON public.reviews TO authenticated;
GRANT INSERT (booking_id, reviewer_id, reviewee_id, rating, comment)
ON public.reviews TO authenticated;

-- Complaints: submit and read permitted complaints; no client edits/deletes.
GRANT SELECT ON public.complaints TO authenticated;
GRANT INSERT (
    booking_id, submitted_by, complaint_category, description, evidence_urls
) ON public.complaints TO authenticated;

-- Certificates: owner can manage pending certificate content only.
GRANT SELECT, DELETE ON public.certificates TO authenticated;
GRANT INSERT (
    worker_id, title, issuing_organisation, issue_date, document_url
) ON public.certificates TO authenticated;
GRANT UPDATE (
    title, issuing_organisation, issue_date, document_url
) ON public.certificates TO authenticated;

-- Notifications: read and mark read only.
GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE (read_at) ON public.notifications TO authenticated;

-- Saved workers: bookmark management.
GRANT SELECT, DELETE ON public.saved_workers TO authenticated;
GRANT INSERT (customer_id, worker_id) ON public.saved_workers TO authenticated;

-- Memberships: request and read own membership; admin changes use trusted flow.
GRANT SELECT ON public.cooperative_memberships TO authenticated;
GRANT INSERT (worker_id) ON public.cooperative_memberships TO authenticated;

-- Audit logs: admin read only for client roles.
GRANT SELECT ON public.audit_logs TO authenticated;


-- ============================================================
-- 30. PUBLIC DISCOVERY VIEWS
-- ============================================================
-- Views deliberately expose only selected columns. They are owned by the
-- migration/database owner; keep definitions narrow and review ownership.
-- Public users should query these views rather than base tables.

CREATE OR REPLACE VIEW public.public_published_jobs
WITH (security_barrier = true)
AS
SELECT
    j.id,
    j.title,
    j.description,
    j.category_id,
    j.workplace_type,
    j.city,
    j.location_description,
    j.wage_min,
    j.wage_max,
    j.wage_basis,
    j.employment_type,
    j.workers_required,
    j.shift_start,
    j.shift_end,
    j.start_date,
    j.end_date,
    j.application_deadline,
    j.urgent,
    j.created_at,
    j.updated_at
FROM public.jobs j
JOIN public.profiles p ON p.id = j.employer_id
WHERE j.status = 'published'
  AND p.role = 'employer'
  AND p.account_status = 'active';

CREATE OR REPLACE VIEW public.public_job_skills
WITH (security_barrier = true)
AS
SELECT js.job_id, js.skill_id, s.name AS skill_name
FROM public.job_skills js
JOIN public.jobs j ON j.id = js.job_id
JOIN public.profiles p ON p.id = j.employer_id
JOIN public.skills s ON s.id = js.skill_id
WHERE j.status = 'published'
  AND p.role = 'employer'
  AND p.account_status = 'active'
  AND s.active = TRUE;

CREATE OR REPLACE VIEW public.public_reviews
WITH (security_barrier = true)
AS
SELECT
    r.id,
    r.booking_id,
    r.reviewee_id,
    p.display_name AS reviewee_display_name,
    r.rating,
    r.comment,
    r.created_at
FROM public.reviews r
JOIN public.bookings b ON b.id = r.booking_id
JOIN public.profiles p ON p.id = r.reviewee_id
WHERE b.status = 'completed'
  AND p.account_status = 'active';

REVOKE ALL ON public.public_published_jobs FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.public_job_skills FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.public_reviews FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.public_published_jobs TO anon, authenticated;
GRANT SELECT ON public.public_job_skills TO anon, authenticated;
GRANT SELECT ON public.public_reviews TO anon, authenticated;


-- ============================================================
-- 31. TIMESTAMP TRIGGERS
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

REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS jobs_set_updated_at ON public.jobs;
CREATE TRIGGER jobs_set_updated_at
BEFORE UPDATE ON public.jobs
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS applications_set_updated_at ON public.job_applications;
CREATE TRIGGER applications_set_updated_at
BEFORE UPDATE ON public.job_applications
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS bookings_set_updated_at ON public.bookings;
CREATE TRIGGER bookings_set_updated_at
BEFORE UPDATE ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS memberships_set_updated_at ON public.cooperative_memberships;
CREATE TRIGGER memberships_set_updated_at
BEFORE UPDATE ON public.cooperative_memberships
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


-- ============================================================
-- 32. INDEXES
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_jobs_status_city
ON public.jobs(status, city);

CREATE INDEX IF NOT EXISTS idx_jobs_created_at
ON public.jobs(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_jobs_employer
ON public.jobs(employer_id);

CREATE INDEX IF NOT EXISTS idx_job_skills_skill
ON public.job_skills(skill_id);

CREATE INDEX IF NOT EXISTS idx_applications_worker
ON public.job_applications(worker_id);

CREATE INDEX IF NOT EXISTS idx_applications_job_status
ON public.job_applications(job_id, status);

CREATE INDEX IF NOT EXISTS idx_bookings_worker_start
ON public.bookings(worker_id, scheduled_start);

CREATE INDEX IF NOT EXISTS idx_bookings_customer_start
ON public.bookings(customer_id, scheduled_start);

CREATE INDEX IF NOT EXISTS idx_booking_history_booking_created
ON public.booking_status_history(booking_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_payments_payer
ON public.payment_records(payer_id);

CREATE INDEX IF NOT EXISTS idx_payments_worker
ON public.payment_records(worker_id);

CREATE INDEX IF NOT EXISTS idx_reviews_reviewee
ON public.reviews(reviewee_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_complaints_submitter
ON public.complaints(submitted_by, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_certificates_worker_status
ON public.certificates(worker_id, verification_status);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_read
ON public.notifications(recipient_id, read_at);

CREATE INDEX IF NOT EXISTS idx_saved_workers_customer
ON public.saved_workers(customer_id);

CREATE INDEX IF NOT EXISTS idx_memberships_status
ON public.cooperative_memberships(membership_status);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
ON public.audit_logs(created_at DESC);


COMMIT;

/*
  Final deployment checklist:
  - Test as anon, customer, worker, employer, and admin accounts.
  - Verify users cannot alter protected statuses, ownership, payment amounts,
    payment verification, complaint resolution, certificate review, or membership.
  - Configure a trusted backend/RPC for protected state changes.
  - Configure private Supabase Storage policies for certificate/evidence files.
  - Review default privileges and existing grants in the project.
  - A service_role key bypasses RLS; never expose it to browser code.
*/
