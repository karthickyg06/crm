/** Confirmed CRM project for Phase 6 migration targeting. */
export const PHASE6_PROJECT_REF = "jurfixizjquipugmgqtc";

/** Reserved demo organization — never used for real customer tenants. */
export const DEMO_ORG_ID = "11111111-1111-4111-8111-111111111101";
export const DEMO_ORG_SLUG = "yaglob-demo-crm";
export const DEMO_ORG_NAME = "Yaglob Demo CRM";

/** localStorage keys used by demoStore (browser-created records live here). */
export const CRM_STORAGE_KEYS = {
  customers: "yaglob.demo.customers.v1",
  leads: "yaglob.demo.leads.v1",
  deals: "yaglob.demo.deals.v1",
  state: "yaglob.demo.state.v3",
} as const;

export const PHASE6A_MIGRATION_FILE =
  "20261201103000_crm_leads_customers_deals.sql";
