/*
# Rozgar Setu — Authentication profile bootstrap

1. New database function
- `handle_new_user`: creates one public profile whenever Supabase Authentication creates a user.
- Reads display name and role from signup metadata.
- Restricts public metadata roles to worker, customer, or employer; administrator profiles must be created separately by an authorized operator.

2. Modified authentication flow
- Adds an `AFTER INSERT` trigger on `auth.users` so registration always has a matching `profiles` row.
- Uses an idempotent insert to avoid duplicate profile errors when a profile already exists.

3. Security
- The function runs with controlled definer privileges only for the bootstrap insert.
- The function fixes the search path to trusted schemas.
- No administrator role can be created through public signup metadata.

4. Important notes
- Existing users are not changed by this migration.
- The frontend remains responsible for collecting and validating profile details after signup.
*/

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  requested_role text;
  requested_name text;
BEGIN
  requested_role := CASE
    WHEN NEW.raw_user_meta_data ->> 'role' IN ('worker', 'customer', 'employer')
      THEN NEW.raw_user_meta_data ->> 'role'
    ELSE 'customer'
  END;

  requested_name := NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'display_name', '')), '');

  INSERT INTO public.profiles (id, role, display_name)
  VALUES (NEW.id, requested_role, COALESCE(requested_name, split_part(COALESCE(NEW.email, 'Rozgar Setu member'), '@', 1)))
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
