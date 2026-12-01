/**
 * Browser Supabase client factory.
 *
 * Safe for client bundles: uses publishable configuration only.
 * Do not import server.ts from this module or any browser entry.
 */

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  assertSupabaseModeConfig,
  getPublicSupabaseConfigForMode,
  type PublicSupabaseConfig,
} from "./env";
import { SupabaseConfigError } from "./errors";
import { getAppMode, isSupabaseMode } from "./mode";

let browserClient: SupabaseClient | null = null;
let browserClientKey: string | null = null;

function clientCacheKey(config: PublicSupabaseConfig) {
  return `${config.projectRef}:${config.url}`;
}

/**
 * Create (or reuse) a browser Supabase client.
 * Only available in supabase mode with valid public config.
 */
export function createSupabaseBrowserClient(
  config: PublicSupabaseConfig = assertSupabaseModeConfig(),
): SupabaseClient {
  if (typeof window === "undefined") {
    throw new SupabaseConfigError(
      "browser_client_on_server",
      "createSupabaseBrowserClient must only be called in the browser.",
    );
  }

  const key = clientCacheKey(config);
  if (browserClient && browserClientKey === key) {
    return browserClient;
  }

  browserClient = createBrowserClient(config.url, config.publishableKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  browserClientKey = key;
  return browserClient;
}

/**
 * Returns a browser client when in supabase mode, otherwise null.
 * Demo mode never constructs a client (keeps demo path isolated).
 */
export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (!isSupabaseMode()) return null;
  const { config } = getPublicSupabaseConfigForMode();
  if (!config) {
    throw new SupabaseConfigError(
      "missing_public_config",
      "Supabase mode is active but public configuration is missing.",
    );
  }
  return createSupabaseBrowserClient(config);
}

/** Test helper — clears the singleton between unit tests. */
export function __resetSupabaseBrowserClientForTests() {
  browserClient = null;
  browserClientKey = null;
}

export function getBrowserAppMode() {
  return getAppMode();
}
