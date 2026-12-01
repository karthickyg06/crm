/**
 * Browser-safe Customers data facade.
 * Demo mode → demoStore. Supabase mode → server CRUD (no localStorage fallback).
 * Import remains demo-only until separately approved.
 */

import type { Customer } from "@/features/crm/data";
import {
  getCustomerById,
  loadCustomers,
  recomputeCustomerOutstanding,
  saveCustomers,
  upsertCustomer,
} from "@/features/erp/demoStore";
import { getAppMode, isDemoMode, isSupabaseMode } from "@/lib/supabase/mode";

import {
  createCustomerForActiveOrg,
  deleteCustomerForActiveOrg,
  getCustomerForActiveOrg,
  listCustomersForActiveOrg,
  updateCustomerForActiveOrg,
} from "./server-fns";
import {
  CustomersError,
  SUPABASE_CUSTOMERS_IMPORT_DISABLED_MESSAGE,
  type CustomerWriteInput,
} from "./types";
import { assertCustomerId, sanitizeCustomerWriteInput } from "./validate";

export {
  CustomersError,
  SUPABASE_CUSTOMERS_IMPORT_DISABLED_MESSAGE,
} from "./types";

/** Create / edit / delete are enabled in demo and supabase modes. */
export function areCustomerMutationsEnabled(): boolean {
  return isDemoMode() || isSupabaseMode();
}

/** Import stays demo-only for this phase. */
export function areCustomerImportEnabled(): boolean {
  return isDemoMode();
}

export function getCustomerImportDisabledMessage(): string {
  return SUPABASE_CUSTOMERS_IMPORT_DISABLED_MESSAGE;
}

function assertSupportedMode() {
  const mode = getAppMode();
  if (mode !== "demo" && mode !== "supabase") {
    throw new CustomersError(
      "not_supabase_mode",
      "Unsupported application mode for customers.",
    );
  }
  return mode;
}

function toDemoCustomer(
  input: CustomerWriteInput,
  existing?: Customer | null,
): Customer {
  return {
    id: existing?.id ?? `customer-${Date.now()}`,
    name: input.name,
    company: input.company,
    phone: input.phone,
    whatsappNumber: input.whatsappNumber || input.phone,
    email: input.email,
    business: existing?.business || input.business,
    outstanding: existing ? existing.outstanding : 0,
    status: input.status,
    industry: input.industry,
    deals: input.deals,
    owner: input.owner || existing?.owner || "Jane Mitchell",
    createdOn:
      input.createdOn ||
      existing?.createdOn ||
      new Date().toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
    billingAddress: input.billingAddress,
    shippingAddress: input.shippingAddress,
    gstin: input.gstin,
    notes: input.notes,
  };
}

/**
 * Load customers for the active application mode.
 * Supabase mode never reads or writes yaglob.demo.customers.v1.
 */
export async function listCustomersForUi(): Promise<Customer[]> {
  const mode = assertSupportedMode();
  if (mode === "demo") return loadCustomers();
  return listCustomersForActiveOrg();
}

export async function getCustomerForUi(id: string): Promise<Customer> {
  const mode = assertSupportedMode();
  const customerId = assertCustomerId(id);

  if (mode === "demo") {
    const customer = getCustomerById(customerId);
    if (!customer) {
      throw new CustomersError("not_found", "Customer was not found.");
    }
    return customer;
  }

  return getCustomerForActiveOrg({ data: { id: customerId } });
}

export async function createCustomerForUi(
  raw: Partial<CustomerWriteInput> | Customer,
): Promise<Customer> {
  const mode = assertSupportedMode();
  const input = sanitizeCustomerWriteInput(raw);

  if (mode === "demo") {
    const record = toDemoCustomer({ ...input, outstanding: 0 });
    upsertCustomer(record);
    recomputeCustomerOutstanding();
    return getCustomerById(record.id) ?? record;
  }

  return createCustomerForActiveOrg({
    data: { ...input, outstanding: 0 },
  });
}

export async function updateCustomerForUi(
  id: string,
  raw: Partial<CustomerWriteInput> | Customer,
): Promise<Customer> {
  const mode = assertSupportedMode();
  const customerId = assertCustomerId(id);
  const input = sanitizeCustomerWriteInput(raw);

  if (mode === "demo") {
    const existing = getCustomerById(customerId);
    if (!existing) {
      throw new CustomersError("not_found", "Customer was not found.");
    }
    const record = toDemoCustomer(input, existing);
    upsertCustomer(record);
    recomputeCustomerOutstanding();
    return getCustomerById(record.id) ?? record;
  }

  return updateCustomerForActiveOrg({
    data: { id: customerId, ...input },
  });
}

export async function deleteCustomerForUi(id: string): Promise<void> {
  const mode = assertSupportedMode();
  const customerId = assertCustomerId(id);

  if (mode === "demo") {
    const next = loadCustomers().filter((customer) => customer.id !== customerId);
    saveCustomers(next);
    return;
  }

  await deleteCustomerForActiveOrg({ data: { id: customerId } });
}
