import type { SupabaseClient } from "@supabase/supabase-js";

import { normalizePermissions } from "../permissions";
import type { ActionId, ModuleId, ModulePermission } from "../types";
import { emptyAuthorizationSnapshot, permissionsForOwner } from "./evaluate";
import type { AuthorizationSnapshot, OrgRoleAssignment } from "./types";

type MembershipRow = {
  membershipId: string;
  organizationId: string;
  membershipStatus: string;
  organizationStatus: string;
  isOwner: boolean;
};

export async function loadAuthorizationSnapshot(
  client: SupabaseClient,
  input: {
    userId: string;
    emailConfirmed: boolean;
    organizationId: string | null;
    membership: MembershipRow | null;
  },
): Promise<AuthorizationSnapshot> {
  const base = emptyAuthorizationSnapshot();
  base.authenticated = true;
  base.emailConfirmed = input.emailConfirmed;

  try {
    const { data: profile, error: profileError } = await client
      .from("profiles")
      .select("status")
      .eq("id", input.userId)
      .maybeSingle();
    if (profileError) {
      return { ...base, permissionsVerified: false };
    }
    base.profileStatus = (profile?.status as string | undefined) ?? null;

    const { data: platformAdmin, error: platformError } = await client
      .from("platform_administrators")
      .select("status")
      .eq("profile_id", input.userId)
      .maybeSingle();
    if (platformError) {
      return { ...base, permissionsVerified: false };
    }
    base.isPlatformAdmin = platformAdmin?.status === "active";

    if (!input.organizationId || !input.membership) {
      return { ...base, permissionsVerified: true };
    }

    base.organizationId = input.organizationId;
    base.membershipId = input.membership.membershipId;
    base.membershipStatus = input.membership.membershipStatus;
    base.organizationStatus = input.membership.organizationStatus;
    base.isOrgOwner = input.membership.isOwner;

    if (
      input.membership.membershipStatus !== "active" ||
      input.membership.organizationStatus !== "active"
    ) {
      return { ...base, permissionsVerified: true, permissions: [] };
    }

    if (input.membership.isOwner) {
      return {
        ...base,
        roles: [
          {
            roleId: "owner",
            roleKey: "owner",
            roleName: "Organization Owner",
            isOwnerRole: true,
          },
        ],
        permissions: permissionsForOwner(),
        permissionsVerified: true,
      };
    }

    const { data: roleRows, error: roleError } = await client
      .from("membership_roles")
      .select(
        "role_id, roles(id, key, name, is_owner_role, role_permissions(permissions(module_key, action_key)))",
      )
      .eq("membership_id", input.membership.membershipId)
      .eq("organization_id", input.organizationId);

    if (roleError) {
      return { ...base, permissionsVerified: false, permissions: [] };
    }

    const roles: OrgRoleAssignment[] = [];
    const permissionMap = new Map<ModuleId, Set<ActionId>>();

    for (const row of roleRows ?? []) {
      const role = Array.isArray(row.roles) ? row.roles[0] : row.roles;
      if (!role) continue;
      roles.push({
        roleId: String(role.id),
        roleKey: String(role.key),
        roleName: String(role.name),
        isOwnerRole: Boolean(role.is_owner_role),
      });

      const rolePermissions = role.role_permissions;
      const rpList = Array.isArray(rolePermissions)
        ? rolePermissions
        : rolePermissions
          ? [rolePermissions]
          : [];
      for (const rp of rpList) {
        const permission = Array.isArray(rp.permissions)
          ? rp.permissions[0]
          : rp.permissions;
        if (!permission) continue;
        const moduleId = permission.module_key as ModuleId;
        const action = permission.action_key as ActionId;
        if (!permissionMap.has(moduleId)) {
          permissionMap.set(moduleId, new Set());
        }
        permissionMap.get(moduleId)!.add(action);
      }
    }

    const permissions: ModulePermission[] = normalizePermissions(
      [...permissionMap.entries()].map(([moduleId, actions]) => ({
        moduleId,
        actions: [...actions],
      })),
    );

    return {
      ...base,
      roles,
      permissions,
      permissionsVerified: true,
    };
  } catch {
    return {
      ...emptyAuthorizationSnapshot(),
      authenticated: true,
      emailConfirmed: input.emailConfirmed,
      permissionsVerified: false,
    };
  }
}
