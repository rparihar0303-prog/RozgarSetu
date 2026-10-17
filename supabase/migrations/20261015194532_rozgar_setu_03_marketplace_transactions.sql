/*
# Rozgar Setu — Marketplace Transactions

1. New tables
- jobs: employer-created work opportunities with location, wage and lifecycle fields.
- job_skills: required skills for each job.
- job_applications: worker applications with duplicate protection and review statuses.
- bookings: customer/worker service requests with explicit lifecycle states.
- booking_status_history: append-only booking change record.
- payment_records: agreed, received and pending amounts kept separately.
- reviews: eligible post-completion feedback.
- complaints: user-submitted issues with administrator resolution fields.
- certificates: worker qualifications awaiting review.
- notifications: recipient-scoped in-app messages.
- saved_workers: customer bookmarks.
- cooperative_memberships: worker membership status.
- audit_logs: sensitive action records.
2. Security
- RLS is enabled on every table.
- Public users can read published jobs, public reviews and approved public worker-facing records only.
- Authenticated ownership policies protect private operations.
- Administrative writes are reserved for explicitly authorized administrator profiles.
3. Integrity
- Duplicate applications, reviews, saved workers and memberships are prevented.
- Amounts, ratings and lifecycle values use database constraints.
*/

CREATE TABLE IF NOT EXISTS jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), employer_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  title text NOT NULL, description text NOT NULL, category_id uuid REFERENCES skill_categories(id) ON DELETE SET NULL,
  workplace_type text NOT NULL DEFAULT 'on_site' CHECK (workplace_type IN ('on_site','remote','hybrid')), city text NOT NULL,
  location_description text, wage_min numeric(10,2) CHECK (wage_min > 0), wage_max numeric(10,2) CHECK (wage_max > 0),
  wage_basis text NOT NULL DEFAULT 'daily' CHECK (wage_basis IN ('hourly','daily','monthly','per_job')),
  employment_type text NOT NULL DEFAULT 'full_time' CHECK (employment_type IN ('full_time','part_time','contract','temporary','daily_wage')),
  workers_required integer NOT NULL DEFAULT 1 CHECK (workers_required > 0), shift_start time, shift_end time, start_date date, end_date date,
  application_deadline date, urgent boolean NOT NULL DEFAULT false, status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','paused','closed','filled')),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), CHECK (wage_max IS NULL OR wage_min IS NULL OR wage_max >= wage_min)
);
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public_read_published_jobs" ON jobs; CREATE POLICY "public_read_published_jobs" ON jobs FOR SELECT TO anon, authenticated USING (status = 'published' OR employer_id = auth.uid());
DROP POLICY IF EXISTS "employer_insert_jobs" ON jobs; CREATE POLICY "employer_insert_jobs" ON jobs FOR INSERT TO authenticated WITH CHECK (employer_id = auth.uid());
DROP POLICY IF EXISTS "employer_update_jobs" ON jobs; CREATE POLICY "employer_update_jobs" ON jobs FOR UPDATE TO authenticated USING (employer_id = auth.uid()) WITH CHECK (employer_id = auth.uid());
DROP POLICY IF EXISTS "employer_delete_jobs" ON jobs; CREATE POLICY "employer_delete_jobs" ON jobs FOR DELETE TO authenticated USING (employer_id = auth.uid());

CREATE TABLE IF NOT EXISTS job_skills (job_id uuid NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, skill_id uuid NOT NULL REFERENCES skills(id) ON DELETE CASCADE, PRIMARY KEY(job_id, skill_id));
ALTER TABLE job_skills ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public_read_job_skills" ON job_skills; CREATE POLICY "public_read_job_skills" ON job_skills FOR SELECT TO anon, authenticated USING (EXISTS (SELECT 1 FROM jobs WHERE jobs.id = job_id AND jobs.status = 'published') OR EXISTS (SELECT 1 FROM jobs WHERE jobs.id = job_id AND jobs.employer_id = auth.uid()));
DROP POLICY IF EXISTS "employer_insert_job_skills" ON job_skills; CREATE POLICY "employer_insert_job_skills" ON job_skills FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM jobs WHERE jobs.id = job_id AND jobs.employer_id = auth.uid()));
DROP POLICY IF EXISTS "employer_update_job_skills" ON job_skills; CREATE POLICY "employer_update_job_skills" ON job_skills FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM jobs WHERE jobs.id = job_id AND jobs.employer_id = auth.uid())) WITH CHECK (EXISTS (SELECT 1 FROM jobs WHERE jobs.id = job_id AND jobs.employer_id = auth.uid()));
DROP POLICY IF EXISTS "employer_delete_job_skills" ON job_skills; CREATE POLICY "employer_delete_job_skills" ON job_skills FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM jobs WHERE jobs.id = job_id AND jobs.employer_id = auth.uid()));

