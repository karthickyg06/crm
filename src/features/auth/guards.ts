import { redirect } from "@tanstack/react-router";

import { assertSupabaseModeConfig } from "@/lib/supabase/env";
import { isSupabaseMode } from "@/lib/supabase/mode";

import {
  ensureAuthBootstrapped,
  firstAuthorizedPath,
  getCurrentUser,
  userCan,
} from "./authStore";
import { pathToModuleId } from "./permissions";
import {
  CRM_BUSINESS_ROUTES_ENABLED,
  MODULES_LOCKED_REASON,
} from "./rbac/gates";
import { evaluatePermission } from "./rbac/evaluate";
import { getSupabaseAuthContext } from "./supabase/server-auth";
import { WORKSPACE_PATH } from "./supabase/types";
import type { ActionId, AuthUser, ModuleId, ModulePermission } from "./types";

function assertSupabaseModeFoundation() {
  if (!isSupabaseMode()) return;
  assertSupabaseModeConfig();
}

function toCompatUser(
  user: { id: string; name: string; email: string },
  permissions: ModulePermission[],
): AuthUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: "",
    department: "",
    designation: "",
    roleId: "employee",
    status: "Active",
    permissions,
    password: {
      algo: "PBKDF2-SHA-256",
      iterations: 0,
      salt: "",
      hash: "",
    },
    createdAt: new Date().toISOString(),
  };
}

export async function requireAuthSession() {
  assertSupabaseModeFoundation();
  if (isSupabaseMode()) {
    const ctx = await getSupabaseAuthContext();
    if (!ctx.user) {
      throw redirect({
        to: "/login",
        search: { reason: "auth-required" },
      });
    }
    if (!ctx.user.emailConfirmed) {
      throw redirect({
        to: "/login",
        search: { reason: "verify-email" },
      });
    }
    if (
      ctx.authorization.profileStatus &&
      ctx.authorization.profileStatus !== "active"
    ) {
      throw redirect({
        to: "/login",
        search: { reason: "profile-suspended" },
      });
    }
    return toCompatUser(ctx.user, ctx.permissions);
  }
  await ensureAuthBootstrapped();
  const user = getCurrentUser();
  if (!user) {
    throw redirect({ to: "/login", search: {} });
  }
  return user;
}

/** Authenticated workspace access with authorization snapshot. */
export async function requireSupabaseWorkspace() {
  assertSupabaseModeFoundation();
  if (!isSupabaseMode()) {
    throw redirect({ to: "/login", search: {} });
  }
  const ctx = await getSupabaseAuthContext();
  if (!ctx.user) {
    throw redirect({
      to: "/login",
      search: { reason: "auth-required" },
    });
  }
  if (!ctx.user.emailConfirmed) {
    throw redirect({
      to: "/login",
      search: { reason: "verify-email" },
    });
  }
  if (
    ctx.authorization.profileStatus &&
    ctx.authorization.profileStatus !== "active"
  ) {
    throw redirect({
      to: "/login",
      search: { reason: "profile-suspended" },
    });
  }
  return ctx;
}

export async function requireGuest() {
  assertSupabaseModeFoundation();
  if (isSupabaseMode()) {
    const ctx = await getSupabaseAuthContext();
    if (
      ctx.user?.emailConfirmed &&
      (!ctx.authorization.profileStatus ||
        ctx.authorization.profileStatus === "active")
    ) {
      throw redirect({ to: WORKSPACE_PATH });
    }
    return;
  }
  await ensureAuthBootstrapped();
  const user = getCurrentUser();
  if (user) {
    throw redirect({ to: firstAuthorizedPath(user) });
  }
}

/**
 * Direct URL / module protection.
 * Supabase mode: fail-closed RBAC, then keep CRM/ERP locked until live auth
 * verification and module migration complete.
 */
export async function requireModuleAccess(
  moduleId: ModuleId,
  action: ActionId = "view",
) {
  if (isSupabaseMode()) {
    const ctx = await requireSupabaseWorkspace();
    const decision = evaluatePermission(ctx.authorization, moduleId, action);
    if (!decision.allowed) {
      if (
        decision.reason === "unauthenticated" ||
        decision.reason === "email_unconfirmed" ||
        decision.reason === "profile_suspended"
      ) {
        throw redirect({
          to: "/login",
          search: { reason: decision.reason },
        });
      }
      throw redirect({
        to: WORKSPACE_PATH,
        search: { reason: "authz-denied", module: moduleId },
      });
    }
    if (!CRM_BUSINESS_ROUTES_ENABLED) {
      throw redirect({
        to: WORKSPACE_PATH,
        search: { reason: MODULES_LOCKED_REASON, module: moduleId },
      });
    }
    return toCompatUser(ctx.user!, ctx.permissions);
  }

  const user = await requireAuthSession();
  if (!userCan(user, moduleId, action)) {
    throw redirect({
      to: "/access-denied",
      search: { module: moduleId },
    });
  }
  return user;
}

export async function requirePathAccess(pathname: string) {
  const moduleId = pathToModuleId(pathname);
  if (!moduleId) {
    return requireAuthSession();
  }
  return requireModuleAccess(moduleId, "view");
}

/** Server-side helper for secure server functions (no redirect). */
export async function assertOrgPermission(
  moduleId: ModuleId,
  action: ActionId,
) {
  if (!isSupabaseMode()) {
    const user = await requireAuthSession();
    if (!userCan(user, moduleId, action)) {
      throw new Error("Permission denied.");
    }
    return user;
  }
  const ctx = await getSupabaseAuthContext();
  const decision = evaluatePermission(ctx.authorization, moduleId, action);
  if (!decision.allowed) {
    throw new Error(`Authorization failed: ${decision.reason}`);
  }
  return ctx;
}
