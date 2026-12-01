import { createServerFn } from "@tanstack/react-start";

import type { Customer } from "@/features/crm/data";

import { requireCustomersAccess } from "./access.server";
import { mapDbCustomerToUi, mapDbCustomersToUi } from "./map";
import {
  createCustomerForOrganization,
  deleteCustomerForOrganization,
  getCustomerForOrganization,
  listCustomersForOrganization,
  updateCustomerForOrganization,
} from "./repository.server";
import { assertCustomerId, sanitizeCustomerWriteInput } from "./validate";

/**
 * Authenticated, organization-scoped customers read.
 * Does not unlock CRM routes and never falls back to demo localStorage.
 */
export const listCustomersForActiveOrg = createServerFn({
  method: "GET",
}).handler(async (): Promise<Customer[]> => {
  const access = await requireCustomersAccess("view");
  const rows = await listCustomersForOrganization(
    access.client,
    access.organizationId,
  );
  return mapDbCustomersToUi(rows);
});

export const getCustomerForActiveOrg = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (typeof input === "string") return { id: assertCustomerId(input) };
    if (typeof input !== "object" || input === null) {
      return { id: assertCustomerId(input) };
    }
    return {
      id: assertCustomerId((input as Record<string, unknown>)["id"]),
    };
  })
  .handler(async ({ data }): Promise<Customer> => {
    const access = await requireCustomersAccess("view");
    const row = await getCustomerForOrganization(
      access.client,
      access.organizationId,
      data.id,
    );
    return mapDbCustomerToUi(row);
  });

export const createCustomerForActiveOrg = createServerFn({ method: "POST" })
  .validator((input: unknown) => sanitizeCustomerWriteInput(input))
  .handler(async ({ data }): Promise<Customer> => {
    const access = await requireCustomersAccess("create");
    const row = await createCustomerForOrganization(
      access.client,
      access.organizationId,
      data,
    );
    return mapDbCustomerToUi(row);
  });

export const updateCustomerForActiveOrg = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (typeof input !== "object" || input === null) {
      sanitizeCustomerWriteInput(input);
    }
    const record = input as Record<string, unknown>;
    const id = assertCustomerId(record["id"]);
    const payload = sanitizeCustomerWriteInput(record);
    return { id, payload };
  })
  .handler(async ({ data }): Promise<Customer> => {
    const access = await requireCustomersAccess("edit");
    const row = await updateCustomerForOrganization(
      access.client,
      access.organizationId,
      data.id,
      data.payload,
    );
    return mapDbCustomerToUi(row);
  });

export const deleteCustomerForActiveOrg = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (typeof input === "string") return { id: assertCustomerId(input) };
    if (typeof input !== "object" || input === null) {
      return { id: assertCustomerId(input) };
    }
    return {
      id: assertCustomerId((input as Record<string, unknown>)["id"]),
    };
  })
  .handler(async ({ data }): Promise<{ id: string }> => {
    const access = await requireCustomersAccess("delete");
    await deleteCustomerForOrganization(
      access.client,
      access.organizationId,
      data.id,
    );
    return { id: data.id };
  });
