-- Phase 4: expose app tenancy RPCs via public wrappers for PostgREST.
-- Wrappers are INVOKER; underlying app.* functions remain SECURITY DEFINER.

CREATE OR REPLACE FUNCTION public.provision_organization(
  p_name text,
  p_slug text,
  p_industry text DEFAULT NULL
)
RETURNS public.organizations
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  SELECT * FROM app.provision_organization(p_name, p_slug, p_industry);
$$;

CREATE OR REPLACE FUNCTION public.create_invitation(
  p_organization_id uuid,
  p_email text,
  p_role_key text,
  p_expires_in_hours integer DEFAULT 72
)
RETURNS TABLE (
  invitation_id uuid,
  token text,
  expires_at timestamptz
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  SELECT * FROM app.create_invitation(p_organization_id, p_email, p_role_key, p_expires_in_hours);
$$;

CREATE OR REPLACE FUNCTION public.accept_invitation(
  p_token text
)
RETURNS uuid
LANGUAGE sql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  SELECT app.accept_invitation(p_token);
$$;

REVOKE ALL ON FUNCTION public.provision_organization(text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_invitation(uuid, text, text, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.accept_invitation(text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.provision_organization(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_invitation(uuid, text, text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_invitation(text) TO authenticated;
