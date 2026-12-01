/**
 * Typed Supabase environment validation.
 *
 * Public (browser-safe) values may use VITE_ aliases.
 * Server-only values (JWKS) never use VITE_ prefixes.
 * SUPABASE_SECRET_KEY is intentionally NOT read by application code.
 */

import { z } from "zod";

import { SupabaseConfigError } from "./errors";
import {
  type AppMode,
  type EnvLike,
  isSupabaseMode,
  resolveAppMode,
} from "./mode";

/** Confirmed authoritative Yaglob CRM Supabase project. */
export const CONFIRMED_CRM_PROJECT_REF = "jurfixizjquipugmgqtc";

export type PublicSupabaseConfig = {
  url: string;
  publishableKey: string;
  projectRef: string;
};

export type ServerSupabaseConfig = PublicSupabaseConfig & {
  jwksUrl: string | null;
};

const urlSchema = z
  .string()
  .trim()
  .url()
  .refine(
    (value) => /^https:\/\/[a-z0-9]+\.supabase\.co\/?$/i.test(value),
    "SUPABASE_URL must be an https://<project-ref>.supabase.co URL",
  );

const publishableKeySchema = z
  .string()
  .trim()
  .min(20)
  .refine(
    (value) =>
      value.startsWith("sb_publishable_") ||
      (value.startsWith("eyJ") && value.split(".").length === 3),
    "Publishable key must be an sb_publishable_ key or legacy anon JWT",
  );

function readEnvMap(overrides?: EnvLike): EnvLike {
  if (overrides) return overrides;
  const meta = import.meta.env as Record<string, string | undefined>;
  const fromProcess =
    typeof process !== "undefined" && process.env
      ? (process.env as EnvLike)
      : {};
  return { ...meta, ...fromProcess };
}

function firstDefined(env: EnvLike, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = env[key];
    if (value != null && String(value).trim() !== "") {
      return String(value).trim();
    }
  }
  return undefined;
}

export function extractProjectRefFromUrl(url: string): string {
  const match = url.trim().match(/^https:\/\/([a-z0-9]+)\.supabase\.co\/?$/i);
  if (!match?.[1]) {
    throw new SupabaseConfigError(
      "url_invalid",
      "Unable to parse Supabase project ref from URL.",
    );
  }
  return match[1].toLowerCase();
}

export function extractProjectRefFromAnonJwt(key: string): string | null {
  if (!key.startsWith("eyJ")) return null;
  try {
    const payloadPart = key.split(".")[1];
    if (!payloadPart) return null;
    const json =
      typeof atob === "function"
        ? atob(payloadPart.replace(/-/g, "+").replace(/_/g, "/"))
        : Buffer.from(payloadPart, "base64url").toString("utf8");
    const payload = JSON.parse(json) as { ref?: unknown };
    return typeof payload.ref === "string" ? payload.ref.toLowerCase() : null;
  } catch {
    return null;
  }
}

function assertNoSecretInPublicBundleHints(env: EnvLike) {
  const viteSecret = firstDefined(env, [
    "VITE_SUPABASE_SECRET_KEY",
    "VITE_SUPABASE_SERVICE_ROLE_KEY",
  ]);
  if (viteSecret) {
    throw new SupabaseConfigError(
      "secret_in_vite",
      "Server-only Supabase secrets must never use a VITE_ prefix.",
    );
  }
}

/**
 * Parse public Supabase config. Does not read secret keys.
 * When requireValid is true (supabase mode), missing/invalid config throws.
 */
