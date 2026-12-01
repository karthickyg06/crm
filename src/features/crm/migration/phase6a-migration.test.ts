import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { customerSeed, dealSeed, leadSeed } from "@/features/crm/data";
import { CRM_BUSINESS_ROUTES_ENABLED } from "@/features/auth/rbac/gates";

import { buildMigrationBackupManifest } from "./backup";
import {
  CRM_STORAGE_KEYS,
  DEMO_ORG_ID,
  DEMO_ORG_SLUG,
  PHASE6A_MIGRATION_FILE,
  PHASE6_PROJECT_REF,
} from "./constants";
import {
  buildCrmExportBundle,
  buildSeedOnlyExportBundle,
  dumpCrmLocalStorageKeys,
} from "./export-local";
import { contentHash } from "./hash";
import { deterministicUuid } from "./id-map";
import { buildCrmImportPlan, renderImportPlanSqlPreview } from "./import-plan";

describe("Phase 6A CRM migration preparation", () => {
  it("keeps business routes locked during preparation", () => {
    expect(CRM_BUSINESS_ROUTES_ENABLED).toBe(false);
  });

  it("ships the CRM schema migration file locally", () => {
    const migrationsDir = join(process.cwd(), "supabase", "migrations");
    const files = readdirSync(migrationsDir)
      .filter((file) => file.endsWith(".sql"))
      .sort();
    expect(files).toContain(PHASE6A_MIGRATION_FILE);
    const sql = readFileSync(
      join(migrationsDir, PHASE6A_MIGRATION_FILE),
      "utf8",
    );
    expect(sql).toContain("CREATE TABLE IF NOT EXISTS public.customers");
    expect(sql).toContain("CREATE TABLE IF NOT EXISTS public.leads");
    expect(sql).toContain("CREATE TABLE IF NOT EXISTS public.deals");
    expect(sql).toContain("FORCE ROW LEVEL SECURITY");
    expect(sql).toContain(DEMO_ORG_SLUG);
    expect(sql).toContain(DEMO_ORG_ID);
    expect(sql).toMatch(/has_org_permission\(organization_id, 'leads'/);
    expect(sql).toMatch(/has_org_permission\(organization_id, 'customers'/);
    expect(sql).toMatch(/has_org_permission\(organization_id, 'deals'/);
    expect(sql).not.toMatch(/INSERT INTO public\.customers/i);
    expect(sql).not.toMatch(/INSERT INTO public\.leads/i);
    expect(sql).not.toMatch(/INSERT INTO public\.deals/i);
  });

  it("exports seed baseline with preserved counts and ids", () => {
    const bundle = buildSeedOnlyExportBundle(new Date("2026-12-01T00:00:00Z"));
    expect(bundle.projectRef).toBe(PHASE6_PROJECT_REF);
    expect(bundle.sourceKind).toBe("demo-seed");
    expect(bundle.customers).toHaveLength(customerSeed.length);
    expect(bundle.leads).toHaveLength(leadSeed.length);
    expect(bundle.deals).toHaveLength(dealSeed.length);
    expect(bundle.customers[0]?.id).toBe("c1");
    expect(bundle.leads[0]?.id).toBe("l1");
    expect(bundle.deals[0]?.id).toBe("d1");
    expect(bundle.customers[0]?.company).toBe(customerSeed[0]?.company);
  });

  it("prefers localStorage snapshot over seed when browser keys exist", () => {
    const customCustomer = {
      ...customerSeed[0]!,
      id: "c-browser-1",
      company: "Browser Created Co",
    };
    const bundle = buildCrmExportBundle({
      localStorage: {
        [CRM_STORAGE_KEYS.customers]: JSON.stringify([customCustomer]),
        [CRM_STORAGE_KEYS.leads]: JSON.stringify(leadSeed),
        [CRM_STORAGE_KEYS.deals]: JSON.stringify(dealSeed),
      },
    });
    expect(bundle.sourceKind).toBe("localstorage-export");
    expect(bundle.customers).toHaveLength(1);
    expect(bundle.customers[0]?.id).toBe("c-browser-1");
  });

  it("builds deterministic id mappings and import plan for demo org only", () => {
    const bundle = buildSeedOnlyExportBundle();
    const plan = buildCrmImportPlan(bundle);
    expect(plan.organizationId).toBe(DEMO_ORG_ID);
    expect(plan.organizationSlug).toBe(DEMO_ORG_SLUG);
    expect(plan.customers).toHaveLength(customerSeed.length);
    expect(plan.leads).toHaveLength(leadSeed.length);
    expect(plan.deals).toHaveLength(dealSeed.length);
    expect(plan.duplicateLegacyIds).toEqual([]);
    expect(plan.idMappings).toHaveLength(
      customerSeed.length + leadSeed.length + dealSeed.length,
    );
    expect(deterministicUuid("customer", "c1")).toBe(plan.customers[0]?.id);
    expect(
      plan.customers.every((row) => row.organization_id === DEMO_ORG_ID),
    ).toBe(true);
    const again = buildCrmImportPlan(bundle);
    expect(again.contentHash).toBe(plan.contentHash);
    expect(contentHash({ a: 1 })).toBe(contentHash({ a: 1 }));
  });

  it("preserves deal customer names and links by company when possible", () => {
    const plan = buildCrmImportPlan(buildSeedOnlyExportBundle());
    const fieldwork = plan.deals.find((deal) => deal.legacy_id === "d6");
    expect(fieldwork?.customer_name).toBe("Fieldwork Labs");
    expect(fieldwork?.customer_id).toBeTruthy();
    expect(renderImportPlanSqlPreview(plan)).toContain(plan.contentHash);
  });

  it("documents backup/rollback without deleting localStorage first", () => {
    const manifest = buildMigrationBackupManifest(
      new Date("2026-12-01T00:00:00Z"),
    );
    expect(manifest.projectRef).toBe(PHASE6_PROJECT_REF);
    expect(manifest.includesLocalStorageKeys).toEqual(
      Object.values(CRM_STORAGE_KEYS),
    );
    expect(manifest.rollbackSteps.join(" ")).toMatch(/localStorage untouched/i);
    expect(manifest.rollbackSteps.join(" ")).toMatch(/Never copy demo rows/i);
  });

  it("provides a localStorage dump helper for inaccessible browser state", () => {
    const dump = dumpCrmLocalStorageKeys((key) =>
      key === CRM_STORAGE_KEYS.leads ? JSON.stringify(leadSeed) : null,
    );
    expect(dump[CRM_STORAGE_KEYS.leads]).toContain("l1");
    expect(
      existsSync(
        join(process.cwd(), "docs/architecture/phase-6a-crm-migration.md"),
      ),
    ).toBe(true);
  });
});
