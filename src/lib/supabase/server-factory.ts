/**
 * Framework-agnostic request-scoped Supabase server client factory.
 * Safe to unit-test without TanStack Start request context.
 */

import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { ServerSupabaseConfig } from "./env";

export type ServerClientCookieAdapter = {
  getAll: () => { name: string; value: string }[];
  setAll: (
    cookies: {
      name: string;
      value: string;
      options?: Record<string, unknown>;
    }[],
  ) => void;
};

export function createRequestScopedSupabaseServerClient(
  config: ServerSupabaseConfig,
  cookies: ServerClientCookieAdapter,
): SupabaseClient {
  return createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return cookies.getAll();
      },
      setAll(cookieList) {
        cookies.setAll(cookieList);
      },
    },
    auth: {
      // Cookie adapter owns persistence; allow refresh during request handling.
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
}
