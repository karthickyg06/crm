# Phase 6D — Deals & Pipeline Supabase integration (local)

Confirmed project: `jurfixizjquipugmgqtc`

## Status matrix

| Capability | Status |
|------------|--------|
| Read deals (org-scoped) | **Implemented and locally unit-tested** |
| Create / update / delete | **Implemented and locally mock-tested** |
| Stage / outcome update (Won/Lost) | **Implemented and locally mock-tested** |
| Customer association (same-org) | **Implemented and locally mock-tested** |
| Lead association | **Not in schema** (`public.deals` has no `lead_id`) |
| Drag-and-drop stage moves | **Not present in existing UI** |
| Live Supabase mutation verification | **Pending** (not approved / not executed) |
| Route unlock (`CRM_BUSINESS_ROUTES_ENABLED`) | **Still false** |

## Behavior

| Mode | Source of truth | Allowed operations |
|------|-----------------|--------------------|
| `demo` | `demoStore` / `yaglob.demo.deals.v1` | Full demo CRUD + stage updates |
| `supabase` | Server fns → `public.deals` | Create / read / update / stage / delete |

Supabase mode never falls back to localStorage for business data.

## Stage rules

Existing stages (preserved):  
`New`, `Contacted`, `Qualified`, `Proposal`, `Negotiation`, `Won`, `Lost`

There is no separate `status` column. Won/Lost are stage values and serve as deal outcome/status.

## Components

- Mapper: `src/features/crm/deals/map.ts`
- Validation: `src/features/crm/deals/validate.ts`
- Access helper: `src/features/crm/deals/access.server.ts`
- Repository: `src/features/crm/deals/repository.server.ts`
- Server fns: `src/features/crm/deals/server-fns.ts`
- Facade: `src/features/crm/deals/api.ts`
- UI wiring: `DealsPage` in `src/features/crm/pages.tsx`

## Security

- Publishable key only (no service-role)
- Active organization resolved server-side from auth context / cookie
- Client-supplied `organization_id` rejected by validators
- Related `customer_id` verified against the active organization
- Unsupported `lead_id` rejected (schema does not support it)
- `evaluatePermission(deals, view|create|edit|delete)` before every operation
- Mutations always filter by `organization_id`
- RLS remains authoritative
- `CRM_BUSINESS_ROUTES_ENABLED=false` unchanged

## Explicit non-goals (this slice)

- Dashboard integration (Phase 6E)
- Lead→deal linkage (missing schema column)
- Products / vendors / quotations / invoices
- Schema migrations or remote schema edits
- Live remote write testing
- Business route unlocking
