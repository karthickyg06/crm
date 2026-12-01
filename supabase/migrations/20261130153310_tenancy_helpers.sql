-- Shared schema + non-table helpers for multi-tenant isolation.

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE SCHEMA IF NOT EXISTS app;
REVOKE ALL ON SCHEMA app FROM PUBLIC;
GRANT USAGE ON SCHEMA app TO authenticated;
GRANT USAGE ON SCHEMA app TO service_role;

CREATE OR REPLACE FUNCTION app.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION app.current_profile_id()
RETURNS uuid
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT auth.uid();
$$;

CREATE OR REPLACE FUNCTION app.hash_invitation_token(p_token text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public, extensions, pg_temp
AS $$
  SELECT encode(extensions.digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex');
$$;

REVOKE ALL ON FUNCTION app.set_updated_at() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.current_profile_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION app.hash_invitation_token(text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION app.current_profile_id() TO authenticated;
