import { describe, expect, it } from "vitest";

import { allModulePermissions } from "../permissions";
import {
  canInviteRoleKey,
  emptyAuthorizationSnapshot,
  evaluatePermission,
  permissionsForOwner,
  visibleNavModuleIds,
} from "./evaluate";
import { CRM_BUSINESS_ROUTES_ENABLED } from "./gates";
import { buildRbacSidebarItems } from "./nav";
import type { AuthorizationSnapshot } from "./types";

function ownerSnapshot(): AuthorizationSnapshot {
  return {
    ...emptyAuthorizationSnapshot(),
    authenticated: true,
    emailConfirmed: true,
    profileStatus: "active",
    organizationId: "org-1",
    membershipId: "mem-1",
    membershipStatus: "active",
    organizationStatus: "active",
    isOrgOwner: true,
    permissions: permissionsForOwner(),
    permissionsVerified: true,
    roles: [
      {
        roleId: "owner",
        roleKey: "owner",
        roleName: "Organization Owner",
        isOwnerRole: true,
      },
    ],
  };
}

function employeeSnapshot(
  overrides: Partial<AuthorizationSnapshot> = {},
): AuthorizationSnapshot {
  return {
    ...emptyAuthorizationSnapshot(),
    authenticated: true,
    emailConfirmed: true,
    profileStatus: "active",
    organizationId: "org-1",
    membershipId: "mem-2",
    membershipStatus: "active",
    organizationStatus: "active",
    isOrgOwner: false,
    permissions: [
      { moduleId: "leads", actions: ["view", "create"] },
      { moduleId: "dashboard", actions: ["view"] },
    ],
    permissionsVerified: true,
    roles: [
      {
        roleId: "employee",
        roleKey: "employee",
        roleName: "Employee",
        isOwnerRole: false,
      },
    ],
    ...overrides,
  };
}

describe("Phase 5 RBAC evaluation", () => {
  it("keeps CRM business routes disabled until live auth + migration", () => {
    expect(CRM_BUSINESS_ROUTES_ENABLED).toBe(false);
  });

  it("grants owners full module access", () => {
    const snapshot = ownerSnapshot();
    expect(evaluatePermission(snapshot, "invoices", "delete").allowed).toBe(
      true,
    );
    expect(
      evaluatePermission(snapshot, "purchase-orders", "approve").allowed,
    ).toBe(true);
    expect(evaluatePermission(snapshot, "reports", "export").allowed).toBe(
      true,
    );
    expect(permissionsForOwner()).toEqual(allModulePermissions());
  });

  it("enforces action-level permissions for employees", () => {
    const snapshot = employeeSnapshot();
    expect(evaluatePermission(snapshot, "leads", "view").allowed).toBe(true);
    expect(evaluatePermission(snapshot, "leads", "create").allowed).toBe(true);
    expect(evaluatePermission(snapshot, "leads", "delete").allowed).toBe(false);
    expect(evaluatePermission(snapshot, "customers", "view").allowed).toBe(
      false,
    );
  });

  it("fails closed when permissions cannot be verified", () => {
    const snapshot = employeeSnapshot({ permissionsVerified: false });
    expect(evaluatePermission(snapshot, "leads", "view").reason).toBe(
      "verification_failed",
    );
  });

  it("blocks suspended profiles and inactive memberships", () => {
    expect(
      evaluatePermission(
        employeeSnapshot({ profileStatus: "suspended" }),
        "leads",
        "view",
      ).reason,
    ).toBe("profile_suspended");
    expect(
      evaluatePermission(
        employeeSnapshot({ membershipStatus: "suspended" }),
        "leads",
        "view",
      ).reason,
    ).toBe("membership_inactive");
  });

  it("keeps platform admin separate from org grants", () => {
    const snapshot = employeeSnapshot({
      isPlatformAdmin: true,
      organizationId: null,
      membershipId: null,
      membershipStatus: null,
      organizationStatus: null,
      permissions: [],
    });
    expect(evaluatePermission(snapshot, "leads", "view").reason).toBe(
      "no_active_organization",
    );

    const platformWithoutRoles = employeeSnapshot({
      isPlatformAdmin: true,
      permissions: [],
    });
    expect(
      evaluatePermission(platformWithoutRoles, "leads", "view").reason,
    ).toBe("platform_admin_not_org_grant");
  });

  it("prevents unauthorized role escalation via invitations", () => {
    const owner = ownerSnapshot();
    expect(canInviteRoleKey(owner, "employee").allowed).toBe(true);
    expect(canInviteRoleKey(owner, "owner").reason).toBe(
      "role_escalation_denied",
    );
    expect(canInviteRoleKey(owner, "super-admin").reason).toBe(
      "role_escalation_denied",
    );

    const employee = employeeSnapshot();
    expect(canInviteRoleKey(employee, "employee").reason).toBe(
      "permission_denied",
    );
  });

  it("builds role-based sidebar visibility without unlocking routes", () => {
    const items = buildRbacSidebarItems(employeeSnapshot(), {
      businessRoutesEnabled: false,
    });
    expect(items.map((item) => item.moduleId)).toEqual(["dashboard", "leads"]);
    expect(items.every((item) => item.locked)).toBe(true);
    expect(visibleNavModuleIds(ownerSnapshot()).length).toBeGreaterThan(5);
  });
});
