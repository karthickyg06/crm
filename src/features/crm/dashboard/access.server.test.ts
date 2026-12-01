import { beforeEach, describe, expect, it, vi } from "vitest";

const isSupabaseMode = vi.fn(() => true);
const buildSupabaseAuthContext = vi.fn();
const createSupabaseServerClient = vi.fn(() => ({ tag: "client" }));
const evaluatePermission = vi.fn();

vi.mock("@/lib/supabase/mode", () => ({
  isSupabaseMode: () => isSupabaseMode(),
}));

vi.mock("@/features/auth/supabase/auth-context.server", () => ({
  buildSupabaseAuthContext: () => buildSupabaseAuthContext(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: () => createSupabaseServerClient(),
}));

vi.mock("@/features/auth/rbac/evaluate", () => ({
  evaluatePermission: (
    snapshot: unknown,
    moduleId: unknown,
    action: unknown,
  ) => evaluatePermission(snapshot, moduleId, action),
}));

describe("requireDashboardAccess", () => {
  beforeEach(() => {
    vi.resetModules();
    isSupabaseMode.mockReturnValue(true);
    buildSupabaseAuthContext.mockReset();
    createSupabaseServerClient.mockClear();
    evaluatePermission.mockReset();
  });

  it("fails closed when unauthenticated", async () => {
    buildSupabaseAuthContext.mockResolvedValue({
      user: null,
      activeOrganizationId: null,
      authorization: {},
    });
    const { requireDashboardAccess } = await import("./access.server");
    await expect(requireDashboardAccess()).rejects.toMatchObject({
      code: "unauthenticated",
    });
  });

  it("fails closed without active organization", async () => {
    buildSupabaseAuthContext.mockResolvedValue({
      user: { id: "u1" },
      activeOrganizationId: null,
      authorization: { authenticated: true },
    });
    evaluatePermission.mockReturnValue({ allowed: true, reason: "ok" });
    const { requireDashboardAccess } = await import("./access.server");
    await expect(requireDashboardAccess()).rejects.toMatchObject({
      code: "no_active_organization",
    });
  });

  it("fails closed for inactive organization / missing dashboard permission / platform admin without tenant grant", async () => {
    buildSupabaseAuthContext.mockResolvedValue({
      user: { id: "u1" },
      activeOrganizationId: "org-1",
      authorization: { authenticated: true },
    });
    const { requireDashboardAccess } = await import("./access.server");

    evaluatePermission.mockReturnValue({
      allowed: false,
      reason: "organization_inactive",
    });
    await expect(requireDashboardAccess()).rejects.toMatchObject({
      code: "permission_denied",
    });

    evaluatePermission.mockReturnValue({
      allowed: false,
      reason: "permission_denied",
    });
    await expect(requireDashboardAccess()).rejects.toMatchObject({
      code: "permission_denied",
    });

    evaluatePermission.mockReturnValue({
      allowed: false,
      reason: "platform_admin_not_org_grant",
    });
    await expect(requireDashboardAccess()).rejects.toMatchObject({
      code: "permission_denied",
    });
  });

  it("returns module view flags without granting missing module metrics", async () => {
    buildSupabaseAuthContext.mockResolvedValue({
      user: { id: "u1" },
      activeOrganizationId: "org-1",
      authorization: { authenticated: true },
    });
    evaluatePermission.mockImplementation(
      (_snapshot: unknown, moduleId: string) => {
        if (moduleId === "dashboard") return { allowed: true, reason: "ok" };
        if (moduleId === "leads") return { allowed: true, reason: "ok" };
        return { allowed: false, reason: "permission_denied" };
      },
    );
    const { requireDashboardAccess } = await import("./access.server");
    const access = await requireDashboardAccess();
    expect(access.organizationId).toBe("org-1");
    expect(access.canViewLeads).toBe(true);
    expect(access.canViewCustomers).toBe(false);
    expect(access.canViewDeals).toBe(false);
  });
});
