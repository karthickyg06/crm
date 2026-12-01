/**
 * Browser-safe Leads data facade.
 * Demo mode → demoStore. Supabase mode → server CRUD (no localStorage fallback).
 * Conversion and import remain demo-only until separately approved.
 */

import type { Lead } from "@/features/crm/data";
import {
  loadLeads,
  saveLeads,
} from "@/features/erp/demoStore";
import { getAppMode, isDemoMode, isSupabaseMode } from "@/lib/supabase/mode";

import {
  createLeadForActiveOrg,
  deleteLeadForActiveOrg,
  listLeadsForActiveOrg,
  updateLeadForActiveOrg,
} from "./server-fns";
import {
  LeadsError,
  LeadsReadError,
  SUPABASE_LEADS_CONVERSION_IMPORT_DISABLED_MESSAGE,
  SUPABASE_LEADS_WRITE_DISABLED_MESSAGE,
  type LeadWriteInput,
} from "./types";
import { sanitizeLeadWriteInput } from "./validate";

export {
  LeadsError,
  LeadsReadError,
  SUPABASE_LEADS_CONVERSION_IMPORT_DISABLED_MESSAGE,
  SUPABASE_LEADS_WRITE_DISABLED_MESSAGE,
} from "./types";

/** Create / edit / delete are enabled in demo and supabase modes. */
export function areLeadMutationsEnabled(): boolean {
  return isDemoMode() || isSupabaseMode();
}

/** Conversion and import stay demo-only for this phase. */
export function areLeadConversionImportEnabled(): boolean {
  return isDemoMode();
}

export function getLeadMutationDisabledMessage(): string {
  return SUPABASE_LEADS_CONVERSION_IMPORT_DISABLED_MESSAGE;
}

function assertSupportedMode() {
  const mode = getAppMode();
  if (mode !== "demo" && mode !== "supabase") {
    throw new LeadsError(
      "not_supabase_mode",
      "Unsupported application mode for leads.",
    );
  }
  return mode;
}

/**
 * Load leads for the active application mode.
 * Supabase mode never reads or writes yaglob.demo.leads.v1.
 */
export async function listLeadsForUi(): Promise<Lead[]> {
  const mode = assertSupportedMode();
  if (mode === "demo") return loadLeads();
  return listLeadsForActiveOrg();
}

export async function createLeadForUi(
  raw: Partial<LeadWriteInput> | Lead,
): Promise<Lead> {
  const mode = assertSupportedMode();
  const input = sanitizeLeadWriteInput(raw);

  if (mode === "demo") {
    const record: Lead = {
      id: `lead-${Date.now()}`,
      name: input.name,
      company: input.company,
      phone: input.phone,
      email: input.email,
      source: input.source,
      status: input.status,
      value: input.value,
      nextFollowUp: input.nextFollowUp,
      notes: input.notes,
      owner: input.owner || "Jane Mitchell",
      createdOn:
        input.createdOn ||
        new Date().toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
    };
    saveLeads([record, ...loadLeads()]);
    return record;
  }

  return createLeadForActiveOrg({ data: input });
}

export async function updateLeadForUi(
  id: string,
  raw: Partial<LeadWriteInput> | Lead,
): Promise<Lead> {
  const mode = assertSupportedMode();
  const input = sanitizeLeadWriteInput(raw);

  if (mode === "demo") {
    const current = loadLeads();
    const existing = current.find((lead) => lead.id === id);
    if (!existing) {
      throw new LeadsError("not_found", "Lead was not found.");
    }
    const record: Lead = {
      ...existing,
      name: input.name,
      company: input.company,
      phone: input.phone,
      email: input.email,
      source: input.source,
      status: input.status,
      value: input.value,
      nextFollowUp: input.nextFollowUp,
      notes: input.notes,
      owner: input.owner || existing.owner,
      createdOn: input.createdOn || existing.createdOn,
    };
    saveLeads(current.map((lead) => (lead.id === id ? record : lead)));
    return record;
  }

  return updateLeadForActiveOrg({ data: { id, ...input } });
}

export async function deleteLeadForUi(id: string): Promise<void> {
  const mode = assertSupportedMode();

  if (mode === "demo") {
    const next = loadLeads().filter((lead) => lead.id !== id);
    saveLeads(next);
    return;
  }

  await deleteLeadForActiveOrg({ data: { id } });
}
