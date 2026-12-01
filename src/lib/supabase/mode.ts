/**
 * Canonical application mode configuration.
 *
 * Primary variable: YAGLOB_APP_MODE
 * Browser-visible alias (Vite): VITE_YAGLOB_APP_MODE
 *
 * Values:
 * - demo     — localStorage demo auth + business data (default; preserves existing deployments)
 * - supabase — production foundation mode; requires valid public Supabase config; fail-closed
 *
 * Never silently fall back from supabase → demo.
 */

import { SupabaseConfigError } from "./errors";

export const APP_MODE_ENV = "YAGLOB_APP_MODE";
export const APP_MODE_VITE_ENV = "VITE_YAGLOB_APP_MODE";

export type AppMode = "demo" | "supabase";

export type EnvLike = Record<string, string | undefined>;

function normalizeMode(raw: string | undefined): AppMode | null {
  if (raw == null || raw.trim() === "") return null;
  const value = raw.trim().toLowerCase();
  if (value === "demo") return "demo";
  if (value === "supabase") return "supabase";
  return null;
}

/**
 * Resolve mode from an explicit env map (tests) or process/import.meta env.
 * Default is demo when unset so existing deployments keep working.
 */
export function resolveAppMode(env: EnvLike = readModeEnv()): AppMode {
  const primary = normalizeMode(env[APP_MODE_ENV]);
  const viteAlias = normalizeMode(env[APP_MODE_VITE_ENV]);

  if (primary && viteAlias && primary !== viteAlias) {
    throw new SupabaseConfigError(
      "mode_mismatch",
      `${APP_MODE_ENV} and ${APP_MODE_VITE_ENV} must match when both are set.`,
    );
  }

  const resolved = primary ?? viteAlias;
  if (resolved) return resolved;

  const unknown =
    (env[APP_MODE_ENV] && env[APP_MODE_ENV]!.trim()) ||
    (env[APP_MODE_VITE_ENV] && env[APP_MODE_VITE_ENV]!.trim());
  if (unknown) {
    throw new SupabaseConfigError(
      "mode_invalid",
      `Invalid application mode "${unknown}". Expected "demo" or "supabase".`,
    );
  }

  return "demo";
}

export function isDemoMode(env?: EnvLike): boolean {
  return resolveAppMode(env) === "demo";
}

export function isSupabaseMode(env?: EnvLike): boolean {
  return resolveAppMode(env) === "supabase";
}

/** Runtime helper for app code (browser + SSR). */
export function getAppMode(): AppMode {
  return resolveAppMode(readModeEnv());
}

function readModeEnv(): EnvLike {
  const meta = import.meta.env as Record<string, string | undefined>;
  const fromProcess =
    typeof process !== "undefined" && process.env
      ? (process.env as EnvLike)
      : {};
  return {
    [APP_MODE_ENV]: fromProcess[APP_MODE_ENV] ?? meta[APP_MODE_ENV],
    [APP_MODE_VITE_ENV]:
      fromProcess[APP_MODE_VITE_ENV] ?? meta[APP_MODE_VITE_ENV],
  };
}
