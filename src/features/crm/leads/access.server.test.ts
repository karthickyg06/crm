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

describe("requireLeadsAccess", () => {
  beforeEach(() => {
    vi.resetModules();
    isSupabaseMode.mockReturnValue(true);
    buildSupabaseAuthContext.mockReset();
    createSupabaseServerClient.mockClear();
    evaluatePermission.mockReset();
  });

  it("fails closed outside supabase mode", async () => {
    isSupabaseMode.mockReturnValue(false);
    const { requireLeadsAccess } = await import("./access.server");
    await expect(requireLeadsAccess("create")).rejects.toMatchObject({
      code: "not_supabase_mode",
    });
  });

  it("fails closed when unauthenticated", async () => {
    buildSupabaseAuthContext.mockResolvedValue({
      user: null,
      activeOrganizationId: null,
      authorization: {},
    });
    const { requireLeadsAccess } = await import("./access.server");
    await expect(requireLeadsAccess("view")).rejects.toMatchObject({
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
    const { requireLeadsAccess } = await import("./access.server");
    await expect(requireLeadsAccess("edit")).rejects.toMatchObject({
      code: "no_active_organization",
    });
  });

  it("fails closed on permission denied", async () => {
    buildSupabaseAuthContext.mockResolvedValue({
      user: { id: "u1" },
      activeOrganizationId: "org-1",
      authorization: { authenticated: true },
    });
    evaluatePermission.mockReturnValue({
      allowed: false,
      reason: "permission_denied",
    });
    const { requireLeadsAccess } = await import("./access.server");
    await expect(requireLeadsAccess("delete")).rejects.toMatchObject({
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
    const { requireLeadsAccess } = await import("./access.server");
    const access = await requireLeadsAccess("create");
    expect(access.organizationId).toBe("org-1");
    expect(access.userId).toBe("u1");
    expect(evaluatePermission).toHaveBeenCalledWith(
      expect.anything(),
      "leads",
      "create",
    );
  });
});