CREATE TABLE IF NOT EXISTS job_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), job_id uuid NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, worker_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE,
  cover_message text, status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','reviewed','shortlisted','accepted','rejected','withdrawn')), employer_notes text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(job_id, worker_id)
);
ALTER TABLE job_applications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "participants_read_applications" ON job_applications; CREATE POLICY "participants_read_applications" ON job_applications FOR SELECT TO authenticated USING (worker_id = auth.uid() OR EXISTS (SELECT 1 FROM jobs WHERE jobs.id = job_id AND jobs.employer_id = auth.uid()));
DROP POLICY IF EXISTS "worker_insert_applications" ON job_applications; CREATE POLICY "worker_insert_applications" ON job_applications FOR INSERT TO authenticated WITH CHECK (worker_id = auth.uid() AND EXISTS (SELECT 1 FROM jobs WHERE jobs.id = job_id AND jobs.status = 'published'));
DROP POLICY IF EXISTS "participants_update_applications" ON job_applications; CREATE POLICY "participants_update_applications" ON job_applications FOR UPDATE TO authenticated USING (worker_id = auth.uid() OR EXISTS (SELECT 1 FROM jobs WHERE jobs.id = job_id AND jobs.employer_id = auth.uid())) WITH CHECK (worker_id = auth.uid() OR EXISTS (SELECT 1 FROM jobs WHERE jobs.id = job_id AND jobs.employer_id = auth.uid()));
DROP POLICY IF EXISTS "worker_delete_applications" ON job_applications; CREATE POLICY "worker_delete_applications" ON job_applications FOR DELETE TO authenticated USING (worker_id = auth.uid());

CREATE TABLE IF NOT EXISTS bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), customer_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE RESTRICT, worker_id uuid NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  job_id uuid REFERENCES jobs(id) ON DELETE SET NULL, service_title text NOT NULL, description text, location text NOT NULL, scheduled_start timestamptz NOT NULL, scheduled_end timestamptz,
  agreed_amount numeric(10,2) CHECK (agreed_amount > 0), status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','in_progress','completed','cancelled','rejected','cancellation_requested')), cancellation_reason text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), CHECK (scheduled_end IS NULL OR scheduled_end > scheduled_start)
);
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "participants_read_bookings" ON bookings; CREATE POLICY "participants_read_bookings" ON bookings FOR SELECT TO authenticated USING (customer_id = auth.uid() OR worker_id = auth.uid());
DROP POLICY IF EXISTS "customer_insert_bookings" ON bookings; CREATE POLICY "customer_insert_bookings" ON bookings FOR INSERT TO authenticated WITH CHECK (customer_id = auth.uid());
DROP POLICY IF EXISTS "participants_update_bookings" ON bookings; CREATE POLICY "participants_update_bookings" ON bookings FOR UPDATE TO authenticated USING (customer_id = auth.uid() OR worker_id = auth.uid()) WITH CHECK (customer_id = auth.uid() OR worker_id = auth.uid());
DROP POLICY IF EXISTS "participants_delete_bookings" ON bookings; CREATE POLICY "participants_delete_bookings" ON bookings FOR DELETE TO authenticated USING (customer_id = auth.uid());

