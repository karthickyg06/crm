import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  __resetSupabaseBrowserClientForTests,
  createSupabaseBrowserClient,
  getSupabaseBrowserClient,
} from "./client";
import { verifySupabaseConnectivity } from "./connectivity";
import {
  CONFIRMED_CRM_PROJECT_REF,
  assertSupabaseModeConfig,
  extractProjectRefFromUrl,
  getPublicSupabaseConfigForMode,
  parsePublicSupabaseConfig,
  parseServerSupabaseConfig,
} from "./env";
import { SupabaseConfigError } from "./errors";
import {
  APP_MODE_ENV,
  APP_MODE_VITE_ENV,
  isDemoMode,
  isSupabaseMode,
  resolveAppMode,
} from "./mode";
import { createRequestScopedSupabaseServerClient } from "./server-factory";
import {
  assertDemoAuthAvailable,
  getCurrentUser,
  loginWithPassword,
  setSession,
} from "@/features/auth/authStore";
import {
  DEMO_ADMIN_EMAIL,
  DEMO_ADMIN_PASSWORD,
} from "@/features/auth/password";
import { ensureAuthBootstrapped } from "@/features/auth/authStore";

const VALID_URL = `https://${CONFIRMED_CRM_PROJECT_REF}.supabase.co`;
const VALID_PUBLISHABLE = "sb_publishable_test_key_value_123456";

function mockStorage() {
  const store: Record<string, string> = {};
  const storage = {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => {
      store[key] = value;
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      Object.keys(store).forEach((key) => delete store[key]);
    },
    get length() {
      return Object.keys(store).length;
    },
    key: (index: number) => Object.keys(store)[index] ?? null,
  };
  vi.stubGlobal("localStorage", storage);
  vi.stubGlobal("sessionStorage", storage);
  return store;
}

describe("Application mode", () => {
  it("defaults to demo when unset", () => {
    expect(resolveAppMode({})).toBe("demo");
    expect(isDemoMode({})).toBe(true);
    expect(isSupabaseMode({})).toBe(false);
  });

  it("accepts explicit demo and supabase modes", () => {
    expect(resolveAppMode({ [APP_MODE_ENV]: "demo" })).toBe("demo");
    expect(resolveAppMode({ [APP_MODE_ENV]: "supabase" })).toBe("supabase");
    expect(resolveAppMode({ [APP_MODE_VITE_ENV]: "supabase" })).toBe(
      "supabase",
    );
  });

  it("rejects invalid mode values", () => {
    expect(() => resolveAppMode({ [APP_MODE_ENV]: "prod" })).toThrow(
      SupabaseConfigError,
    );
  });

  it("rejects mismatched primary and Vite mode values", () => {
    expect(() =>
      resolveAppMode({
        [APP_MODE_ENV]: "demo",
        [APP_MODE_VITE_ENV]: "supabase",
      }),
    ).toThrow(/must match/);
  });
});

describe("Environment validation", () => {
  it("parses valid public configuration for the confirmed project", () => {
    const config = parsePublicSupabaseConfig({
      SUPABASE_URL: VALID_URL,
      SUPABASE_PUBLISHABLE_KEY: VALID_PUBLISHABLE,
    });
    expect(config?.projectRef).toBe(CONFIRMED_CRM_PROJECT_REF);
    expect(config?.url).toBe(VALID_URL);
  });

  it("rejects wrong project refs", () => {
    expect(() =>
      parsePublicSupabaseConfig({
        SUPABASE_URL: "https://otherproject12345.supabase.co",
        SUPABASE_PUBLISHABLE_KEY: VALID_PUBLISHABLE,
      }),
    ).toThrow(/confirmed CRM project/);
  });

  it("rejects incomplete public configuration", () => {
    expect(() =>
      parsePublicSupabaseConfig({
        SUPABASE_URL: VALID_URL,
      }),
    ).toThrow(/Both SUPABASE_URL/);
  });

  it("rejects VITE-prefixed secret keys", () => {
    expect(() =>
      parsePublicSupabaseConfig({
        SUPABASE_URL: VALID_URL,
        SUPABASE_PUBLISHABLE_KEY: VALID_PUBLISHABLE,
        VITE_SUPABASE_SECRET_KEY: "sb_secret_should_never_be_here",
      }),
    ).toThrow(/never use a VITE_ prefix/);
  });

  it("does not require config in demo mode", () => {
    const result = getPublicSupabaseConfigForMode({
      [APP_MODE_ENV]: "demo",
    });
    expect(result.mode).toBe("demo");
    expect(result.config).toBeNull();
  });

  it("fails closed when supabase mode is missing config", () => {
    expect(() =>
      getPublicSupabaseConfigForMode({
        [APP_MODE_ENV]: "supabase",
      }),
    ).toThrow(SupabaseConfigError);
  });

  it("parses optional JWKS on the server config path", () => {
    const config = parseServerSupabaseConfig({
      SUPABASE_URL: VALID_URL,
      SUPABASE_PUBLISHABLE_KEY: VALID_PUBLISHABLE,
      SUPABASE_JWKS_URL: `${VALID_URL}/auth/v1/.well-known/jwks.json`,
    });
    expect(config?.jwksUrl).toContain(CONFIRMED_CRM_PROJECT_REF);
  });

  it("extracts project refs from URLs", () => {
    expect(extractProjectRefFromUrl(VALID_URL)).toBe(CONFIRMED_CRM_PROJECT_REF);
  });
});

