import type { Lead } from "@/features/crm/data";

import type { LeadRow, LeadWriteInput } from "./types";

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

/** Map a Supabase leads row to the existing Leads UI model. */
export function mapDbLeadToUi(row: LeadRow): Lead {
  return {
    id: asText(row.id),
    name: asText(row.name),
    company: asText(row.company),
    phone: asText(row.phone),
    email: asText(row.email),
    source: asText(row.source),
    status: asText(row.status) || "New",
    value: asNumber(row.value),
    nextFollowUp: asText(row.next_follow_up_label) || "—",
    notes: asText(row.notes),
    owner: asText(row.owner_name),
    createdOn: asText(row.created_on_label),
  };
}

export function mapDbLeadsToUi(rows: LeadRow[]): Lead[] {
  return rows.map(mapDbLeadToUi);
}

/** Map sanitized UI/write input to a Supabase insert payload (org injected by caller). */
export function mapWriteInputToInsert(
  input: LeadWriteInput,
  organizationId: string,
): Omit<LeadRow, "id" | "created_at" | "updated_at"> & {
  id?: string;
} {
  return {
    organization_id: organizationId,
    legacy_id: null,
    name: input.name,
    company: input.company,
    phone: input.phone,
    email: input.email,
    source: input.source,
    status: input.status,
    value: input.value,
    next_follow_up_label: input.nextFollowUp,
    notes: input.notes,
    owner_name: input.owner,
    created_on_label: input.createdOn,
    converted_customer_id: null,
  };
}

/** Map sanitized write input to an update payload (never includes organization_id). */
export function mapWriteInputToUpdate(
  input: LeadWriteInput,
): Pick<
  LeadRow,
  | "name"
  | "company"
  | "phone"
  | "email"
  | "source"
  | "status"
  | "value"
  | "next_follow_up_label"
  | "notes"
  | "owner_name"
  | "created_on_label"
> {
  return {
    name: input.name,
    company: input.company,
    phone: input.phone,
    email: input.email,
    source: input.source,
    status: input.status,
    value: input.value,
    next_follow_up_label: input.nextFollowUp,
    notes: input.notes,
    owner_name: input.owner,
    created_on_label: input.createdOn,
  };
}
