import { createServerFn } from "@tanstack/react-start";

import type { ActionId, ModuleId } from "../types";
import { CRM_BUSINESS_ROUTES_ENABLED } from "./gates";
import { canInviteRoleKey, evaluatePermission } from "./evaluate";
import type { AuthorizationDecision } from "./types";

export const authorizeModuleAction = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (
      typeof input !== "object" ||
      input === null ||
      typeof (input as { moduleId?: unknown }).moduleId !== "string" ||
      typeof (input as { action?: unknown }).action !== "string"
    ) {
      throw new Error("moduleId and action are required.");
    }
    return input as { moduleId: ModuleId; action: ActionId };
  })
  .handler(async ({ data }): Promise<AuthorizationDecision> => {
    const { buildSupabaseAuthContext } =
      await import("../supabase/auth-context.server");
    const ctx = await buildSupabaseAuthContext();
    const decision = evaluatePermission(
      ctx.authorization,
      data.moduleId,
      data.action,
    );
    if (!decision.allowed) return decision;
    if (!CRM_BUSINESS_ROUTES_ENABLED) {
      return {
        allowed: false,
        reason: "modules_locked",
        moduleId: data.moduleId,
        action: data.action,
      };
    }
    return decision;
  });

export const authorizeInvitationRole = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (
      typeof input !== "object" ||
      input === null ||
      typeof (input as { roleKey?: unknown }).roleKey !== "string"
    ) {
      throw new Error("roleKey is required.");
    }
    return input as { roleKey: string };
  })
  .handler(async ({ data }): Promise<AuthorizationDecision> => {
    const { buildSupabaseAuthContext } =
      await import("../supabase/auth-context.server");
    const ctx = await buildSupabaseAuthContext();
    return canInviteRoleKey(ctx.authorization, data.roleKey);
  });
