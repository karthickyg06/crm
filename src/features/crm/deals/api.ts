/**
 * Browser-safe Deals data facade.
 * Demo mode → demoStore. Supabase mode → server CRUD (no localStorage fallback).
 */

import type { Deal } from "@/features/crm/data";
import { loadDeals, saveDeals } from "@/features/erp/demoStore";
import { getAppMode, isDemoMode, isSupabaseMode } from "@/lib/supabase/mode";

import {
  createDealForActiveOrg,
  deleteDealForActiveOrg,
  getDealForActiveOrg,
  listDealsForActiveOrg,
  updateDealForActiveOrg,
  updateDealStageForActiveOrg,
} from "./server-fns";
import { DealsError, type DealWriteInput } from "./types";
import {
  assertDealId,
  assertDealStage,
  sanitizeDealWriteInput,
} from "./validate";

export { DealsError } from "./types";

/** Create / edit / delete / stage updates are enabled in demo and supabase modes. */
export function areDealMutationsEnabled(): boolean {
  return isDemoMode() || isSupabaseMode();
}

function assertSupportedMode() {
  const mode = getAppMode();
  if (mode !== "demo" && mode !== "supabase") {
    throw new DealsError(
      "not_supabase_mode",
      "Unsupported application mode for deals.",
    );
  }
  return mode;
}

function toDemoDeal(
  input: DealWriteInput,
  existing?: Deal | null,
): Deal {
  return {
    id: existing?.id ?? `deal-${Date.now()}`,
    name: input.name,
    customer: input.customer,
    value: input.value,
    stage: input.stage,
    closingDate: input.closingDate || existing?.closingDate || "2026-05-31",
    probability: input.probability,
  };
}

/**
 * Load deals for the active application mode.
 * Supabase mode never reads or writes yaglob.demo.deals.v1.
 */
export async function listDealsForUi(): Promise<Deal[]> {
  const mode = assertSupportedMode();
  if (mode === "demo") return loadDeals();
  return listDealsForActiveOrg();
}

export async function getDealForUi(id: string): Promise<Deal> {
  const mode = assertSupportedMode();
  const dealId = assertDealId(id);

  if (mode === "demo") {
    const deal = loadDeals().find((row) => row.id === dealId);
    if (!deal) {
      throw new DealsError("not_found", "Deal was not found.");
    }
    return deal;
  }

  return getDealForActiveOrg({ data: { id: dealId } });
}

export async function createDealForUi(
  raw: Partial<DealWriteInput> | Deal,
): Promise<Deal> {
  const mode = assertSupportedMode();
  const input = sanitizeDealWriteInput(raw);

  if (mode === "demo") {
    const record = toDemoDeal(input);
    saveDeals([record, ...loadDeals()]);
    return record;
  }

  return createDealForActiveOrg({ data: input });
}

export async function updateDealForUi(
  id: string,
  raw: Partial<DealWriteInput> | Deal,
): Promise<Deal> {
  const mode = assertSupportedMode();
  const dealId = assertDealId(id);
  const input = sanitizeDealWriteInput(raw);

  if (mode === "demo") {
    const current = loadDeals();
    const existing = current.find((deal) => deal.id === dealId);
    if (!existing) {
      throw new DealsError("not_found", "Deal was not found.");
    }
    const record = toDemoDeal(input, existing);
    saveDeals(current.map((deal) => (deal.id === dealId ? record : deal)));
    return record;
  }

  return updateDealForActiveOrg({ data: { id: dealId, ...input } });
}

/** Update pipeline stage / outcome (Won/Lost). No separate status column exists. */
export async function updateDealStageForUi(
  id: string,
  stage: string,
): Promise<Deal> {
  const mode = assertSupportedMode();
  const dealId = assertDealId(id);
  const nextStage = assertDealStage(stage);

  if (mode === "demo") {
    const current = loadDeals();
    const existing = current.find((deal) => deal.id === dealId);
    if (!existing) {
      throw new DealsError("not_found", "Deal was not found.");
    }
    const record = { ...existing, stage: nextStage };
    saveDeals(current.map((deal) => (deal.id === dealId ? record : deal)));
    return record;
  }

  return updateDealStageForActiveOrg({
    data: { id: dealId, stage: nextStage },
  });
}

export async function deleteDealForUi(id: string): Promise<void> {
  const mode = assertSupportedMode();
  const dealId = assertDealId(id);

  if (mode === "demo") {
    saveDeals(loadDeals().filter((deal) => deal.id !== dealId));
    return;
  }

  await deleteDealForActiveOrg({ data: { id: dealId } });
}
