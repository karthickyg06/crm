import type { Deal } from "@/features/crm/data";

import type { DealRow, DealWriteInput } from "./types";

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

function asInteger(value: unknown): number {
  return Math.floor(asNumber(value));
}

/** Parse UI closing date into a YYYY-MM-DD date or null for the DB column. */
export function parseClosingDate(label: string): string | null {
  const trimmed = label.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed).toISOString().slice(0, 10);
}

/** Map a Supabase deals row to the existing Deals UI model. */
export function mapDbDealToUi(row: DealRow): Deal {
  return {
    id: asText(row.id),
    name: asText(row.name),
    customer: asText(row.customer_name),
    value: asNumber(row.value),
    stage: asText(row.stage) || "New",
    closingDate:
      asText(row.closing_date_label) || asText(row.closing_date) || "",
    probability: asInteger(row.probability),
  };
}

export function mapDbDealsToUi(rows: DealRow[]): Deal[] {
  return rows.map(mapDbDealToUi);
}

/** Map sanitized UI/write input to a Supabase insert payload (org + customer link injected by caller). */
export function mapWriteInputToInsert(
  input: DealWriteInput,
  organizationId: string,
  customerId: string | null,
): Omit<DealRow, "id" | "created_at" | "updated_at"> & {
  id?: string;
} {
  return {
    organization_id: organizationId,
    legacy_id: null,
    name: input.name,
    customer_id: customerId,
    customer_name: input.customer,
    value: input.value,
    stage: input.stage,
    closing_date: parseClosingDate(input.closingDate),
    closing_date_label: input.closingDate,
    probability: input.probability,
  };
}

/** Map sanitized write input to an update payload (never includes organization_id). */
export function mapWriteInputToUpdate(
  input: DealWriteInput,
  customerId: string | null,
): Pick<
  DealRow,
  | "name"
  | "customer_id"
  | "customer_name"
  | "value"
  | "stage"
  | "closing_date"
  | "closing_date_label"
  | "probability"
> {
  return {
    name: input.name,
    customer_id: customerId,
    customer_name: input.customer,
    value: input.value,
    stage: input.stage,
    closing_date: parseClosingDate(input.closingDate),
    closing_date_label: input.closingDate,
    probability: input.probability,
  };
}
