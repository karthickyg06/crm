import {
  customerSeed,
  dealSeed,
  leadSeed,
  type Customer,
  type Deal,
  type Lead,
} from "@/features/crm/data";
import { listDemoCustomers } from "@/features/erp/demoSeed";

import { CRM_STORAGE_KEYS, PHASE6_PROJECT_REF } from "./constants";
import type { CrmExportBundle } from "./types";

export type LocalStorageSnapshot = Record<string, string | null | undefined>;

function parseJsonArray<T>(raw: string | null | undefined): T[] | null {
  if (raw == null || raw === "") return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as T[]) : null;
  } catch {
    return null;
  }
}

/**
 * Prefer browser/localStorage snapshot when present; otherwise seed files.
 * Seed files alone do NOT include browser-created records.
 */
export function buildCrmExportBundle(options?: {
  localStorage?: LocalStorageSnapshot;
  now?: Date;
}): CrmExportBundle {
  const storage = options?.localStorage ?? {};
  const fromStorageCustomers = parseJsonArray<Customer>(
    storage[CRM_STORAGE_KEYS.customers],
  );
  const fromStorageLeads = parseJsonArray<Lead>(
    storage[CRM_STORAGE_KEYS.leads],
  );
  const fromStorageDeals = parseJsonArray<Deal>(
    storage[CRM_STORAGE_KEYS.deals],
  );

  const usedStorage = Boolean(
    fromStorageCustomers || fromStorageLeads || fromStorageDeals,
  );

  return {
    version: 1,
    exportedAt: (options?.now ?? new Date()).toISOString(),
    projectRef: PHASE6_PROJECT_REF,
    sourceKind: usedStorage ? "localstorage-export" : "demo-seed",
    storageKeys: { ...CRM_STORAGE_KEYS },
    customers: fromStorageCustomers ?? listDemoCustomers(),
    leads: fromStorageLeads ?? leadSeed.map((lead) => ({ ...lead })),
    deals: fromStorageDeals ?? dealSeed.map((deal) => ({ ...deal })),
  };
}

/** Seed-only baseline (explicit). */
export function buildSeedOnlyExportBundle(now = new Date()): CrmExportBundle {
  return {
    version: 1,
    exportedAt: now.toISOString(),
    projectRef: PHASE6_PROJECT_REF,
    sourceKind: "demo-seed",
    storageKeys: { ...CRM_STORAGE_KEYS },
    customers: customerSeed.map((customer) => ({ ...customer })),
    leads: leadSeed.map((lead) => ({ ...lead })),
    deals: dealSeed.map((deal) => ({ ...deal })),
  };
}

/**
 * Browser helper: dump CRM keys for hand-off when agent cannot read user localStorage.
 * Paste the JSON into migration tooling as LocalStorageSnapshot.
 */
export function dumpCrmLocalStorageKeys(
  getItem: (key: string) => string | null = (key) =>
    typeof localStorage === "undefined" ? null : localStorage.getItem(key),
): LocalStorageSnapshot {
  return {
    [CRM_STORAGE_KEYS.customers]: getItem(CRM_STORAGE_KEYS.customers),
    [CRM_STORAGE_KEYS.leads]: getItem(CRM_STORAGE_KEYS.leads),
    [CRM_STORAGE_KEYS.deals]: getItem(CRM_STORAGE_KEYS.deals),
    [CRM_STORAGE_KEYS.state]: getItem(CRM_STORAGE_KEYS.state),
  };
}
