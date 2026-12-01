import type { Customer, Deal, Lead } from "@/features/crm/data";

export type CrmExportBundle = {
  version: 1;
  exportedAt: string;
  projectRef: string;
  sourceKind: "demo-seed" | "localstorage-export" | "manual-json";
  storageKeys: {
    customers: string;
    leads: string;
    deals: string;
  };
  customers: Customer[];
  leads: Lead[];
  deals: Deal[];
};

export type MappedCustomerRow = {
  id: string;
  organization_id: string;
  legacy_id: string;
  name: string;
  company: string;
  phone: string;
  whatsapp_number: string;
  email: string;
  business_total: number;
  outstanding: number;
  status: string;
  industry: string;
  deals_count: number;
  owner_name: string;
  created_on_label: string;
  billing_address: string;
  shipping_address: string;
  gstin: string;
  notes: string;
};

export type MappedLeadRow = {
  id: string;
  organization_id: string;
  legacy_id: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  source: string;
  status: string;
  value: number;
  next_follow_up_label: string;
  notes: string;
  owner_name: string;
  created_on_label: string;
  converted_customer_id: string | null;
};

export type MappedDealRow = {
  id: string;
  organization_id: string;
  legacy_id: string;
  name: string;
  customer_id: string | null;
  customer_name: string;
  value: number;
  stage: string;
  closing_date: string | null;
  closing_date_label: string;
  probability: number;
};

export type IdMappingEntry = {
  entity: "customer" | "lead" | "deal";
  legacy_id: string;
  supabase_id: string;
};

export type CrmImportPlan = {
  organizationId: string;
  organizationSlug: string;
  sourceKind: CrmExportBundle["sourceKind"];
  contentHash: string;
  customers: MappedCustomerRow[];
  leads: MappedLeadRow[];
  deals: MappedDealRow[];
  idMappings: IdMappingEntry[];
  unresolvedDealCustomers: string[];
  duplicateLegacyIds: string[];
};

export type MigrationBackupManifest = {
  createdAt: string;
  projectRef: string;
  demoOrgId: string;
  includesLocalStorageKeys: string[];
  rollbackSteps: string[];
};
