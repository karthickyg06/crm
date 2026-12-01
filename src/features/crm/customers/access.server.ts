/**
 * Server-only customers authorization helper.
 * Active organization is resolved from auth context — never from client input.
 */

import type { ActionId } from "@/features/auth/types";
import { evaluatePermission } from "@/features/auth/rbac/evaluate";
import { isSupabaseMode } from "@/lib/supabase/mode";
import type { SupabaseClient } from "@supabase/supabase-js";

import { CustomersError } from "./types";

export type CustomersAccessContext = {
  client: SupabaseClient;
  organizationId: string;
  userId: string;
};

function toCustomersAccessError(
  reason: string | undefined,
  action: ActionId,
): CustomersError {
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
      return new CustomersError(
        "unauthenticated",
        `Sign in to ${verb} customers for your organization.`,
      );
    case "email_unconfirmed":
      return new CustomersError(
        "email_unconfirmed",
        `Confirm your email before you ${verb} customers.`,
      );
    case "profile_suspended":
      return new CustomersError(
        "profile_suspended",
        `Suspended profiles cannot ${verb} customers.`,
      );
    case "no_active_organization":
      return new CustomersError(
        "no_active_organization",
        `Select an active organization to ${verb} customers.`,
      );
    case "membership_inactive":
    case "organization_inactive":
    case "permission_denied":
    case "platform_admin_not_org_grant":
      return new CustomersError(
        "permission_denied",
        `You do not have permission to ${verb} customers in this organization.`,
      );
    case "verification_failed":
      return new CustomersError(
        "verification_failed",
        "Unable to verify customer permissions for this session.",
      );
    default:
      return new CustomersError(
        "permission_denied",
        `You do not have permission to ${verb} customers in this organization.`,
      );
  }
}

export async function requireCustomersAccess(
  action: ActionId,
): Promise<CustomersAccessContext> {
  if (!isSupabaseMode()) {
    throw new CustomersError(
      "not_supabase_mode",
      "Supabase customer operations require YAGLOB_APP_MODE=supabase.",
    );
  }

  const { buildSupabaseAuthContext } =
    await import("@/features/auth/supabase/auth-context.server");
  const { createSupabaseServerClient } = await import("@/lib/supabase/server");

  const ctx = await buildSupabaseAuthContext();
  if (!ctx.user) {
    throw toCustomersAccessError("unauthenticated", action);
  }

  const decision = evaluatePermission(ctx.authorization, "customers", action);
  if (!decision.allowed) {
    throw toCustomersAccessError(decision.reason, action);
  }

  const organizationId = ctx.activeOrganizationId;
  if (!organizationId) {
    throw toCustomersAccessError("no_active_organization", action);
  }

  return {
    client: createSupabaseServerClient(),
    organizationId,
    userId: ctx.user.id,
  };
}
