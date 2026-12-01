/**
 * Server-only deals authorization helper.
 * Active organization is resolved from auth context — never from client input.
 */

import type { ActionId } from "@/features/auth/types";
import { evaluatePermission } from "@/features/auth/rbac/evaluate";
import { isSupabaseMode } from "@/lib/supabase/mode";
import type { SupabaseClient } from "@supabase/supabase-js";

import { DealsError } from "./types";

export type DealsAccessContext = {
  client: SupabaseClient;
  organizationId: string;
  userId: string;
};

function toDealsAccessError(
  reason: string | undefined,
  action: ActionId,
): DealsError {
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
      return new DealsError(
        "unauthenticated",
        `Sign in to ${verb} deals for your organization.`,
      );
    case "email_unconfirmed":
      return new DealsError(
        "email_unconfirmed",
        `Confirm your email before you ${verb} deals.`,
      );
    case "profile_suspended":
      return new DealsError(
        "profile_suspended",
        `Suspended profiles cannot ${verb} deals.`,
      );
    case "no_active_organization":
      return new DealsError(
        "no_active_organization",
        `Select an active organization to ${verb} deals.`,
      );
    case "membership_inactive":
    case "organization_inactive":
    case "permission_denied":
    case "platform_admin_not_org_grant":
      return new DealsError(
        "permission_denied",
        `You do not have permission to ${verb} deals in this organization.`,
      );
    case "verification_failed":
      return new DealsError(
        "verification_failed",
        "Unable to verify deal permissions for this session.",
      );
    default:
      return new DealsError(
        "permission_denied",
        `You do not have permission to ${verb} deals in this organization.`,
      );
  }
}

export async function requireDealsAccess(
  action: ActionId,
): Promise<DealsAccessContext> {
  if (!isSupabaseMode()) {
    throw new DealsError(
      "not_supabase_mode",
      "Supabase deal operations require YAGLOB_APP_MODE=supabase.",
    );
  }

  const { buildSupabaseAuthContext } =
    await import("@/features/auth/supabase/auth-context.server");
  const { createSupabaseServerClient } = await import("@/lib/supabase/server");

  const ctx = await buildSupabaseAuthContext();
  if (!ctx.user) {
    throw toDealsAccessError("unauthenticated", action);
  }

  const decision = evaluatePermission(ctx.authorization, "deals", action);
  if (!decision.allowed) {
    throw toDealsAccessError(decision.reason, action);
  }

  const organizationId = ctx.activeOrganizationId;
  if (!organizationId) {
    throw toDealsAccessError("no_active_organization", action);
  }

  return {
    client: createSupabaseServerClient(),
    organizationId,
    userId: ctx.user.id,
  };
}
