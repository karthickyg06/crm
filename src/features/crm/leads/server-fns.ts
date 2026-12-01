import { createServerFn } from "@tanstack/react-start";

import type { Lead } from "@/features/crm/data";

import { requireLeadsAccess } from "./access.server";
import { mapDbLeadToUi, mapDbLeadsToUi } from "./map";
import {
  createLeadForOrganization,
  deleteLeadForOrganization,
  listLeadsForOrganization,
  updateLeadForOrganization,
} from "./repository.server";
import { assertLeadId, sanitizeLeadWriteInput } from "./validate";

/**
 * Authenticated, organization-scoped leads read.
 * Does not unlock CRM routes and never falls back to demo localStorage.
 */
export const listLeadsForActiveOrg = createServerFn({ method: "GET" }).handler(
  async (): Promise<Lead[]> => {
    const access = await requireLeadsAccess("view");
    const rows = await listLeadsForOrganization(
      access.client,
      access.organizationId,
    );
    return mapDbLeadsToUi(rows);
  },
);

export const createLeadForActiveOrg = createServerFn({ method: "POST" })
  .validator((input: unknown) => sanitizeLeadWriteInput(input))
  .handler(async ({ data }): Promise<Lead> => {
    const access = await requireLeadsAccess("create");
    const row = await createLeadForOrganization(
      access.client,
      access.organizationId,
      data,
    );
    return mapDbLeadToUi(row);
  });

export const updateLeadForActiveOrg = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (typeof input !== "object" || input === null) {
      // Throws validation_failed for non-objects.
      sanitizeLeadWriteInput(input);
    }
    const record = input as Record<string, unknown>;
    const id = assertLeadId(record["id"]);
    const payload = sanitizeLeadWriteInput(record);
    return { id, payload };
  })
  .handler(async ({ data }): Promise<Lead> => {
    const access = await requireLeadsAccess("edit");
    const row = await updateLeadForOrganization(
      access.client,
      access.organizationId,
      data.id,
      data.payload,
    );
    return mapDbLeadToUi(row);
  });

export const deleteLeadForActiveOrg = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (typeof input === "string") return { id: assertLeadId(input) };
    if (typeof input !== "object" || input === null) {
      return { id: assertLeadId(input) };
    }
    return {
      id: assertLeadId((input as Record<string, unknown>)["id"]),
    };
  })
  .handler(async ({ data }): Promise<{ id: string }> => {
    const access = await requireLeadsAccess("delete");
    await deleteLeadForOrganization(
      access.client,
      access.organizationId,
      data.id,
    );
    return { id: data.id };
  });
