/**
 * Request-scoped server Supabase client (TanStack Start).
 *
 * SERVER-ONLY — never import this module from browser code or from client.ts.
 * Uses publishable key + cookie adapters. Does not read SUPABASE_SECRET_KEY.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  deleteCookie,
  getCookies,
  setCookie,
} from "@tanstack/react-start/server";

import {
  assertSupabaseModeConfig,
  parseServerSupabaseConfig,
  type ServerSupabaseConfig,
} from "./env";
import { SupabaseConfigError } from "./errors";
import { isSupabaseMode } from "./mode";
import {
  createRequestScopedSupabaseServerClient,
  type ServerClientCookieAdapter,
} from "./server-factory";

export type { ServerClientCookieAdapter };
export { createRequestScopedSupabaseServerClient };

function tanstackCookieAdapter(): ServerClientCookieAdapter {
  return {
    getAll() {
      const all = getCookies();
      return Object.entries(all).map(([name, value]) => ({ name, value }));
    },
    setAll(cookieList) {
      for (const cookie of cookieList) {
        if (!cookie.value) {
          deleteCookie(cookie.name);
          continue;
        }
        setCookie(
          cookie.name,
          cookie.value,
          cookie.options as Parameters<typeof setCookie>[2],
        );
      }
    },
  };
}

/**
 * Create a NEW server client for the current request.
 * Never cache across requests.
 */
export function createSupabaseServerClient(
  config?: ServerSupabaseConfig,
): SupabaseClient {
  if (!isSupabaseMode()) {
    throw new SupabaseConfigError(
      "not_supabase_mode",
      "Server Supabase client requires YAGLOB_APP_MODE=supabase.",
    );
  }

  const resolved =
    config ??
    parseServerSupabaseConfig(undefined, { requireValid: true }) ??
    (() => {
      throw new SupabaseConfigError(
        "missing_public_config",
        "Supabase server configuration is missing.",
      );
    })();

  // Ensure publishable path is valid even if caller passed a partial object.
  assertSupabaseModeConfig();

  return createRequestScopedSupabaseServerClient(
    resolved,
    tanstackCookieAdapter(),
  );
}

/**
 * Returns a request-scoped client in supabase mode, otherwise null.
 */
export function getSupabaseServerClient(): SupabaseClient | null {
  if (!isSupabaseMode()) return null;
  return createSupabaseServerClient();
}
