import type { ActionId, ModuleId, ModulePermission } from "../types";

export type AuthorizationReason =
  | "ok"
  | "unauthenticated"
  | "email_unconfirmed"
  | "profile_suspended"
  | "no_active_organization"
  | "membership_inactive"
  | "organization_inactive"
  | "permission_denied"
  | "verification_failed"
  | "platform_admin_not_org_grant"
  | "role_escalation_denied"
  | "modules_locked";

export type OrgRoleAssignment = {
  roleId: string;
  roleKey: string;
  roleName: string;
  isOwnerRole: boolean;
};

export type AuthorizationSnapshot = {
  authenticated: boolean;
  emailConfirmed: boolean;
  profileStatus: string | null;
  isPlatformAdmin: boolean;
  organizationId: string | null;
  membershipId: string | null;
  membershipStatus: string | null;
  organizationStatus: string | null;
  isOrgOwner: boolean;
  roles: OrgRoleAssignment[];
  permissions: ModulePermission[];
  permissionsVerified: boolean;
};

export type AuthorizationDecision = {
  allowed: boolean;
  reason: AuthorizationReason;
  moduleId?: ModuleId;
  action?: ActionId;
};

export const INVITABLE_ROLE_KEYS = [
  "admin",
  "manager",
  "employee",
  "seo_executive",
  "sales_executive",
  "accountant",
  "purchase_manager",
  "inventory_manager",
] as const;

export type InvitableRoleKey = (typeof INVITABLE_ROLE_KEYS)[number];
