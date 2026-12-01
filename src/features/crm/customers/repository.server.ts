/**
 * Server-only customers repository. Uses the publishable-key client + RLS.
 * Never import this module from browser bundles.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import type { CustomerRow, CustomerWriteInput } from "./types";
import { CustomersError } from "./types";
import { mapWriteInputToInsert, mapWriteInputToUpdate } from "./map";

const CUSTOMER_SELECT =
  "id, organization_id, legacy_id, name, company, phone, whatsapp_number, email, business_total, outstanding, status, industry, deals_count, owner_name, created_on_label, billing_address, shipping_address, gstin, notes, created_at, updated_at";

function assertOrganizationId(organizationId: string) {
  if (!organizationId.trim()) {
    throw new CustomersError(
      "no_active_organization",
      "An active organization is required for customer operations.",
    );
  }
}

export async function listCustomersForOrganization(
  client: SupabaseClient,
  organizationId: string,
): Promise<CustomerRow[]> {
  assertOrganizationId(organizationId);

  const { data, error } = await client
    .from("customers")
    .select(CUSTOMER_SELECT)
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new CustomersError(
      "query_failed",
      "Unable to load customers for the active organization.",
    );
  }

  return (data ?? []) as CustomerRow[];
}

export async function getCustomerForOrganization(
  client: SupabaseClient,
  organizationId: string,
  customerId: string,
): Promise<CustomerRow> {
  assertOrganizationId(organizationId);

  const { data, error } = await client
    .from("customers")
    .select(CUSTOMER_SELECT)
    .eq("id", customerId)
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (error) {
    throw new CustomersError(
      "query_failed",
      "Unable to load the customer for the active organization.",
    );
  }
  if (!data) {
    throw new CustomersError(
      "not_found",
      "Customer was not found in the active organization.",
    );
  }

  return data as CustomerRow;
}

export async function createCustomerForOrganization(
  client: SupabaseClient,
  organizationId: string,
  input: CustomerWriteInput,
): Promise<CustomerRow> {
  assertOrganizationId(organizationId);

  const payload = mapWriteInputToInsert(input, organizationId);
  const { data, error } = await client
    .from("customers")
    .insert(payload)
    .select(CUSTOMER_SELECT)
    .single();

  if (error || !data) {
    throw new CustomersError(
      "mutation_failed",
      "Unable to create the customer for the active organization.",
    );
  }

  return data as CustomerRow;
}

export async function updateCustomerForOrganization(
  client: SupabaseClient,
  organizationId: string,
  customerId: string,
  input: CustomerWriteInput,
): Promise<CustomerRow> {
  assertOrganizationId(organizationId);

  const payload = mapWriteInputToUpdate(input);
  const { data, error } = await client
    .from("customers")
    .update(payload)
    .eq("id", customerId)
    .eq("organization_id", organizationId)
    .select(CUSTOMER_SELECT)
    .maybeSingle();

  if (error) {
    throw new CustomersError(
      "mutation_failed",
      "Unable to update the customer for the active organization.",
    );
  }
  if (!data) {
    throw new CustomersError(
      "not_found",
      "Customer was not found in the active organization.",
    );
  }

  return data as CustomerRow;
}

export async function deleteCustomerForOrganization(
  client: SupabaseClient,
  organizationId: string,
  customerId: string,
): Promise<void> {
  assertOrganizationId(organizationId);

  const { data, error } = await client
    .from("customers")
    .delete()
    .eq("id", customerId)
    .eq("organization_id", organizationId)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new CustomersError(
      "mutation_failed",
      "Unable to delete the customer for the active organization.",
    );
  }
  if (!data) {
    throw new CustomersError(
      "not_found",
      "Customer was not found in the active organization.",
    );
  }
}
