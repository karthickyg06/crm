import { beforeEach, describe, expect, it, vi } from "vitest";

import { resolveActiveOrganizationId } from "./active-org";
import {
  isGoogleOAuthEnabled,
  signInWithPassword,
  signUpWithPassword,
} from "./client-auth";
import { APP_MODE_ENV, APP_MODE_VITE_ENV } from "@/lib/supabase/mode";
import { mapSupabaseUser } from "@/lib/supabase/session";
import type { User } from "@supabase/supabase-js";

vi.mock("@/lib/supabase/client", () => ({
  createSupabaseBrowserClient: vi.fn(),
}));

import { createSupabaseBrowserClient } from "@/lib/supabase/client";

describe("Phase 4 auth helpers", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("resolves active organization only from active memberships", () => {
    expect(resolveActiveOrganizationId("org-b", ["org-a", "org-b"])).toBe(
      "org-b",
    );
    expect(resolveActiveOrganizationId("org-x", ["org-a", "org-b"])).toBe(
      "org-a",
    );
    expect(resolveActiveOrganizationId(null, [])).toBeNull();
  });

  it("keeps Google OAuth disabled", () => {
    expect(isGoogleOAuthEnabled()).toBe(false);
  });

  it("maps confirmed and unconfirmed users", () => {
    const confirmed = mapSupabaseUser({
      id: "u1",
      email: "a@yaglob.test",
      email_confirmed_at: "2026-01-01T00:00:00Z",
      user_metadata: { full_name: "Ada" },
      app_metadata: {},
      aud: "authenticated",
      created_at: "2026-01-01T00:00:00Z",
    } as unknown as User);
    expect(confirmed.emailConfirmed).toBe(true);
    expect(confirmed.fullName).toBe("Ada");

    const pending = mapSupabaseUser({
      id: "u2",
      email: "b@yaglob.test",
      email_confirmed_at: null,
      user_metadata: {},
      app_metadata: {},
      aud: "authenticated",
      created_at: "2026-01-01T00:00:00Z",
    } as unknown as User);
    expect(pending.emailConfirmed).toBe(false);
  });

  it("blocks browser auth helpers outside supabase mode", async () => {
    vi.stubEnv(APP_MODE_ENV, "demo");
    vi.stubEnv(APP_MODE_VITE_ENV, "demo");
    await expect(signInWithPassword("a@test.com", "secret")).rejects.toThrow(
      /supabase mode/i,
    );
    await expect(
      signUpWithPassword({
        email: "a@test.com",
        password: "secret123",
        fullName: "A",
      }),
    ).rejects.toThrow(/supabase mode/i);
  });

  it("uses browser client for password sign-in in supabase mode", async () => {
    vi.stubEnv(APP_MODE_ENV, "supabase");
    vi.stubEnv(APP_MODE_VITE_ENV, "supabase");
    const signInWithPasswordMock = vi.fn().mockResolvedValue({
      data: {
        user: { id: "u1", email_confirmed_at: "2026-01-01" },
        session: {},
      },
      error: null,
    });
    vi.mocked(createSupabaseBrowserClient).mockReturnValue({
      auth: { signInWithPassword: signInWithPasswordMock },
    } as never);

    await signInWithPassword("Phase4-User@Yaglob.test", "Secret#123");
    expect(signInWithPasswordMock).toHaveBeenCalledWith({
      email: "phase4-user@yaglob.test",
      password: "Secret#123",
    });
  });

  it("signs up without implying organization membership", async () => {
    vi.stubEnv(APP_MODE_ENV, "supabase");
    vi.stubEnv(APP_MODE_VITE_ENV, "supabase");
    const signUpMock = vi.fn().mockResolvedValue({
      data: { user: { id: "u1" }, session: null },
      error: null,
    });
    vi.mocked(createSupabaseBrowserClient).mockReturnValue({
      auth: { signUp: signUpMock },
    } as never);

    const result = await signUpWithPassword({
      email: "newbie@yaglob.test",
      password: "Secret#123",
      fullName: "Newbie",
    });
    expect(result.user?.id).toBe("u1");
    expect(signUpMock).toHaveBeenCalled();
    const payload = signUpMock.mock.calls[0]?.[0] as {
      options?: { data?: Record<string, unknown> };
    };
    expect(payload.options?.data?.["full_name"]).toBe("Newbie");
    expect(payload).not.toHaveProperty("organization_id");
  });
});

describe("Phase 4 guard mode isolation", () => {
  it("never falls back to demo auth messaging in supabase mode", async () => {
    vi.stubEnv(APP_MODE_ENV, "supabase");
    vi.stubEnv(APP_MODE_VITE_ENV, "supabase");
    const { assertDemoAuthAvailable } =
      await import("@/features/auth/authStore");
    expect(() => assertDemoAuthAvailable()).toThrow(
      /Use Supabase email\/password/i,
    );
  });
});
