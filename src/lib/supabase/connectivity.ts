/**
 * Non-destructive Supabase connectivity checks (no schema writes).
 */

import type { PublicSupabaseConfig } from "./env";
import { CONFIRMED_CRM_PROJECT_REF, extractProjectRefFromUrl } from "./env";
import { SupabaseConnectivityError, toSafeErrorMessage } from "./errors";

export type ConnectivityResult = {
  ok: true;
  projectRef: string;
  authHealth: string;
  matchesConfirmedProject: boolean;
};

/**
 * Probe Auth health endpoint with the publishable key.
 * Does not create tables, insert rows, or mutate schema.
 */
export async function verifySupabaseConnectivity(
  config: PublicSupabaseConfig,
  options: { fetchImpl?: typeof fetch; expectedProjectRef?: string } = {},
): Promise<ConnectivityResult> {
  const expected =
    options.expectedProjectRef?.toLowerCase() ?? CONFIRMED_CRM_PROJECT_REF;
  const projectRef = extractProjectRefFromUrl(config.url);

  if (projectRef !== expected) {
    throw new SupabaseConnectivityError(
      "project_ref_mismatch",
      `Connectivity target project ref does not match confirmed CRM project (${expected}).`,
    );
  }

  if (config.projectRef !== projectRef) {
    throw new SupabaseConnectivityError(
      "config_inconsistent",
      "Configured projectRef does not match SUPABASE_URL.",
    );
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const healthUrl = `${config.url}/auth/v1/health`;

  let response: Response;
  try {
    response = await fetchImpl(healthUrl, {
      method: "GET",
      headers: {
        apikey: config.publishableKey,
        Authorization: `Bearer ${config.publishableKey}`,
      },
    });
  } catch (error) {
    throw new SupabaseConnectivityError(
      "network_error",
      `Unable to reach Supabase Auth health endpoint: ${toSafeErrorMessage(error)}`,
    );
  }

  if (!response.ok) {
    throw new SupabaseConnectivityError(
      "health_http_error",
      `Supabase Auth health returned HTTP ${response.status}.`,
    );
  }

  let authHealth = "ok";
  try {
    const body = (await response.json()) as { name?: string; version?: string };
    if (body.name) authHealth = body.name;
    else if (body.version) authHealth = `version:${body.version}`;
  } catch {
    authHealth = "ok";
  }

  return {
    ok: true,
    projectRef,
    authHealth,
    matchesConfirmedProject: projectRef === expected,
  };
}
