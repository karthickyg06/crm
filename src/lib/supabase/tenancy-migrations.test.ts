import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { MODULE_REGISTRY } from "@/features/auth/permissions";
import type { Database } from "@/types/database";

const migrationsDir = join(process.cwd(), "supabase", "migrations");

function readMigration(name: string) {
  return readFileSync(join(migrationsDir, name), "utf8");
}

describe("Phase 2/3 tenancy migrations (local artifacts)", () => {
  const files = existsSync(migrationsDir)
    ? readdirSync(migrationsDir)
        .filter((f) => f.endsWith(".sql"))
        .sort()
    : [];

  it("ships the expected UTC-timestamped migration set", () => {
    expect(files).toEqual([
      "20261130153309_revoke_rls_auto_enable_execute.sql",
      "20261130153310_tenancy_helpers.sql",
      "20261130153311_organizations_identity.sql",
      "20261130153312_rbac_tables.sql",
      "20261130153313_tenancy_rls_and_rpcs.sql",
      "20261201083000_public_auth_rpc_wrappers.sql",
      "20261201103000_crm_leads_customers_deals.sql",
    ]);
  });

  it("remediates rls_auto_enable execute grants without dropping the function", () => {
    const sql = readMigration(files[0]!);
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.rls_auto_enable/i);
    expect(sql).toMatch(/FROM anon/i);
    expect(sql).toMatch(/FROM authenticated/i);
    expect(sql).not.toMatch(/DROP FUNCTION public\.rls_auto_enable/i);
  });

  it("defines core tenancy tables with RLS enabled", () => {
    const identity = readMigration(files[2]!);
    for (const table of [
      "profiles",
      "organizations",
      "organization_settings",
      "organization_memberships",
      "invitations",
      "platform_administrators",
    ]) {
      expect(identity).toContain(`CREATE TABLE public.${table}`);
      expect(identity).toContain(
        `ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`,
      );
    }
  });

  it("stores invitation token hashes and never a raw token column", () => {
    const identity = readMigration(files[2]!);
    expect(identity).toContain("token_hash");
    expect(identity).not.toMatch(/\btoken\b\s+text/i);
    const rpcs = readMigration(files[4]!);
    expect(rpcs).toContain("app.hash_invitation_token");
    expect(rpcs).toContain("app.create_invitation");
    expect(rpcs).toContain("app.accept_invitation");
  });

  it("includes last-owner protection and secure provisioning", () => {
    const rpcs = readMigration(files[4]!);
    expect(rpcs).toContain("app.prevent_last_owner_loss");
    expect(rpcs).toContain("app.provision_organization");
    expect(rpcs).toContain("SECURITY DEFINER");
    expect(rpcs).toContain("SET search_path = public, pg_temp");
  });

  it("seeds permissions covering the application module registry", () => {
    const rbac = readMigration(files[3]!);
    for (const module of MODULE_REGISTRY) {
      expect(rbac).toContain(`'${module.id}'`);
      for (const action of module.actions) {
        expect(rbac).toContain(`'${action}'`);
      }
    }
  });

  it("exposes typed Database tables used by the tenancy model", () => {
    type OrgRow = Database["public"]["Tables"]["organizations"]["Row"];
    type MembershipRow =
      Database["public"]["Tables"]["organization_memberships"]["Row"];
    type LeadRow = Database["public"]["Tables"]["leads"]["Row"];
    const org: OrgRow = {
      id: "00000000-0000-0000-0000-000000000001",
      name: "Acme",
      slug: "acme",
      status: "active",
      industry: null,
      created_by: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    const membership: MembershipRow = {
      id: "00000000-0000-0000-0000-000000000002",
      organization_id: org.id,
      profile_id: "00000000-0000-0000-0000-000000000003",
      status: "active",
      is_owner: true,
      invited_by: null,
      created_at: org.created_at,
      updated_at: org.updated_at,
    };
    const lead: LeadRow = {
      id: "00000000-0000-0000-0000-000000000010",
      organization_id: org.id,
      legacy_id: "l1",
      name: "Sample Lead",
      company: "Sample Co",
      phone: "",
      email: "",
      source: "Website",
      status: "New",
      value: 0,
      next_follow_up_label: "",
      notes: "",
      owner_name: "",
      created_on_label: "",
      converted_customer_id: null,
      created_at: org.created_at,
      updated_at: org.updated_at,
    };
    expect(org.slug).toBe("acme");
    expect(membership.is_owner).toBe(true);
    expect(lead.organization_id).toBe(org.id);
  });

  it("includes a deferred security test script for post-apply verification", () => {
    const path = join(
      process.cwd(),
      "supabase",
      "tests",
      "tenancy_security.sql",
    );
    expect(existsSync(path)).toBe(true);
    const sql = readFileSync(path, "utf8");
    expect(sql).toMatch(/cross-tenant/i);
    expect(sql).toMatch(/Last-owner/i);
  });
});