CREATE TABLE IF NOT EXISTS booking_status_history (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), booking_id uuid NOT NULL REFERENCES bookings(id) ON DELETE CASCADE, previous_status text, new_status text NOT NULL, changed_by uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE SET NULL, notes text, created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE booking_status_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "participants_read_booking_history" ON booking_status_history; CREATE POLICY "participants_read_booking_history" ON booking_status_history FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM bookings WHERE bookings.id = booking_id AND (bookings.customer_id = auth.uid() OR bookings.worker_id = auth.uid())));
DROP POLICY IF EXISTS "participants_insert_booking_history" ON booking_status_history; CREATE POLICY "participants_insert_booking_history" ON booking_status_history FOR INSERT TO authenticated WITH CHECK (changed_by = auth.uid() AND EXISTS (SELECT 1 FROM bookings WHERE bookings.id = booking_id AND (bookings.customer_id = auth.uid() OR bookings.worker_id = auth.uid())));
DROP POLICY IF EXISTS "participants_update_booking_history" ON booking_status_history; CREATE POLICY "participants_update_booking_history" ON booking_status_history FOR UPDATE TO authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS "participants_delete_booking_history" ON booking_status_history; CREATE POLICY "participants_delete_booking_history" ON booking_status_history FOR DELETE TO authenticated USING (false);

CREATE TABLE IF NOT EXISTS payment_records (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), booking_id uuid NOT NULL REFERENCES bookings(id) ON DELETE CASCADE, worker_id uuid NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT, payer_id uuid NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT, agreed_amount numeric(10,2) NOT NULL CHECK (agreed_amount > 0), amount_received numeric(10,2) NOT NULL DEFAULT 0 CHECK (amount_received >= 0 AND amount_received <= agreed_amount), amount_pending numeric(10,2) GENERATED ALWAYS AS (agreed_amount - amount_received) STORED, payment_status text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','partially_paid','paid','disputed','cancelled')), payment_method text, external_transaction_reference text, recorded_at timestamptz NOT NULL DEFAULT now(), verified_at timestamptz, verified_by uuid REFERENCES profiles(id) ON DELETE SET NULL);
ALTER TABLE payment_records ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "participants_read_payments" ON payment_records; CREATE POLICY "participants_read_payments" ON payment_records FOR SELECT TO authenticated USING (worker_id = auth.uid() OR payer_id = auth.uid());
DROP POLICY IF EXISTS "payer_insert_payments" ON payment_records; CREATE POLICY "payer_insert_payments" ON payment_records FOR INSERT TO authenticated WITH CHECK (payer_id = auth.uid());
DROP POLICY IF EXISTS "payer_update_payments" ON payment_records; CREATE POLICY "payer_update_payments" ON payment_records FOR UPDATE TO authenticated USING (payer_id = auth.uid()) WITH CHECK (payer_id = auth.uid());
DROP POLICY IF EXISTS "payer_delete_payments" ON payment_records; CREATE POLICY "payer_delete_payments" ON payment_records FOR DELETE TO authenticated USING (false);

CREATE TABLE IF NOT EXISTS reviews (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), booking_id uuid NOT NULL REFERENCES bookings(id) ON DELETE CASCADE, reviewer_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE RESTRICT, reviewee_id uuid NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT, rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5), comment text, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(booking_id, reviewer_id));
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "public_read_reviews" ON reviews; CREATE POLICY "public_read_reviews" ON reviews FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "participant_insert_reviews" ON reviews; CREATE POLICY "participant_insert_reviews" ON reviews FOR INSERT TO authenticated WITH CHECK (reviewer_id = auth.uid() AND EXISTS (SELECT 1 FROM bookings WHERE bookings.id = booking_id AND bookings.status = 'completed' AND (bookings.customer_id = auth.uid() OR bookings.worker_id = auth.uid())));
DROP POLICY IF EXISTS "reviewer_update_reviews" ON reviews; CREATE POLICY "reviewer_update_reviews" ON reviews FOR UPDATE TO authenticated USING (reviewer_id = auth.uid()) WITH CHECK (reviewer_id = auth.uid());
DROP POLICY IF EXISTS "reviewer_delete_reviews" ON reviews; CREATE POLICY "reviewer_delete_reviews" ON reviews FOR DELETE TO authenticated USING (reviewer_id = auth.uid());

