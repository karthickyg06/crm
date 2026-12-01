# Phase 1 — Supabase Connection Foundation

## Confirmed project

- Project ref: `jurfixizjquipugmgqtc`
- MCP server: `supabase-crm` only
- Public schema: empty (no application tables / migrations yet)

## Client architecture

| Module | Role | Bundle |
|--------|------|--------|
| `src/lib/supabase/mode.ts` | `YAGLOB_APP_MODE` / `VITE_YAGLOB_APP_MODE` | shared |
| `src/lib/supabase/env.ts` | Public + server config validation | shared |
| `src/lib/supabase/client.ts` | Browser client (`@supabase/ssr` createBrowserClient) | browser |
| `src/lib/supabase/server.ts` | Request-scoped server client + cookie adapters | **server only** |
| `src/lib/supabase/connectivity.ts` | Non-destructive Auth health probe | shared |
| `src/lib/supabase/errors.ts` | Safe error types (no secret leakage) | shared |

There is **no** barrel `index.ts` that re-exports `server.ts` into the browser graph.

Application code must never read `SUPABASE_SECRET_KEY`. Rotate any previously shared secret key in the Supabase dashboard before production.

## Application modes

Canonical variable: **`YAGLOB_APP_MODE`**

| Value | Behavior |
|-------|----------|
| `demo` (default) | Existing localStorage demo auth + business data |
| `supabase` | Requires valid public Supabase config; **fail-closed**; demo login disabled; Phase 4 email/password auth + `/workspace`; CRM modules locked until Phase 5 RBAC |

Vite alias: `VITE_YAGLOB_APP_MODE` (must match when both are set).

## Environment variables

Public (browser / SSR publishable access):

- `SUPABASE_URL` / `VITE_SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY` / `VITE_SUPABASE_PUBLISHABLE_KEY`

Server-only:

- `SUPABASE_JWKS_URL` (optional in Phase 1; no `VITE_` prefix)

Forbidden in app runtime / `VITE_*`:

- `SUPABASE_SECRET_KEY` / service-role keys
- WhatsApp / email provider secrets

## Local development

1. Copy `.env.example` → `.env`
2. Keep `YAGLOB_APP_MODE=demo` for the existing demo
3. Fill Supabase public values for the confirmed project when testing connectivity
4. Run `npm run verify:supabase` for a live Auth health check (not part of default Vitest)

## Future Vercel configuration

Set the same public variables and mode in the Vercel project (Production / Preview). Never add secret/service-role keys to Vercel env for normal tenant traffic. Configure delivery provider secrets only when Phase 9 server adapters are approved.

## Security boundaries

- Demo mode and supabase mode do not mix business records
- Supabase mode never falls back to demo authentication
- Request-scoped server clients are not cached across requests
- Delivery channels remain **NotConfigured**

## Connection verification

- MCP: `get_project_url`, `list_tables`, `list_migrations` (read-only)
- SDK: Auth `/auth/v1/health` with publishable key
- Advisor (deferred migration): revoke execute on public `rls_auto_enable()` SECURITY DEFINER

## Remaining dependencies (not Phase 1)

- Phase 2–3: organization schema, RLS
- Phase 4: Supabase Auth (email/password, SSR cookies, org workspace) — implemented
- Phase 5: Server RBAC + CRM module unlock
- Phase 5: server RBAC
- Module data migration from localStorage
