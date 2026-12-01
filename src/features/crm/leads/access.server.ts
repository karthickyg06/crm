/**
 * Server-only leads authorization helper.
 * Active organization is resolved from auth context — never from client input.
 */

import type { ActionId } from "@/features/auth/types";
import { evaluatePermission } from "@/features/auth/rbac/evaluate";
import { isSupabaseMode } from "@/lib/supabase/mode";
import type { SupabaseClient } from "@supabase/supabase-js";

import { LeadsError } from "./types";

export type LeadsAccessContext = {
  client: SupabaseClient;
  organizationId: string;
  userId: string;
};

function toLeadsAccessError(
  reason: string | undefined,
  action: ActionId,
): LeadsError {
  const verb =
    action === "view"
      ? "view"
      : action === "create"
        ? "create"
        : action === "edit"
          ? "edit"
          : action === "delete"
            ? "delete"
            : "access";

  switch (reason) {
    case "unauthenticated":
      return new LeadsError(
        "unauthenticated",
        `Sign in to ${verb} leads for your organization.`,
      );
    case "email_unconfirmed":
      return new LeadsError(
        "email_unconfirmed",
        `Confirm your email before you ${verb} leads.`,
      );
    case "profile_suspended":
      return new LeadsError(
        "profile_suspended",
        `Suspended profiles cannot ${verb} leads.`,
      );
    case "no_active_organization":
      return new LeadsError(
        "no_active_organization",
        `Select an active organization to ${verb} leads.`,
      );
    case "membership_inactive":
    case "organization_inactive":
    case "permission_denied":
    case "platform_admin_not_org_grant":
      return new LeadsError(
        "permission_denied",
        `You do not have permission to ${verb} leads in this organization.`,
      );
    case "verification_failed":
      return new LeadsError(
        "verification_failed",
        "Unable to verify lead permissions for this session.",
      );
    default:
      return new LeadsError(
        "permission_denied",
        `You do not have permission to ${verb} leads in this organization.`,
      );
  }
}

export async function requireLeadsAccess(
  action: ActionId,
): Promise<LeadsAccessContext> {
  if (!isSupabaseMode()) {
    throw new LeadsError(
      "not_supabase_mode",
      "Supabase lead operations require YAGLOB_APP_MODE=supabase.",
    );
  }

  const { buildSupabaseAuthContext } =
    await import("@/features/auth/supabase/auth-context.server");
  const { createSupabaseServerClient } = await import("@/lib/supabase/server");

  const ctx = await buildSupabaseAuthContext();
  if (!ctx.user) {
    throw toLeadsAccessError("unauthenticated", action);
  }

  const decision = evaluatePermission(ctx.authorization, "leads", action);
  if (!decision.allowed) {
    throw toLeadsAccessError(decision.reason, action);
  }

  const organizationId = ctx.activeOrganizationId;
  if (!organizationId) {
    throw toLeadsAccessError("no_active_organization", action);
  }

  return {
    client: createSupabaseServerClient(),
    organizationId,
    userId: ctx.user.id,
  };
}