export function parsePublicSupabaseConfig(
  env: EnvLike = readEnvMap(),
  options: { requireValid?: boolean; expectedProjectRef?: string } = {},
): PublicSupabaseConfig | null {
  assertNoSecretInPublicBundleHints(env);

  const expected =
    options.expectedProjectRef?.toLowerCase() ?? CONFIRMED_CRM_PROJECT_REF;
  const requireValid = options.requireValid ?? false;

  const urlRaw = firstDefined(env, ["SUPABASE_URL", "VITE_SUPABASE_URL"]);
  const keyRaw = firstDefined(env, [
    "SUPABASE_PUBLISHABLE_KEY",
    "VITE_SUPABASE_PUBLISHABLE_KEY",
  ]);

  if (!urlRaw && !keyRaw) {
    if (requireValid) {
      throw new SupabaseConfigError(
        "missing_public_config",
        "Supabase mode requires SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (or VITE_ aliases).",
      );
    }
    return null;
  }

  if (!urlRaw || !keyRaw) {
    throw new SupabaseConfigError(
      "incomplete_public_config",
      "Both SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are required when either is set.",
    );
  }

  const urlParsed = urlSchema.safeParse(urlRaw);
  if (!urlParsed.success) {
    throw new SupabaseConfigError(
      "url_invalid",
      urlParsed.error.issues[0]?.message ?? "Invalid SUPABASE_URL.",
    );
  }

  const keyParsed = publishableKeySchema.safeParse(keyRaw);
  if (!keyParsed.success) {
    throw new SupabaseConfigError(
      "publishable_key_invalid",
      keyParsed.error.issues[0]?.message ?? "Invalid publishable key.",
    );
  }

  const url = urlParsed.data.replace(/\/$/, "");
  const publishableKey = keyParsed.data;
  const projectRef = extractProjectRefFromUrl(url);

  if (projectRef !== expected) {
    throw new SupabaseConfigError(
      "project_ref_mismatch",
      `Supabase URL project ref does not match the confirmed CRM project (${expected}).`,
    );
  }

  const jwtRef = extractProjectRefFromAnonJwt(publishableKey);
  if (jwtRef && jwtRef !== expected) {
    throw new SupabaseConfigError(
      "publishable_key_project_mismatch",
      "Publishable/anon key project ref does not match the confirmed CRM project.",
    );
  }

  return { url, publishableKey, projectRef };
}

export function parseServerSupabaseConfig(
  env: EnvLike = readEnvMap(),
  options: { requireValid?: boolean; expectedProjectRef?: string } = {},
): ServerSupabaseConfig | null {
  const publicConfig = parsePublicSupabaseConfig(env, options);
  if (!publicConfig) return null;

  const jwksRaw = firstDefined(env, ["SUPABASE_JWKS_URL"]);
  let jwksUrl: string | null = null;
  if (jwksRaw) {
    try {
      const parsed = new URL(jwksRaw);
      if (parsed.protocol !== "https:") {
        throw new SupabaseConfigError(
          "jwks_invalid",
          "SUPABASE_JWKS_URL must use https.",
        );
      }
      if (!parsed.hostname.includes(publicConfig.projectRef)) {
        throw new SupabaseConfigError(
          "jwks_project_mismatch",
          "SUPABASE_JWKS_URL does not target the confirmed CRM project.",
        );
      }
      jwksUrl = parsed.toString();
    } catch (error) {
      if (error instanceof SupabaseConfigError) throw error;
      throw new SupabaseConfigError(
        "jwks_invalid",
        "SUPABASE_JWKS_URL is not a valid URL.",
      );
    }
  } else if (options.requireValid) {
    // JWKS is recommended for Phase 4 auth; optional in Phase 1 foundation.
    jwksUrl = null;
  }

  return { ...publicConfig, jwksUrl };
}

/**
 * Resolve config for the active application mode.
 * - demo: returns null without requiring Supabase env
 * - supabase: fail-closed if config missing/invalid
 */
export function getPublicSupabaseConfigForMode(env: EnvLike = readEnvMap()): {
  mode: AppMode;
  config: PublicSupabaseConfig | null;
} {
  const mode = resolveAppMode(env);
  if (mode === "demo") {
    // Still validate if someone set partial/invalid public config in demo.
    if (
      firstDefined(env, ["SUPABASE_URL", "VITE_SUPABASE_URL"]) ||
      firstDefined(env, [
        "SUPABASE_PUBLISHABLE_KEY",
        "VITE_SUPABASE_PUBLISHABLE_KEY",
      ])
    ) {
      const config = parsePublicSupabaseConfig(env, { requireValid: false });
      return { mode, config };
    }
    return { mode, config: null };
  }

  const config = parsePublicSupabaseConfig(env, { requireValid: true });
  return { mode, config };
}

export function assertSupabaseModeConfig(
  env: EnvLike = readEnvMap(),
): PublicSupabaseConfig {
  if (!isSupabaseMode(env)) {
    throw new SupabaseConfigError(
      "not_supabase_mode",
      "assertSupabaseModeConfig requires YAGLOB_APP_MODE=supabase.",
    );
  }
  const config = parsePublicSupabaseConfig(env, { requireValid: true });
  if (!config) {
    throw new SupabaseConfigError(
      "missing_public_config",
      "Supabase mode is missing public configuration.",
    );
  }
  return config;
}

/** Runtime helper used by browser/server factories. */
export function getPublicSupabaseConfig(): PublicSupabaseConfig | null {
  return getPublicSupabaseConfigForMode().config;
}
