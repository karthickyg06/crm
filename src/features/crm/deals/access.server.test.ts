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

describe("requireDealsAccess", () => {
  beforeEach(() => {
    vi.resetModules();
    isSupabaseMode.mockReturnValue(true);
    buildSupabaseAuthContext.mockReset();
    createSupabaseServerClient.mockClear();
    evaluatePermission.mockReset();
  });

  it("fails closed outside supabase mode", async () => {
    isSupabaseMode.mockReturnValue(false);
    const { requireDealsAccess } = await import("./access.server");
    await expect(requireDealsAccess("create")).rejects.toMatchObject({
      code: "not_supabase_mode",
    });
  });

  it("fails closed when unauthenticated", async () => {
    buildSupabaseAuthContext.mockResolvedValue({
      user: null,
      activeOrganizationId: null,
      authorization: {},
    });
    const { requireDealsAccess } = await import("./access.server");
    await expect(requireDealsAccess("view")).rejects.toMatchObject({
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
    const { requireDealsAccess } = await import("./access.server");
    await expect(requireDealsAccess("edit")).rejects.toMatchObject({
      code: "no_active_organization",
    });
  });

  it("fails closed on missing create/edit/delete permissions", async () => {
    buildSupabaseAuthContext.mockResolvedValue({
      user: { id: "u1" },
      activeOrganizationId: "org-1",
      authorization: { authenticated: true },
    });
    evaluatePermission.mockReturnValue({
      allowed: false,
      reason: "permission_denied",
    });
    const { requireDealsAccess } = await import("./access.server");
    await expect(requireDealsAccess("create")).rejects.toMatchObject({
      code: "permission_denied",
    });
    await expect(requireDealsAccess("edit")).rejects.toMatchObject({
      code: "permission_denied",
    });
    await expect(requireDealsAccess("delete")).rejects.toMatchObject({
      code: "permission_denied",
    });
  });

  it("returns server-resolved organization context when authorized", async () => {
    buildSupabaseAuthContext.mockResolvedValue({
      user: { id: "u1" },
      activeOrganizationId: "org-1",
      authorization: { authenticated: true },
    });
    evaluatePermission.mockReturnValue({ allowed: true, reason: "ok" });
    const { requireDealsAccess } = await import("./access.server");
    const access = await requireDealsAccess("view");
    expect(access.organizationId).toBe("org-1");
    expect(access.userId).toBe("u1");
    expect(evaluatePermission).toHaveBeenCalledWith(
      expect.anything(),
      "deals",
      "view",
    );
  });
});
