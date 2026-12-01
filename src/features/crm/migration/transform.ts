import type { Customer, Deal, Lead } from "@/features/crm/data";

import { DEMO_ORG_ID } from "./constants";
import { deterministicUuid } from "./id-map";
import type {
  IdMappingEntry,
  MappedCustomerRow,
  MappedDealRow,
  MappedLeadRow,
} from "./types";

export function mapCustomerRow(
  customer: Customer,
  organizationId = DEMO_ORG_ID,
): MappedCustomerRow {
  return {
    id: deterministicUuid("customer", customer.id),
    organization_id: organizationId,
    legacy_id: customer.id,
    name: customer.name,
    company: customer.company,
    phone: customer.phone,
    whatsapp_number: customer.whatsappNumber || customer.phone,
    email: customer.email,
    business_total: customer.business,
    outstanding: customer.outstanding,
    status: customer.status,
    industry: customer.industry,
    deals_count: customer.deals,
    owner_name: customer.owner,
    created_on_label: customer.createdOn,
    billing_address: customer.billingAddress,
    shipping_address: customer.shippingAddress,
    gstin: customer.gstin,
    notes: customer.notes,
  };
}

export function mapLeadRow(
  lead: Lead,
  organizationId = DEMO_ORG_ID,
  customerIdByEmailOrCompany: Map<string, string>,
): MappedLeadRow {
  const emailKey = lead.email.trim().toLowerCase();
  const companyKey = `company:${lead.company.trim().toLowerCase()}`;
  const converted =
    lead.status.toLowerCase() === "converted"
      ? (customerIdByEmailOrCompany.get(emailKey) ??
        customerIdByEmailOrCompany.get(companyKey) ??
        null)
      : null;

  return {
    id: deterministicUuid("lead", lead.id),
    organization_id: organizationId,
    legacy_id: lead.id,
    name: lead.name,
    company: lead.company,
    phone: lead.phone,
    email: lead.email,
    source: lead.source,
    status: lead.status,
    value: lead.value,
    next_follow_up_label: lead.nextFollowUp,
    notes: lead.notes,
    owner_name: lead.owner,
    created_on_label: lead.createdOn,
    converted_customer_id: converted,
  };
}

function parseClosingDate(label: string): string | null {
  const trimmed = label.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed).toISOString().slice(0, 10);
}

export function mapDealRow(
  deal: Deal,
  organizationId = DEMO_ORG_ID,
  customerIdByCompany: Map<string, string>,
): MappedDealRow {
  const companyKey = deal.customer.trim().toLowerCase();
  return {
    id: deterministicUuid("deal", deal.id),
    organization_id: organizationId,
    legacy_id: deal.id,
    name: deal.name,
    customer_id: customerIdByCompany.get(companyKey) ?? null,
    customer_name: deal.customer,
    value: deal.value,
    stage: deal.stage,
    closing_date: parseClosingDate(deal.closingDate),
    closing_date_label: deal.closingDate,
    probability: deal.probability,
  };
}

export function buildCustomerLookup(customers: MappedCustomerRow[]) {
  const byEmail = new Map<string, string>();
  const byCompany = new Map<string, string>();
  for (const customer of customers) {
    if (customer.email) {
      byEmail.set(customer.email.trim().toLowerCase(), customer.id);
    }
    if (customer.company) {
      byCompany.set(customer.company.trim().toLowerCase(), customer.id);
      byCompany.set(
        `company:${customer.company.trim().toLowerCase()}`,
        customer.id,
      );
    }
  }
  return { byEmail, byCompany };
}

export function buildIdMappings(input: {
  customers: MappedCustomerRow[];
  leads: MappedLeadRow[];
  deals: MappedDealRow[];
}): IdMappingEntry[] {
  return [
    ...input.customers.map((row) => ({
      entity: "customer" as const,
      legacy_id: row.legacy_id,
      supabase_id: row.id,
    })),
    ...input.leads.map((row) => ({
      entity: "lead" as const,
      legacy_id: row.legacy_id,
      supabase_id: row.id,
    })),
    ...input.deals.map((row) => ({
      entity: "deal" as const,
      legacy_id: row.legacy_id,
      supabase_id: row.id,
    })),
  ];
}
