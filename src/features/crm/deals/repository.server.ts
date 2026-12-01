/**
 * Server-only deals repository. Uses the publishable-key client + RLS.
 * Never import this module from browser bundles.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import type { DealRow, DealWriteInput } from "./types";
import { DealsError } from "./types";
import { mapWriteInputToInsert, mapWriteInputToUpdate } from "./map";

const DEAL_SELECT =
  "id, organization_id, legacy_id, name, customer_id, customer_name, value, stage, closing_date, closing_date_label, probability, created_at, updated_at";

function assertOrganizationId(organizationId: string) {
  if (!organizationId.trim()) {
    throw new DealsError(
      "no_active_organization",
      "An active organization is required for deal operations.",
    );
  }
}

/**
 * Resolve optional customer_id against the active organization.
 * When only a customer name is provided, attempt a same-org company match.
 * Missing/unavailable customers do not invent ownership — id stays null.
 */
export async function resolveDealCustomerLink(
  client: SupabaseClient,
  organizationId: string,
  input: Pick<DealWriteInput, "customer" | "customerId">,
): Promise<string | null> {
  assertOrganizationId(organizationId);

  if (input.customerId) {
    const { data, error } = await client
      .from("customers")
      .select("id")
      .eq("id", input.customerId)
      .eq("organization_id", organizationId)
      .maybeSingle();

    if (error) {
      throw new DealsError(
        "query_failed",
        "Unable to verify the related customer for the active organization.",
      );
    }
    if (!data) {
      throw new DealsError(
        "validation_failed",
        "Related customer was not found in the active organization.",
      );
    }
    return data.id as string;
  }

  const company = input.customer.trim();
  if (!company) return null;

  const { data, error } = await client
    .from("customers")
    .select("id")
    .eq("organization_id", organizationId)
    .eq("company", company)
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new DealsError(
      "query_failed",
      "Unable to resolve the related customer for the active organization.",
    );
  }

  return data ? (data.id as string) : null;
}

export async function listDealsForOrganization(
  client: SupabaseClient,
  organizationId: string,
): Promise<DealRow[]> {
  assertOrganizationId(organizationId);

  const { data, error } = await client
    .from("deals")
    .select(DEAL_SELECT)
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new DealsError(
      "query_failed",
      "Unable to load deals for the active organization.",
    );
  }

  return (data ?? []) as DealRow[];
}

export async function getDealForOrganization(
  client: SupabaseClient,
  organizationId: string,
  dealId: string,
): Promise<DealRow> {
  assertOrganizationId(organizationId);

  const { data, error } = await client
    .from("deals")
    .select(DEAL_SELECT)
    .eq("id", dealId)
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (error) {
    throw new DealsError(
      "query_failed",
      "Unable to load the deal for the active organization.",
    );
  }
  if (!data) {
    throw new DealsError(
      "not_found",
      "Deal was not found in the active organization.",
    );
  }

  return data as DealRow;
}

export async function createDealForOrganization(
  client: SupabaseClient,
  organizationId: string,
  input: DealWriteInput,
): Promise<DealRow> {
  assertOrganizationId(organizationId);

  const customerId = await resolveDealCustomerLink(
    client,
    organizationId,
    input,
  );
  const payload = mapWriteInputToInsert(input, organizationId, customerId);
  const { data, error } = await client
    .from("deals")
    .insert(payload)
    .select(DEAL_SELECT)
    .single();

  if (error || !data) {
    throw new DealsError(
      "mutation_failed",
      "Unable to create the deal for the active organization.",
    );
  }

  return data as DealRow;
}

export async function updateDealForOrganization(
  client: SupabaseClient,
  organizationId: string,
  dealId: string,
  input: DealWriteInput,
): Promise<DealRow> {
  assertOrganizationId(organizationId);

  const customerId = await resolveDealCustomerLink(
    client,
    organizationId,
    input,
  );
  const payload = mapWriteInputToUpdate(input, customerId);
  const { data, error } = await client
    .from("deals")
    .update(payload)
    .eq("id", dealId)
    .eq("organization_id", organizationId)
    .select(DEAL_SELECT)
    .maybeSingle();

  if (error) {
    throw new DealsError(
      "mutation_failed",
      "Unable to update the deal for the active organization.",
    );
  }
  if (!data) {
    throw new DealsError(
      "not_found",
      "Deal was not found in the active organization.",
    );
  }

  return data as DealRow;
}

export async function updateDealStageForOrganization(
  client: SupabaseClient,
  organizationId: string,
  dealId: string,
  stage: string,
): Promise<DealRow> {
  assertOrganizationId(organizationId);

  const { data, error } = await client
    .from("deals")
    .update({ stage })
    .eq("id", dealId)
    .eq("organization_id", organizationId)
    .select(DEAL_SELECT)
    .maybeSingle();

  if (error) {
    throw new DealsError(
      "mutation_failed",
      "Unable to update the deal stage for the active organization.",
    );
  }
  if (!data) {
    throw new DealsError(
      "not_found",
      "Deal was not found in the active organization.",
    );
  }

  return data as DealRow;
}

export async function deleteDealForOrganization(
  client: SupabaseClient,
  organizationId: string,
  dealId: string,
): Promise<void> {
  assertOrganizationId(organizationId);

  const { data, error } = await client
    .from("deals")
    .delete()
    .eq("id", dealId)
    .eq("organization_id", organizationId)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new DealsError(
      "mutation_failed",
      "Unable to delete the deal for the active organization.",
    );
  }
  if (!data) {
    throw new DealsError(
      "not_found",
      "Deal was not found in the active organization.",
    );
  }
}
