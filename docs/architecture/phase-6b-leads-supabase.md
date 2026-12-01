# Phase 6B — Leads Supabase integration (local)

Confirmed project: `jurfixizjquipugmgqtc`

## Status matrix

| Capability | Status |
|------------|--------|
| Read leads (org-scoped) | **Implemented and locally unit-tested** |
| Create / update / delete / status persist | **Implemented and locally mock-tested** |
| Conversion / import | **Not implemented** (demo-only) |
| Live Supabase mutation verification | **Pending** (not approved / not executed) |
| Route unlock (`CRM_BUSINESS_ROUTES_ENABLED`) | **Still false** |

## Behavior

| Mode | Source of truth | Allowed operations |
|------|-----------------|--------------------|
| `demo` | `demoStore` / `yaglob.demo.leads.v1` | Full demo CRUD + convert + import |
| `supabase` | Server fns → `public.leads` | Create / read / update / delete only |

Supabase mode never falls back to localStorage for business data.

## Components

- Mapper: `src/features/crm/leads/map.ts`
- Validation: `src/features/crm/leads/validate.ts`
- Access helper: `src/features/crm/leads/access.server.ts`
- Repository: `src/features/crm/leads/repository.server.ts`
- Server fns: `src/features/crm/leads/server-fns.ts`
- Facade: `src/features/crm/leads/api.ts`
- UI wiring: `LeadsPage` in `src/features/crm/pages.tsx`

## Security

- Publishable key only (no service-role)
- Active organization resolved server-side from auth context / cookie
- Client-supplied `organization_id` rejected by validators
- `evaluatePermission(leads, view|create|edit|delete)` before every operation
- Mutations always filter by `organization_id`
- RLS remains authoritative
- `CRM_BUSINESS_ROUTES_ENABLED=false` unchanged

## Explicit non-goals (this slice)

- Lead → customer conversion
- Import / bulk mutations
- Customers / deals / ERP
- Schema migrations or remote schema edits
- Live remote write testing
- Business route unlocking
