# Phase 6A — CRM migration preparation (local only)

Confirmed project: `jurfixizjquipugmgqtc`  
Status: **Prepared locally — remote schema apply and data import blocked pending approval**

## Source inventory

| Source            | Key / file                                 | Notes                                          |
| ----------------- | ------------------------------------------ | ---------------------------------------------- |
| Seed leads        | `src/features/crm/data.ts` `leadSeed`      | 8 records (`l1`…)                              |
| Seed customers    | `customerSeed` / `listDemoCustomers()`     | 14 records (`c1`…)                             |
| Seed deals        | `dealSeed`                                 | 15 records (`d1`…); `customer` is company name |
| Browser customers | `localStorage["yaglob.demo.customers.v1"]` | May include user-created rows                  |
| Browser leads     | `localStorage["yaglob.demo.leads.v1"]`     | May include user-created rows                  |
| Browser deals     | `localStorage["yaglob.demo.deals.v1"]`     | May include user-created rows                  |

Seed files alone do **not** contain all browser-created records. Prefer a localStorage dump via `dumpCrmLocalStorageKeys()`.

## Target

- Reserved demo org: slug `yaglob-demo-crm`, id `11111111-1111-4111-8111-111111111101`
- Tables: `customers`, `leads`, `deals` (+ `data_import_batches`, `data_id_mappings`)
- New orgs from `provision_organization` start with **empty** CRM tables (no seed copy)

## Local artifacts

- SQL: `supabase/migrations/20261201103000_crm_leads_customers_deals.sql`
- Utility: `src/features/crm/migration/*`
- Business routes remain locked (`CRM_BUSINESS_ROUTES_ENABLED=false`)

## Backup / rollback

See `buildMigrationBackupManifest()`. Do not delete localStorage before verification. Rollback deletes only demo-org imported rows, never other tenants’ data.

## Approval gates

1. Apply SQL migration remotely
2. Import seed/localStorage plan into demo org only
3. Live auth + authz tests
4. Unlock CRM routes / wire Supabase as SoT (later Phase 6 integration)
