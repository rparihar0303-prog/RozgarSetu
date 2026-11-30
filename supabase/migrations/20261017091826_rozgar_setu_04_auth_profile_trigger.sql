/*
  Rozgar Setu — Secure Authentication Profile Bootstrap
  Supabase migration

  Purpose:
  - Create one public.profiles row after a new auth.users row is inserted.
  - Accept only worker, customer, or employer from user signup metadata.
  - Default invalid/missing roles to customer.
  - Never allow public signup metadata to create an administrator.
  - Use a fixed, empty search_path and schema-qualified object names.

  Assumptions:
  - public.profiles has at least: id, role, display_name.
  - public.profiles.id references auth.users.id (or is otherwise compatible).
  - public.profiles.role accepts 'worker', 'customer', 'employer', and 'admin'.
    Adjust the allowed values only if your existing schema uses different names.

  Apply in Supabase SQL Editor as a database owner.
*/

BEGIN;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    requested_role text;
    requested_name text;
    fallback_name text;
BEGIN
    requested_role := CASE
        WHEN NEW.raw_user_meta_data ->> 'role' IN ('worker', 'customer', 'employer')
            THEN NEW.raw_user_meta_data ->> 'role'
        ELSE 'customer'
    END;

    requested_name := NULLIF(
        pg_catalog.btrim(
            COALESCE(NEW.raw_user_meta_data ->> 'display_name', '')
        ),
        ''
    );

    fallback_name := NULLIF(
        pg_catalog.split_part(
            COALESCE(NEW.email, ''),
            '@',
            1
        ),
        ''
    );

    INSERT INTO public.profiles (id, role, display_name)
    VALUES (
        NEW.id,
        requested_role,
        COALESCE(
            requested_name,
            fallback_name,
            'Rozgar Setu member'
        )
    )
    ON CONFLICT (id) DO NOTHING;

    RETURN NEW;
END;
$function$;

-- The trigger invokes this function; ordinary API roles should not call it directly.
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM anon;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();

COMMIT;

/*
  Post-migration checks:
  1. Register a new account with role='worker'; confirm a worker profile is created.
  2. Register with role='admin'; confirm the created profile role is 'customer'.
  3. Register with no role or an invalid role; confirm role defaults to 'customer'.
  4. Confirm existing users are unchanged.
  5. Confirm the profile table's RLS and grants prevent users from changing their
     own role or privileged account-status fields.

  Existing users with missing profiles need a separate, carefully reviewed
  backfill migration. Do not blindly update existing roles as part of this trigger.
*/