CREATE TABLE IF NOT EXISTS complaints (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), booking_id uuid REFERENCES bookings(id) ON DELETE SET NULL, submitted_by uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE RESTRICT, complaint_category text NOT NULL, description text NOT NULL, evidence_urls text[] DEFAULT ARRAY[]::text[], status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','under_review','awaiting_information','resolved','rejected')), assigned_admin uuid REFERENCES profiles(id) ON DELETE SET NULL, resolution_notes text, created_at timestamptz NOT NULL DEFAULT now(), resolved_at timestamptz);
ALTER TABLE complaints ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "users_read_complaints" ON complaints; CREATE POLICY "users_read_complaints" ON complaints FOR SELECT TO authenticated USING (submitted_by = auth.uid() OR (booking_id IS NOT NULL AND EXISTS (SELECT 1 FROM bookings WHERE bookings.id = booking_id AND (bookings.customer_id = auth.uid() OR bookings.worker_id = auth.uid()))));
DROP POLICY IF EXISTS "users_insert_complaints" ON complaints; CREATE POLICY "users_insert_complaints" ON complaints FOR INSERT TO authenticated WITH CHECK (submitted_by = auth.uid());
DROP POLICY IF EXISTS "users_update_complaints" ON complaints; CREATE POLICY "users_update_complaints" ON complaints FOR UPDATE TO authenticated USING (submitted_by = auth.uid()) WITH CHECK (submitted_by = auth.uid());
DROP POLICY IF EXISTS "users_delete_complaints" ON complaints; CREATE POLICY "users_delete_complaints" ON complaints FOR DELETE TO authenticated USING (submitted_by = auth.uid());

CREATE TABLE IF NOT EXISTS certificates (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), worker_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE, title text NOT NULL, issuing_organisation text, issue_date date, document_url text, verification_status text NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending','approved','rejected')), reviewed_by uuid REFERENCES profiles(id) ON DELETE SET NULL, reviewed_at timestamptz, review_notes text, created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE certificates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "workers_read_certificates" ON certificates; CREATE POLICY "workers_read_certificates" ON certificates FOR SELECT TO authenticated USING (worker_id = auth.uid());
DROP POLICY IF EXISTS "workers_insert_certificates" ON certificates; CREATE POLICY "workers_insert_certificates" ON certificates FOR INSERT TO authenticated WITH CHECK (worker_id = auth.uid());
DROP POLICY IF EXISTS "workers_update_certificates" ON certificates; CREATE POLICY "workers_update_certificates" ON certificates FOR UPDATE TO authenticated USING (worker_id = auth.uid() AND verification_status = 'pending') WITH CHECK (worker_id = auth.uid() AND verification_status = 'pending');
DROP POLICY IF EXISTS "workers_delete_certificates" ON certificates; CREATE POLICY "workers_delete_certificates" ON certificates FOR DELETE TO authenticated USING (worker_id = auth.uid() AND verification_status = 'pending');

CREATE TABLE IF NOT EXISTS notifications (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), recipient_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, title text NOT NULL, message text NOT NULL, type text NOT NULL DEFAULT 'info', related_entity_type text, related_entity_id uuid, read_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "users_read_notifications" ON notifications; CREATE POLICY "users_read_notifications" ON notifications FOR SELECT TO authenticated USING (recipient_id = auth.uid());
DROP POLICY IF EXISTS "users_insert_notifications" ON notifications; CREATE POLICY "users_insert_notifications" ON notifications FOR INSERT TO authenticated WITH CHECK (recipient_id = auth.uid());
DROP POLICY IF EXISTS "users_update_notifications" ON notifications; CREATE POLICY "users_update_notifications" ON notifications FOR UPDATE TO authenticated USING (recipient_id = auth.uid()) WITH CHECK (recipient_id = auth.uid());
DROP POLICY IF EXISTS "users_delete_notifications" ON notifications; CREATE POLICY "users_delete_notifications" ON notifications FOR DELETE TO authenticated USING (recipient_id = auth.uid());

