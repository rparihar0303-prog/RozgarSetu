/*
  Public worker details for the worker profile page.

  Exposes only worker experience/wage fields and active skill names for
  active worker profiles. Base-table RLS and private profile columns remain
  unchanged.
*/

BEGIN;

DROP VIEW IF EXISTS public.public_worker_profiles;
CREATE VIEW public.public_worker_profiles
WITH (security_barrier = true)
AS
SELECT
    p.id,
    p.display_name,
    p.avatar_url,
    p.city,
    p.area,
    p.bio,
    p.created_at,
    wp.experience_years,
    wp.expected_wage,
    wp.wage_basis
FROM public.profiles AS p
LEFT JOIN public.worker_profiles AS wp
    ON wp.user_id = p.id
WHERE p.role = 'worker'
  AND p.account_status = 'active';

DROP VIEW IF EXISTS public.public_worker_skills;
CREATE VIEW public.public_worker_skills
WITH (security_barrier = true)
AS
SELECT
    ws.worker_id,
    ws.skill_id,
    s.name AS skill_name,
    ws.experience_years
FROM public.worker_skills AS ws
JOIN public.skills AS s
    ON s.id = ws.skill_id
JOIN public.profiles AS p
    ON p.id = ws.worker_id
WHERE p.role = 'worker'
  AND p.account_status = 'active'
  AND s.active = TRUE;

REVOKE ALL ON public.public_worker_profiles FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.public_worker_skills FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.public_worker_profiles TO anon, authenticated;
GRANT SELECT ON public.public_worker_skills TO anon, authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
