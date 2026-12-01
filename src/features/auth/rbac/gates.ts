/**
 * CRM/ERP business routes stay locked until:
 * 1) live authentication tests pass,
 * 2) Phase 6 schema/import is approved and verified, and
 * 3) modules read/write Supabase (not demo localStorage) in supabase mode.
 *
 * Authorization infrastructure still evaluates permissions fail-closed.
 */
export const CRM_BUSINESS_ROUTES_ENABLED = false;

export const MODULES_LOCKED_REASON = "modules-locked" as const;
export const AUTHZ_DENIED_REASON = "authz-denied" as const;