describe("Browser client configuration", () => {
  beforeEach(() => {
    __resetSupabaseBrowserClientForTests();
  });

  afterEach(() => {
    __resetSupabaseBrowserClientForTests();
    vi.unstubAllGlobals();
  });

  it("returns null from getSupabaseBrowserClient in demo mode", () => {
    vi.stubEnv(APP_MODE_ENV, "demo");
    vi.stubEnv(APP_MODE_VITE_ENV, "demo");
    expect(getSupabaseBrowserClient()).toBeNull();
  });

  it("creates a browser client with publishable config only", () => {
    const client = createSupabaseBrowserClient({
      url: VALID_URL,
      publishableKey: VALID_PUBLISHABLE,
      projectRef: CONFIRMED_CRM_PROJECT_REF,
    });
    expect(client).toBeTruthy();
    expect(
      createSupabaseBrowserClient({
        url: VALID_URL,
        publishableKey: VALID_PUBLISHABLE,
        projectRef: CONFIRMED_CRM_PROJECT_REF,
      }),
    ).toBe(client);
  });
});

describe("Request-scoped server client isolation", () => {
  it("creates distinct client instances per cookie adapter scope", () => {
    const config = {
      url: VALID_URL,
      publishableKey: VALID_PUBLISHABLE,
      projectRef: CONFIRMED_CRM_PROJECT_REF,
      jwksUrl: null,
    };

    const cookiesA: { name: string; value: string }[] = [];
    const cookiesB: { name: string; value: string }[] = [
      { name: "sb-test", value: "request-b" },
    ];

    const clientA = createRequestScopedSupabaseServerClient(config, {
      getAll: () => cookiesA,
      setAll: (next) => {
        cookiesA.splice(
          0,
          cookiesA.length,
          ...next.map((c) => ({
            name: c.name,
            value: c.value,
          })),
        );
      },
    });
    const clientB = createRequestScopedSupabaseServerClient(config, {
      getAll: () => cookiesB,
      setAll: (next) => {
        cookiesB.splice(
          0,
          cookiesB.length,
          ...next.map((c) => ({
            name: c.name,
            value: c.value,
          })),
        );
      },
    });

    expect(clientA).not.toBe(clientB);
  });
});

describe("Connectivity helper (mocked network)", () => {
  it("reports success for Auth health 200", async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(JSON.stringify({ name: "GoTrue" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    ) as unknown as typeof fetch;

    const result = await verifySupabaseConnectivity(
      {
        url: VALID_URL,
        publishableKey: VALID_PUBLISHABLE,
        projectRef: CONFIRMED_CRM_PROJECT_REF,
      },
      { fetchImpl },
    );

    expect(result.ok).toBe(true);
    expect(result.matchesConfirmedProject).toBe(true);
    expect(result.projectRef).toBe(CONFIRMED_CRM_PROJECT_REF);
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it("rejects mismatched project targets", async () => {
    await expect(
      verifySupabaseConnectivity({
        url: "https://otherproject12345.supabase.co",
        publishableKey: VALID_PUBLISHABLE,
        projectRef: "otherproject12345",
      }),
    ).rejects.toThrow(/confirmed CRM project/);
  });
});

describe("Demo auth isolation from supabase mode", () => {
  beforeEach(async () => {
    mockStorage();
    vi.stubEnv(APP_MODE_ENV, "demo");
    vi.stubEnv(APP_MODE_VITE_ENV, "demo");
    await ensureAuthBootstrapped();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("keeps demo login working in demo mode", async () => {
    const user = await loginWithPassword(DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD);
    expect(user.email).toBe(DEMO_ADMIN_EMAIL);
    expect(getCurrentUser()?.id).toBe(user.id);
  });

  it("blocks demo login and sessions in supabase mode", async () => {
    await loginWithPassword(DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD);
    expect(getCurrentUser()).not.toBeNull();

    vi.stubEnv(APP_MODE_ENV, "supabase");
    vi.stubEnv(APP_MODE_VITE_ENV, "supabase");
    vi.stubEnv("SUPABASE_URL", VALID_URL);
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", VALID_PUBLISHABLE);

    expect(() => assertDemoAuthAvailable()).toThrow(/Demo authentication/);
    expect(getCurrentUser()).toBeNull();
    expect(() => assertSupabaseModeConfig()).not.toThrow();

    await expect(
      loginWithPassword(DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD),
    ).rejects.toThrow(/Demo authentication is disabled/);

    // Explicit session cannot grant access in supabase mode.
    setSession({
      userId: "user-admin",
      email: DEMO_ADMIN_EMAIL,
      startedAt: new Date().toISOString(),
    });
    expect(getCurrentUser()).toBeNull();
  });
});
