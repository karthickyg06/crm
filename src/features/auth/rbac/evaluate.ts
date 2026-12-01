import { allModulePermissions, hasModulePermission } from "../permissions";
import type { ActionId, ModuleId, ModulePermission } from "../types";
import {
  INVITABLE_ROLE_KEYS,
  type AuthorizationDecision,
  type AuthorizationSnapshot,
  type InvitableRoleKey,
} from "./types";

export function emptyAuthorizationSnapshot(): AuthorizationSnapshot {
  return {
    authenticated: false,
    emailConfirmed: false,
    profileStatus: null,
    isPlatformAdmin: false,
    organizationId: null,
    membershipId: null,
    membershipStatus: null,
    organizationStatus: null,
    isOrgOwner: false,
    roles: [],
    permissions: [],
    permissionsVerified: false,
  };
}

/** Fail-closed permission check against a loaded snapshot. */
export function evaluatePermission(
  snapshot: AuthorizationSnapshot,
  moduleId: ModuleId,
  action: ActionId = "view",
): AuthorizationDecision {
  if (!snapshot.authenticated) {
    return { allowed: false, reason: "unauthenticated", moduleId, action };
  }
  if (!snapshot.emailConfirmed) {
    return { allowed: false, reason: "email_unconfirmed", moduleId, action };
  }
  if (snapshot.profileStatus && snapshot.profileStatus !== "active") {
    return { allowed: false, reason: "profile_suspended", moduleId, action };
  }
  if (!snapshot.organizationId) {
    return {
      allowed: false,
      reason: "no_active_organization",
      moduleId,
      action,
    };
  }
  if (snapshot.membershipStatus !== "active") {
    return { allowed: false, reason: "membership_inactive", moduleId, action };
  }
  if (snapshot.organizationStatus !== "active") {
    return {
      allowed: false,
      reason: "organization_inactive",
      moduleId,
      action,
    };
  }
  if (!snapshot.permissionsVerified) {
    return { allowed: false, reason: "verification_failed", moduleId, action };
  }

  // Org owners receive full module grants for their organization.
  // Platform admin status alone never implies org module access.
  if (snapshot.isOrgOwner) {
    return { allowed: true, reason: "ok", moduleId, action };
  }

  if (
    snapshot.isPlatformAdmin &&
    snapshot.permissions.length === 0 &&
    !snapshot.isOrgOwner
  ) {
    // Platform admin without org membership/roles cannot access tenant modules.
    return {
      allowed: false,
      reason: "platform_admin_not_org_grant",
      moduleId,
      action,
    };
  }

  const permitted = hasModulePermission(snapshot.permissions, moduleId, action);
  if (!permitted) {
    return { allowed: false, reason: "permission_denied", moduleId, action };
  }
  return { allowed: true, reason: "ok", moduleId, action };
}

export function permissionsForOwner(): ModulePermission[] {
  return allModulePermissions();
}

export function canInviteRoleKey(
  snapshot: AuthorizationSnapshot,
  roleKey: string,
): AuthorizationDecision {
  const health = evaluatePermission(snapshot, "dashboard", "view");
  if (
    !health.allowed &&
    health.reason !== "permission_denied" &&
    !snapshot.isOrgOwner
  ) {
    // If membership/org health failed, deny.
    if (
      health.reason === "unauthenticated" ||
      health.reason === "email_unconfirmed" ||
      health.reason === "profile_suspended" ||
      health.reason === "no_active_organization" ||
      health.reason === "membership_inactive" ||
      health.reason === "organization_inactive" ||
      health.reason === "verification_failed"
    ) {
      return { allowed: false, reason: health.reason };
    }
  }

  if (!snapshot.authenticated) {
    return { allowed: false, reason: "unauthenticated" };
  }
  if (!snapshot.emailConfirmed) {
    return { allowed: false, reason: "email_unconfirmed" };
  }
  if (snapshot.profileStatus && snapshot.profileStatus !== "active") {
    return { allowed: false, reason: "profile_suspended" };
  }
  if (!snapshot.organizationId || snapshot.membershipStatus !== "active") {
    return { allowed: false, reason: "membership_inactive" };
  }
  if (snapshot.organizationStatus !== "active") {
    return { allowed: false, reason: "organization_inactive" };
  }
  if (!snapshot.permissionsVerified) {
    return { allowed: false, reason: "verification_failed" };
  }

  const mayInvite =
    snapshot.isOrgOwner ||
    hasModulePermission(snapshot.permissions, "admin-access", "create");
  if (!mayInvite) {
    return { allowed: false, reason: "permission_denied" };
  }

  if (roleKey === "owner" || roleKey === "super-admin") {
    return { allowed: false, reason: "role_escalation_denied" };
  }
  if (!INVITABLE_ROLE_KEYS.includes(roleKey as InvitableRoleKey)) {
    return { allowed: false, reason: "role_escalation_denied" };
  }
  return { allowed: true, reason: "ok" };
}

export function visibleNavModuleIds(
  snapshot: AuthorizationSnapshot,
): ModuleId[] {
  const modules: ModuleId[] = [
    "dashboard",
    "leads",
    "customers",
    "deals",
    "products",
    "quotations",
    "invoices",
    "payments",
    "vendors",
    "purchase-orders",
    "goods-receiving",
    "inventory",
    "reports",
    "settings",
  ];
  return modules.filter(
    (moduleId) => evaluatePermission(snapshot, moduleId, "view").allowed,
  );
}
