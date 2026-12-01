import { createServerFn } from "@tanstack/react-start";

import type { Deal } from "@/features/crm/data";

import { requireDealsAccess } from "./access.server";
import { mapDbDealToUi, mapDbDealsToUi } from "./map";
import {
  createDealForOrganization,
  deleteDealForOrganization,
  getDealForOrganization,
  listDealsForOrganization,
  updateDealForOrganization,
  updateDealStageForOrganization,
} from "./repository.server";
import { DealsError } from "./types";
import {
  assertDealId,
  assertDealStage,
  sanitizeDealWriteInput,
} from "./validate";

/**
 * Authenticated, organization-scoped deals read.
 * Does not unlock CRM routes and never falls back to demo localStorage.
 */
export const listDealsForActiveOrg = createServerFn({ method: "GET" }).handler(
  async (): Promise<Deal[]> => {
    const access = await requireDealsAccess("view");
    const rows = await listDealsForOrganization(
      access.client,
      access.organizationId,
    );
    return mapDbDealsToUi(rows);
  },
);

export const getDealForActiveOrg = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (typeof input === "string") return { id: assertDealId(input) };
    if (typeof input !== "object" || input === null) {
      return { id: assertDealId(input) };
    }
    return {
      id: assertDealId((input as Record<string, unknown>)["id"]),
    };
  })
  .handler(async ({ data }): Promise<Deal> => {
    const access = await requireDealsAccess("view");
    const row = await getDealForOrganization(
      access.client,
      access.organizationId,
      data.id,
    );
    return mapDbDealToUi(row);
  });

export const createDealForActiveOrg = createServerFn({ method: "POST" })
  .validator((input: unknown) => sanitizeDealWriteInput(input))
  .handler(async ({ data }): Promise<Deal> => {
    const access = await requireDealsAccess("create");
    const row = await createDealForOrganization(
      access.client,
      access.organizationId,
      data,
    );
    return mapDbDealToUi(row);
  });

export const updateDealForActiveOrg = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (typeof input !== "object" || input === null) {
      sanitizeDealWriteInput(input);
    }
    const record = input as Record<string, unknown>;
    const id = assertDealId(record["id"]);
    const payload = sanitizeDealWriteInput(record);
    return { id, payload };
  })
  .handler(async ({ data }): Promise<Deal> => {
    const access = await requireDealsAccess("edit");
    const row = await updateDealForOrganization(
      access.client,
      access.organizationId,
      data.id,
      data.payload,
    );
    return mapDbDealToUi(row);
  });

/**
 * Stage/outcome update (includes Won/Lost). There is no separate status column.
 */
export const updateDealStageForActiveOrg = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (typeof input !== "object" || input === null) {
      throw new DealsError(
        "validation_failed",
        "Deal stage payload must be an object.",
      );
    }
    const record = input as Record<string, unknown>;
    return {
      id: assertDealId(record["id"]),
      stage: assertDealStage(record["stage"] ?? record["status"]),
    };
  })
  .handler(async ({ data }): Promise<Deal> => {
    const access = await requireDealsAccess("edit");
    const row = await updateDealStageForOrganization(
      access.client,
      access.organizationId,
      data.id,
      data.stage,
    );
    return mapDbDealToUi(row);
  });

export const deleteDealForActiveOrg = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (typeof input === "string") return { id: assertDealId(input) };
    if (typeof input !== "object" || input === null) {
      return { id: assertDealId(input) };
    }
    return {
      id: assertDealId((input as Record<string, unknown>)["id"]),
    };
  })
  .handler(async ({ data }): Promise<{ id: string }> => {
    const access = await requireDealsAccess("delete");
    await deleteDealForOrganization(
      access.client,
      access.organizationId,
      data.id,
    );
    return { id: data.id };
  });
