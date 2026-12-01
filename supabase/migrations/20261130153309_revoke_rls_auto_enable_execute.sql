-- Narrow remediation for advisor: public.rls_auto_enable() SECURITY DEFINER
-- is an event-trigger helper (ensure_rls / ddl_command_end). EXECUTE via
-- PostgREST is unnecessary; event triggers run as the function owner.
-- Keep the function and event trigger intact; revoke public/API execute only.

REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM anon;
REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM authenticated;

-- Owners/maintainers retain execute for operational use if required.
GRANT EXECUTE ON FUNCTION public.rls_auto_enable() TO postgres;
GRANT EXECUTE ON FUNCTION public.rls_auto_enable() TO supabase_admin;
