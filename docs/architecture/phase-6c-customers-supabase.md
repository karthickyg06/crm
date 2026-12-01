# Phase 6C — Customers Supabase integration (local)

Confirmed project: `jurfixizjquipugmgqtc`

## Status matrix

| Capability | Status |
|------------|--------|
| Read customers (org-scoped) | **Implemented and locally unit-tested** |
| Create / update / delete | **Implemented and locally mock-tested** |
| Import / bulk mutations | **Not implemented** (demo-only) |
| Live Supabase mutation verification | **Pending** (not approved / not executed) |
| Route unlock (`CRM_BUSINESS_ROUTES_ENABLED`) | **Still false** |

## Behavior

| Mode | Source of truth | Allowed operations |
|------|-----------------|--------------------|
| `demo` | `demoStore` / `yaglob.demo.customers.v1` | Full demo CRUD + import + outstanding recompute |
| `supabase` | Server fns → `public.customers` | Create / read / update / delete only |

Supabase mode never falls back to localStorage for business data.

## Components

- Mapper: `src/features/crm/customers/map.ts`
- Validation: `src/features/crm/customers/validate.ts`
- Access helper: `src/features/crm/customers/access.server.ts`
- Repository: `src/features/crm/customers/repository.server.ts`
- Server fns: `src/features/crm/customers/server-fns.ts`
- Facade: `src/features/crm/customers/api.ts`
- UI wiring: `CustomersPage` in `src/features/crm/pages.tsx`

## Security

- Publishable key only (no service-role)
- Active organization resolved server-side from auth context / cookie
- Client-supplied `organization_id` rejected by validators
- `evaluatePermission(customers, view|create|edit|delete)` before every operation
- Mutations always filter by `organization_id`
- RLS remains authoritative
- `CRM_BUSINESS_ROUTES_ENABLED=false` unchanged

## Explicit non-goals (this slice)

- Customer import / bulk mutations in Supabase mode
- Deals / pipeline
- Dashboard / products / vendors / quotations / invoices
- Schema migrations or remote schema edits
- Live remote write testing
- Business route unlocking
