# Phase 6E — CRM Dashboard Supabase integration (local)

Confirmed project: `jurfixizjquipugmgqtc`

## Status matrix

| Capability | Status |
|------------|--------|
| Leads totals / by status / new-in-period | **Implemented and locally unit-tested** |
| Customers totals / by status / new-in-period | **Implemented and locally unit-tested** |
| Deals open/pipeline/stage/won/lost | **Implemented and locally unit-tested** |
| Finance revenue / invoices / payments | **Unavailable in Supabase mode** (no ERP tables yet) |
| Inventory low-stock | **Unavailable in Supabase mode** (no inventory tables yet) |
| Recent activity feed | **Unavailable** (no activity/audit table) |
| Route unlock (`CRM_BUSINESS_ROUTES_ENABLED`) | **Still false** |

## Behavior

| Mode | Source of truth | Notes |
|------|-----------------|-------|
| `demo` | `demoStore` + `computeDashboardMetrics` | Full existing dashboard experience |
| `supabase` | Server aggregation on `leads` / `customers` / `deals` | Module view permissions gate each CRM slice; finance/inventory/activity remain honest unavailable states |

Supabase mode never falls back to localStorage for dashboard CRM metrics.

## Authorization

1. Require `evaluatePermission(dashboard, view)`
2. Include leads/customers/deals slices only when that module has `view`
3. Active organization resolved server-side only
4. Client-supplied organization IDs rejected
5. Platform admin without tenant grant denied

## Components

- Period helpers: `src/features/crm/dashboard/period.ts`
- Aggregators: `src/features/crm/dashboard/aggregate.ts`
- Access: `src/features/crm/dashboard/access.server.ts`
- Repository: `src/features/crm/dashboard/repository.server.ts`
- Server fn: `src/features/crm/dashboard/server-fns.ts`
- Facade: `src/features/crm/dashboard/api.ts`
- UI wiring: `DashboardPage` in `src/features/crm/pages.tsx`

## Explicit non-goals

- ERP finance / inventory Supabase metrics
- Activity feed without schema
- New dashboard widgets
- Business route unlocking
- Remote schema or RLS changes
