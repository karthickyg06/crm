/**
 * Live, non-destructive Supabase connectivity check.
 * Not part of default Vitest — requires local .env credentials.
 *
 * Usage: npm run verify:supabase
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

function loadEnvFile(path) {
  if (!existsSync(path)) return {};
  const env = {};
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    if (!line || line.trim().startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i <= 0) continue;
    env[line.slice(0, i)] = line.slice(i + 1).trim();
  }
  return env;
}

const CONFIRMED = "jurfixizjquipugmgqtc";
const fileEnv = loadEnvFile(resolve(process.cwd(), ".env"));
const env = { ...fileEnv, ...process.env };

const url = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || "").replace(
  /\/$/,
  "",
);
const key =
  env.SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || "";

const match = url.match(/^https:\/\/([a-z0-9]+)\.supabase\.co$/i);
const ref = match?.[1]?.toLowerCase() || null;

if (!url || !key) {
  console.error("Missing SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY.");
  process.exit(1);
}

if (ref !== CONFIRMED) {
  console.error(
    `Project ref mismatch: got ${ref}, expected ${CONFIRMED}. Refusing to probe.`,
  );
  process.exit(1);
}

const healthUrl = `${url}/auth/v1/health`;
const response = await fetch(healthUrl, {
  headers: {
    apikey: key,
    Authorization: `Bearer ${key}`,
  },
});

if (!response.ok) {
  console.error(`Auth health failed: HTTP ${response.status}`);
  process.exit(1);
}

let body = null;
try {
  body = await response.json();
} catch {
  body = null;
}

console.log(
  JSON.stringify(
    {
      ok: true,
      projectRef: ref,
      matchesConfirmedProject: true,
      authHealth: body?.name || body?.version || "ok",
      // Never print keys
      publishableKeyPresent: Boolean(key),
      secretKeyIgnoredByApp: true,
    },
    null,
    2,
  ),
);
