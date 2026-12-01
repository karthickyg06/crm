# Phase 2–3 — Multi-tenant architecture and schema

Confirmed project: `jurfixizjquipugmgqtc`  
Status: **Applied and verified on remote `jurfixizjquipugmgqtc` (Phase 2–3 complete)**

## Schema diagram

```mermaid
erDiagram
  authUsers ||--|| profiles : "id"
  profiles ||--o{ organization_memberships : has
  organizations ||--o{ organization_memberships : has
  organizations ||--|| organization_settings : has
  organizations ||--o{ invitations : sends
  organizations ||--o{ roles : "custom"
  profiles ||--o| platform_administrators : elevates
  roles ||--o{ role_permissions : grants
  permissions ||--o{ role_permissions : granted
  organization_memberships ||--o{ membership_roles : assigned
  roles ||--o{ membership_roles : assigned
```

## Tables

| Table | Purpose |
|-------|---------|
| profiles | App user profile (`auth.users` 1:1) |
| organizations | Tenant root |
| organization_settings | Org preferences |
| organization_memberships | User↔org with `is_owner` + status |
| invitations | Hashed single-use invites |
| permissions | Global module/action catalog |
| roles | System templates + org custom roles |
| role_permissions | Role grants |
| membership_roles | Membership↔role (tenant-scoped FK) |
| platform_administrators | Platform-level admins (not org roles) |

## Security policy matrix

| Object | SELECT | INSERT | UPDATE | DELETE |
|--------|--------|--------|--------|--------|
| profiles | self / same-org / platform | self | self / platform | deny |
| organizations | member / platform | via `provision_organization` (definer) + restricted policy | owner / platform | deny |
| organization_settings | member | owner | settings.edit / owner | deny |
| organization_memberships | same-org | owner / admin-access.create | owner / admin-access.edit | deny (status updates) |
| invitations | org admin | org admin / RPC | org admin | deny |
| permissions | authenticated | deny | deny | deny |
| roles | system + member org | custom org admin | custom org admin | custom org admin |
| membership_roles | same-org | org admin | — | org admin |
| platform_administrators | self / platform | deny (service) | deny | deny |

Membership checks use `SECURITY DEFINER` helpers (`app.is_org_member`, etc.) to avoid recursive RLS.

## Invitations

- Raw token returned once from `app.create_invitation`
- Only `token_hash` (SHA-256) stored
- Expiry enforced; single accept; email must match signed-in profile
- Owner role cannot be invited

## Last-owner protection

Trigger `organization_memberships_prevent_last_owner` blocks demote/suspend/delete of the last active owner.

## `rls_auto_enable` remediation

Function is an event-trigger helper (`ensure_rls`). Migration revokes `EXECUTE` from `PUBLIC` / `anon` / `authenticated` while keeping the event trigger.

## Deferred CRM / ERP tables (later phases)

Designed, not created now:

- CRM: `customers`, `leads`, `deals` (+ later activities/notes)
- ERP: `products`, `vendors`, `quotations`/`quotation_items`, `invoices`/`invoice_items`, `payments`, `purchase_orders`/`items`, `stock_movements`
- Every business table will include `organization_id` + composite tenant FKs + RLS using `app.is_org_member` / permission helpers

## Migrations (local)

1. `20261130153309_revoke_rls_auto_enable_execute.sql`
2. `20261130153310_tenancy_helpers.sql`
3. `20261130153311_organizations_identity.sql`
4. `20261130153312_rbac_tables.sql`
5. `20261130153313_tenancy_rls_and_rpcs.sql`
