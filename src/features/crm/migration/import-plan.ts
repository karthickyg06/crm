import { DEMO_ORG_ID, DEMO_ORG_SLUG } from "./constants";
import { contentHash } from "./hash";
import {
  buildCustomerLookup,
  buildIdMappings,
  mapCustomerRow,
  mapDealRow,
  mapLeadRow,
} from "./transform";
import type { CrmExportBundle, CrmImportPlan } from "./types";

function findDuplicateLegacyIds(ids: string[]): string[] {
  const seen = new Set<string>();
  const dupes = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) dupes.add(id);
    seen.add(id);
  }
  return [...dupes];
}

/**
 * Builds a repeatable, idempotent import plan for the reserved demo org.
 * Does NOT write to Supabase — Phase 6A preparation only.
 */
export function buildCrmImportPlan(
  bundle: CrmExportBundle,
  options?: { organizationId?: string; organizationSlug?: string },
): CrmImportPlan {
  const organizationId = options?.organizationId ?? DEMO_ORG_ID;
  const organizationSlug = options?.organizationSlug ?? DEMO_ORG_SLUG;

  if (organizationSlug !== DEMO_ORG_SLUG && !options?.organizationId) {
    throw new Error(
      "Refusing to target a non-demo organization without an explicit organizationId.",
    );
  }

  const duplicateLegacyIds = [
    ...findDuplicateLegacyIds(bundle.customers.map((row) => row.id)).map(
      (id) => `customer:${id}`,
    ),
    ...findDuplicateLegacyIds(bundle.leads.map((row) => row.id)).map(
      (id) => `lead:${id}`,
    ),
    ...findDuplicateLegacyIds(bundle.deals.map((row) => row.id)).map(
      (id) => `deal:${id}`,
    ),
  ];

  const customers = bundle.customers.map((customer) =>
    mapCustomerRow(customer, organizationId),
  );
  const lookup = buildCustomerLookup(customers);
  const emailOrCompany = new Map<string, string>([
    ...lookup.byEmail,
    ...lookup.byCompany,
  ]);

  const leads = bundle.leads.map((lead) =>
    mapLeadRow(lead, organizationId, emailOrCompany),
  );
  const deals = bundle.deals.map((deal) =>
    mapDealRow(deal, organizationId, lookup.byCompany),
  );

  const unresolvedDealCustomers = [
    ...new Set(
      deals
        .filter((deal) => !deal.customer_id)
        .map((deal) => deal.customer_name)
        .filter(Boolean),
    ),
  ];

  const idMappings = buildIdMappings({ customers, leads, deals });
  const hash = contentHash({
    organizationId,
    sourceKind: bundle.sourceKind,
    customers,
    leads,
    deals,
  });

  return {
    organizationId,
    organizationSlug,
    sourceKind: bundle.sourceKind,
    contentHash: hash,
    customers,
    leads,
    deals,
    idMappings,
    unresolvedDealCustomers,
    duplicateLegacyIds,
  };
}

/** SQL preview statements for approved apply (not executed here). */
export function renderImportPlanSqlPreview(plan: CrmImportPlan): string {
  const lines = [
    `-- Phase 6 import preview for ${plan.organizationSlug}`,
    `-- content_hash=${plan.contentHash}`,
    `-- customers=${plan.customers.length} leads=${plan.leads.length} deals=${plan.deals.length}`,
    `-- SKIP if data_import_batches already has this content_hash for the org.`,
    `BEGIN;`,
    `-- insert customers / leads / deals using ON CONFLICT (organization_id, legacy_id) DO NOTHING`,
    `-- insert data_id_mappings`,
    `-- insert data_import_batches status=applied`,
    `COMMIT;`,
  ];
  return lines.join("\n");
}
