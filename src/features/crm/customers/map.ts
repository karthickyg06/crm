import type { Customer } from "@/features/crm/data";

import type { CustomerRow, CustomerWriteInput } from "./types";

function asNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function asText(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value;
  if (value == null) return fallback;
  return String(value);
}

/** Map a Supabase customers row to the existing Customers UI model. */
export function mapDbCustomerToUi(row: CustomerRow): Customer {
  return {
    id: asText(row.id),
    name: asText(row.name),
    company: asText(row.company),
    phone: asText(row.phone),
    whatsappNumber: asText(row.whatsapp_number) || asText(row.phone),
    email: asText(row.email),
    business: asNumber(row.business_total),
    outstanding: asNumber(row.outstanding),
    status: asText(row.status) || "Active",
    industry: asText(row.industry) || "Services",
    deals: asNumber(row.deals_count),
    owner: asText(row.owner_name),
    createdOn: asText(row.created_on_label),
    billingAddress: asText(row.billing_address),
    shippingAddress: asText(row.shipping_address),
    gstin: asText(row.gstin),
    notes: asText(row.notes),
  };
}

export function mapDbCustomersToUi(rows: CustomerRow[]): Customer[] {
  return rows.map(mapDbCustomerToUi);
}

/** Map sanitized UI/write input to a Supabase insert payload (org injected by caller). */
export function mapWriteInputToInsert(
  input: CustomerWriteInput,
  organizationId: string,
): Omit<CustomerRow, "id" | "created_at" | "updated_at"> & {
  id?: string;
} {
  return {
    organization_id: organizationId,
    legacy_id: null,
    name: input.name,
    company: input.company,
    phone: input.phone,
    whatsapp_number: input.whatsappNumber || input.phone,
    email: input.email,
    business_total: input.business,
    outstanding: input.outstanding,
    status: input.status,
    industry: input.industry,
    deals_count: input.deals,
    owner_name: input.owner,
    created_on_label: input.createdOn,
    billing_address: input.billingAddress,
    shipping_address: input.shippingAddress,
    gstin: input.gstin,
    notes: input.notes,
  };
}

/** Map sanitized write input to an update payload (never includes organization_id). */
export function mapWriteInputToUpdate(
  input: CustomerWriteInput,
): Pick<
  CustomerRow,
  | "name"
  | "company"
  | "phone"
  | "whatsapp_number"
  | "email"
  | "business_total"
  | "outstanding"
  | "status"
  | "industry"
  | "deals_count"
  | "owner_name"
  | "created_on_label"
  | "billing_address"
  | "shipping_address"
  | "gstin"
  | "notes"
> {
  return {
    name: input.name,
    company: input.company,
    phone: input.phone,
    whatsapp_number: input.whatsappNumber || input.phone,
    email: input.email,
    business_total: input.business,
    outstanding: input.outstanding,
    status: input.status,
    industry: input.industry,
    deals_count: input.deals,
    owner_name: input.owner,
    created_on_label: input.createdOn,
    billing_address: input.billingAddress,
    shipping_address: input.shippingAddress,
    gstin: input.gstin,
    notes: input.notes,
  };
}
