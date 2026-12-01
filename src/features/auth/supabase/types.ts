import type { AuthorizationSnapshot } from "../rbac/types";
import type { ModulePermission } from "../types";

export type SupabaseMembership = {
  membershipId: string;
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  organizationStatus: string;
  membershipStatus: string;
  isOwner: boolean;
};

export type SupabaseAuthUserView = {
  id: string;
  email: string;
  name: string;
  emailConfirmed: boolean;
};

export type SupabaseAuthContext = {
  user: SupabaseAuthUserView | null;
  memberships: SupabaseMembership[];
  activeOrganizationId: string | null;
  profileSynced: boolean;
  authorization: AuthorizationSnapshot;
  /** Convenience mirror of authorization.permissions for UI helpers. */
  permissions: ModulePermission[];
};

export const ACTIVE_ORG_COOKIE = "yaglob.active_org";
export const WORKSPACE_PATH = "/workspace";