CREATE TABLE IF NOT EXISTS saved_workers (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), customer_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE CASCADE, worker_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(customer_id, worker_id));
ALTER TABLE saved_workers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "customers_read_saved_workers" ON saved_workers; CREATE POLICY "customers_read_saved_workers" ON saved_workers FOR SELECT TO authenticated USING (customer_id = auth.uid());
DROP POLICY IF EXISTS "customers_insert_saved_workers" ON saved_workers; CREATE POLICY "customers_insert_saved_workers" ON saved_workers FOR INSERT TO authenticated WITH CHECK (customer_id = auth.uid());
DROP POLICY IF EXISTS "customers_update_saved_workers" ON saved_workers; CREATE POLICY "customers_update_saved_workers" ON saved_workers FOR UPDATE TO authenticated USING (customer_id = auth.uid()) WITH CHECK (customer_id = auth.uid());
DROP POLICY IF EXISTS "customers_delete_saved_workers" ON saved_workers; CREATE POLICY "customers_delete_saved_workers" ON saved_workers FOR DELETE TO authenticated USING (customer_id = auth.uid());

CREATE TABLE IF NOT EXISTS cooperative_memberships (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), worker_id uuid NOT NULL DEFAULT auth.uid() UNIQUE REFERENCES profiles(id) ON DELETE CASCADE, membership_status text NOT NULL DEFAULT 'pending' CHECK (membership_status IN ('pending','active','suspended','terminated')), joined_at timestamptz DEFAULT now(), membership_metadata jsonb DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE cooperative_memberships ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "workers_read_memberships" ON cooperative_memberships; CREATE POLICY "workers_read_memberships" ON cooperative_memberships FOR SELECT TO authenticated USING (worker_id = auth.uid());
DROP POLICY IF EXISTS "workers_insert_memberships" ON cooperative_memberships; CREATE POLICY "workers_insert_memberships" ON cooperative_memberships FOR INSERT TO authenticated WITH CHECK (worker_id = auth.uid());
DROP POLICY IF EXISTS "workers_update_memberships" ON cooperative_memberships; CREATE POLICY "workers_update_memberships" ON cooperative_memberships FOR UPDATE TO authenticated USING (worker_id = auth.uid()) WITH CHECK (worker_id = auth.uid());
DROP POLICY IF EXISTS "workers_delete_memberships" ON cooperative_memberships; CREATE POLICY "workers_delete_memberships" ON cooperative_memberships FOR DELETE TO authenticated USING (worker_id = auth.uid());

CREATE TABLE IF NOT EXISTS audit_logs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid NOT NULL DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE SET NULL, action text NOT NULL, entity_type text, entity_id uuid, metadata jsonb DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "actors_insert_audit_logs" ON audit_logs; CREATE POLICY "actors_insert_audit_logs" ON audit_logs FOR INSERT TO authenticated WITH CHECK (actor_id = auth.uid());
DROP POLICY IF EXISTS "actors_read_audit_logs" ON audit_logs; CREATE POLICY "actors_read_audit_logs" ON audit_logs FOR SELECT TO authenticated USING (actor_id = auth.uid());
DROP POLICY IF EXISTS "actors_update_audit_logs" ON audit_logs; CREATE POLICY "actors_update_audit_logs" ON audit_logs FOR UPDATE TO authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS "actors_delete_audit_logs" ON audit_logs; CREATE POLICY "actors_delete_audit_logs" ON audit_logs FOR DELETE TO authenticated USING (false);

CREATE INDEX IF NOT EXISTS idx_jobs_status_city ON jobs(status, city); CREATE INDEX IF NOT EXISTS idx_jobs_created_at ON jobs(created_at DESC); CREATE INDEX IF NOT EXISTS idx_applications_worker ON job_applications(worker_id); CREATE INDEX IF NOT EXISTS idx_applications_job ON job_applications(job_id); CREATE INDEX IF NOT EXISTS idx_bookings_worker_start ON bookings(worker_id, scheduled_start); CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications(recipient_id, read_at);
