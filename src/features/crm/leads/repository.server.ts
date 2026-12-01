/**
 * Server-only leads repository. Uses the publishable-key client + RLS.
 * Never import this module from browser bundles.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import type { LeadRow, LeadWriteInput } from "./types";
import { LeadsError } from "./types";
import { mapWriteInputToInsert, mapWriteInputToUpdate } from "./map";

const LEAD_SELECT =
  "id, organization_id, legacy_id, name, company, phone, email, source, status, value, next_follow_up_label, notes, owner_name, created_on_label, converted_customer_id, created_at, updated_at";

function assertOrganizationId(organizationId: string) {
  if (!organizationId.trim()) {
    throw new LeadsError(
      "no_active_organization",
      "An active organization is required for lead operations.",
    );
  }
}

export async function listLeadsForOrganization(
  client: SupabaseClient,
  organizationId: string,
): Promise<LeadRow[]> {
  assertOrganizationId(organizationId);

  const { data, error } = await client
    .from("leads")
    .select(LEAD_SELECT)
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new LeadsError(
      "query_failed",
      "Unable to load leads for the active organization.",
    );
  }

  return (data ?? []) as LeadRow[];
}

export async function createLeadForOrganization(
  client: SupabaseClient,
  organizationId: string,
  input: LeadWriteInput,
): Promise<LeadRow> {
  assertOrganizationId(organizationId);

  const payload = mapWriteInputToInsert(input, organizationId);
  const { data, error } = await client
    .from("leads")
    .insert(payload)
    .select(LEAD_SELECT)
    .single();

  if (error || !data) {
    throw new LeadsError(
      "mutation_failed",
      "Unable to create the lead for the active organization.",
    );
  }

  return data as LeadRow;
}

export async function updateLeadForOrganization(
  client: SupabaseClient,
  organizationId: string,
  leadId: string,
  input: LeadWriteInput,
): Promise<LeadRow> {
  assertOrganizationId(organizationId);

  const payload = mapWriteInputToUpdate(input);
  const { data, error } = await client
    .from("leads")
    .update(payload)
    .eq("id", leadId)
    .eq("organization_id", organizationId)
    .select(LEAD_SELECT)
    .maybeSingle();

  if (error) {
    throw new LeadsError(
      "mutation_failed",
      "Unable to update the lead for the active organization.",
    );
  }
  if (!data) {
    throw new LeadsError(
      "not_found",
      "Lead was not found in the active organization.",
    );
  }

  return data as LeadRow;
}

export async function deleteLeadForOrganization(
  client: SupabaseClient,
  organizationId: string,
  leadId: string,
): Promise<void> {
  assertOrganizationId(organizationId);

  const { data, error } = await client
    .from("leads")
    .delete()
    .eq("id", leadId)
    .eq("organization_id", organizationId)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new LeadsError(
      "mutation_failed",
      "Unable to delete the lead for the active organization.",
    );
  }
  if (!data) {
    throw new LeadsError(
      "not_found",
      "Lead was not found in the active organization.",
    );
  }
}
