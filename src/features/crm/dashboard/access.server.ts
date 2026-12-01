/**
 * Server-only CRM dashboard authorization helper.
 * Active organization is resolved from auth context — never from client input.
 */

import type { ModuleId } from "@/features/auth/types";
import { evaluatePermission } from "@/features/auth/rbac/evaluate";
import { isSupabaseMode } from "@/lib/supabase/mode";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AuthorizationSnapshot } from "@/features/auth/rbac/types";

import { DashboardError } from "./types";

export type DashboardAccessContext = {
  client: SupabaseClient;
  organizationId: string;
  userId: string;
  authorization: AuthorizationSnapshot;
  canViewLeads: boolean;
  canViewCustomers: boolean;
  canViewDeals: boolean;
};

function toDashboardAccessError(
  reason: string | undefined,
): DashboardError {
  switch (reason) {
    case "unauthenticated":
      return new DashboardError(
        "unauthenticated",
        "Sign in to view the CRM dashboard for your organization.",
      );
    case "email_unconfirmed":
      return new DashboardError(
        "email_unconfirmed",
        "Confirm your email before you view the CRM dashboard.",
      );
    case "profile_suspended":
      return new DashboardError(
        "profile_suspended",
        "Suspended profiles cannot view the CRM dashboard.",
      );
    case "no_active_organization":
      return new DashboardError(
        "no_active_organization",
        "Select an active organization to view the CRM dashboard.",
      );
    case "membership_inactive":
    case "organization_inactive":
    case "permission_denied":
    case "platform_admin_not_org_grant":
      return new DashboardError(
        "permission_denied",
        "You do not have permission to view the CRM dashboard in this organization.",
      );
    case "verification_failed":
      return new DashboardError(
        "verification_failed",
        "Unable to verify dashboard permissions for this session.",
      );
    default:
      return new DashboardError(
        "permission_denied",
        "You do not have permission to view the CRM dashboard in this organization.",
      );
  }
}

export function canViewModule(
  authorization: AuthorizationSnapshot,
  moduleId: ModuleId,
): boolean {
  return evaluatePermission(authorization, moduleId, "view").allowed;
}

export async function requireDashboardAccess(): Promise<DashboardAccessContext> {
  if (!isSupabaseMode()) {
    throw new DashboardError(
      "not_supabase_mode",
      "Supabase dashboard operations require YAGLOB_APP_MODE=supabase.",
    );
  }

  const { buildSupabaseAuthContext } =
    await import("@/features/auth/supabase/auth-context.server");
  const { createSupabaseServerClient } = await import("@/lib/supabase/server");

  const ctx = await buildSupabaseAuthContext();
  if (!ctx.user) {
    throw toDashboardAccessError("unauthenticated");
  }

  const decision = evaluatePermission(ctx.authorization, "dashboard", "view");
  if (!decision.allowed) {
    throw toDashboardAccessError(decision.reason);
  }

  const organizationId = ctx.activeOrganizationId;
  if (!organizationId) {
    throw toDashboardAccessError("no_active_organization");
  }

  return {
    client: createSupabaseServerClient(),
    organizationId,
    userId: ctx.user.id,
    authorization: ctx.authorization,
    canViewLeads: canViewModule(ctx.authorization, "leads"),
    canViewCustomers: canViewModule(ctx.authorization, "customers"),
    canViewDeals: canViewModule(ctx.authorization, "deals"),
  };
}
