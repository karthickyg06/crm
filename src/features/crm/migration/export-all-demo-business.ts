/**
 * Temporary Phase 6A helper: discover and export all demo CRM/ERP business
 * data from active browser localStorage (workspace + legacy demoStore keys).
 * Read-only — never writes or deletes storage. Does not import to Supabase.
 */

export const WORKSPACE_INDEX_KEY = "yaglob-demo-workspace-v1";
export const LEGACY_WORKSPACE_KEY = "yaglob.demo.workspace.v1";

const EXCLUDED_KEY_PATTERNS = [
  /^yaglob\.auth\./i,
  /session/i,
  /password/i,
  /token/i,
  /secret/i,
  /credential/i,
  /refresh/i,
];

const SENSITIVE_FIELD_PATTERNS = [
  /password/i,
  /token/i,
  /secret/i,
  /credential/i,
  /session/i,
  /refreshToken/i,
  /accessToken/i,
  /\bsalt\b/i,
  /\bhash\b/i,
];

/** Known business collection names across workspace + demoStore shapes. */
export const BUSINESS_COLLECTION_KEYS = [
  "leads",
  "customers",
  "deals",
  "accounts",
  "contacts",
  "products",
  "vendors",
  "quotations",
  "payments",
  "purchaseOrders",
  "stockMovements",
  "invoiceIndex",
  "invoices",
  "tasks",
  "meetings",
  "calls",
  "campaigns",
  "documents",
  "visits",
  "projects",
  "activities",
  "departments",
  "users",
] as const;

export type BusinessCollectionKey = (typeof BUSINESS_COLLECTION_KEYS)[number];

export type LocalStorageReader = {
  length: number;
  key: (index: number) => string | null;
  getItem: (key: string) => string | null;
};

export type DemoBusinessExportBundle = {
  version: 1;
  kind: "demo-business-export";
  exportedAt: string;
  activeWorkspaceId: string | null;
  sourceKeys: string[];
  excludedKeys: string[];
  counts: Record<string, number>;
  records: Record<string, unknown[]>;
  meta: {
    workspaceIndex: unknown;
    workspacePayload: unknown;
    industryPacks: Record<string, unknown>;
    legacyDemoKeys: Record<string, unknown>;
  };
};

function isExcludedStorageKey(key: string): boolean {
  return EXCLUDED_KEY_PATTERNS.some((pattern) => pattern.test(key));
}

function isSensitiveField(key: string): boolean {
  return SENSITIVE_FIELD_PATTERNS.some((pattern) => pattern.test(key));
}

export function sanitizeBusinessValue<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeBusinessValue(item)) as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (isSensitiveField(key)) continue;
      out[key] = sanitizeBusinessValue(child);
    }
    return out as T;
  }
  return value;
}

function parseJson(raw: string | null): unknown {
  if (raw == null || raw === "") return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function listStorageKeys(storage: LocalStorageReader): string[] {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (key) keys.push(key);
  }
  return keys.sort();
}

function extractWorkspaceIdFromIndex(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  for (const field of [
    "activeWorkspaceId",
    "currentWorkspaceId",
    "workspaceId",
    "activeId",
    "id",
  ]) {
    const candidate = record[field];
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
  }
  return null;
}

function recordId(item: unknown): string | null {
  if (!item || typeof item !== "object") return null;
  const id = (item as Record<string, unknown>)["id"];
  return typeof id === "string" || typeof id === "number" ? String(id) : null;
}

function mergeUniqueById(
  target: unknown[],
  incoming: unknown[],
): { merged: unknown[]; duplicatesSkipped: number } {
  const seen = new Set<string>();
  const merged: unknown[] = [];
  let duplicatesSkipped = 0;

  for (const item of [...target, ...incoming]) {
    const id = recordId(item);
    if (id) {
      if (seen.has(id)) {
        duplicatesSkipped += 1;
        continue;
      }
      seen.add(id);
    }
    merged.push(item);
  }

  return { merged, duplicatesSkipped };
}

function collectArraysFromObject(
  value: unknown,
  into: Record<string, unknown[]>,
) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const record = value as Record<string, unknown>;
  for (const key of BUSINESS_COLLECTION_KEYS) {
    const maybe = record[key];
    if (Array.isArray(maybe)) {
      const current = into[key] ?? [];
      const { merged } = mergeUniqueById(current, maybe);
      into[key] = merged;
    }
  }
}

function browserStorage(): LocalStorageReader | null {
  if (typeof window === "undefined" || !window.localStorage) return null;
  return window.localStorage;
}

/**
 * Build a single JSON export of active workspace + overlapping demo/ERP keys.
 * Prefer workspace/industry payloads, then legacy yaglob.demo.* keys.
 */
export function buildAllDemoBusinessExport(
  storage: LocalStorageReader,
  now = new Date(),
): DemoBusinessExportBundle {
  const allKeys = listStorageKeys(storage);
  const excludedKeys = allKeys.filter(isExcludedStorageKey);
  const candidateKeys = allKeys.filter(
    (key) => key.startsWith("yaglob") && !isExcludedStorageKey(key),
  );

  const workspaceIndexRaw = parseJson(storage.getItem(WORKSPACE_INDEX_KEY));
  let activeWorkspaceId = extractWorkspaceIdFromIndex(workspaceIndexRaw);

  const workspacePayloadKeys = candidateKeys.filter((key) =>
    key.startsWith(`${WORKSPACE_INDEX_KEY}:`),
  );
  if (!activeWorkspaceId && workspacePayloadKeys.length === 1) {
    activeWorkspaceId = workspacePayloadKeys[0]!.slice(
      `${WORKSPACE_INDEX_KEY}:`.length,
    );
  }
  if (!activeWorkspaceId && workspacePayloadKeys.length > 1) {
    // Prefer the first stable sorted key when index is missing.
    activeWorkspaceId = workspacePayloadKeys[0]!.slice(
      `${WORKSPACE_INDEX_KEY}:`.length,
    );
  }

  const sourceKeys: string[] = [];
  const records: Record<string, unknown[]> = {};
  const industryPacks: Record<string, unknown> = {};
  const legacyDemoKeys: Record<string, unknown> = {};

  const readSource = (key: string): unknown => {
    const parsed = sanitizeBusinessValue(parseJson(storage.getItem(key)));
    if (parsed != null) sourceKeys.push(key);
    return parsed;
  };

  if (workspaceIndexRaw != null) sourceKeys.push(WORKSPACE_INDEX_KEY);

  const workspaceKey = activeWorkspaceId
    ? `${WORKSPACE_INDEX_KEY}:${activeWorkspaceId}`
    : null;
  const workspacePayload = workspaceKey ? readSource(workspaceKey) : null;
  collectArraysFromObject(workspacePayload, records);

  for (const key of candidateKeys) {
    if (!key.startsWith("yaglob-industry-")) continue;
    if (activeWorkspaceId && !key.endsWith(`:${activeWorkspaceId}`)) continue;
    const payload = readSource(key);
    if (payload != null) {
      industryPacks[key] = payload;
      collectArraysFromObject(payload, records);
    }
  }

  // Legacy single-blob workspace (older demo foundation).
  if (candidateKeys.includes(LEGACY_WORKSPACE_KEY)) {
    const legacyWorkspace = readSource(LEGACY_WORKSPACE_KEY);
    legacyDemoKeys[LEGACY_WORKSPACE_KEY] = legacyWorkspace;
    collectArraysFromObject(legacyWorkspace, records);
  }

  // Current demoStore CRM/ERP split keys + invoice helpers.
  for (const key of candidateKeys) {
    if (
      key === WORKSPACE_INDEX_KEY ||
      key.startsWith(`${WORKSPACE_INDEX_KEY}:`) ||
      key.startsWith("yaglob-industry-") ||
      key === LEGACY_WORKSPACE_KEY
    ) {
      continue;
    }

    const payload = readSource(key);
    if (payload == null) continue;
    legacyDemoKeys[key] = payload;

    if (Array.isArray(payload)) {
      const inferred =
        key.includes("customers")
          ? "customers"
          : key.includes("leads")
            ? "leads"
            : key.includes("deals")
              ? "deals"
              : null;
      if (inferred) {
        const current = records[inferred] ?? [];
        const { merged } = mergeUniqueById(current, payload);
        records[inferred] = merged;
      }
      continue;
    }

    collectArraysFromObject(payload, records);
  }

  const counts = Object.fromEntries(
    Object.entries(records).map(([key, rows]) => [key, rows.length]),
  );

  return {
    version: 1,
    kind: "demo-business-export",
    exportedAt: now.toISOString(),
    activeWorkspaceId,
    sourceKeys: [...new Set(sourceKeys)].sort(),
    excludedKeys,
    counts,
    records,
    meta: {
      workspaceIndex: sanitizeBusinessValue(workspaceIndexRaw),
      workspacePayload,
      industryPacks,
      legacyDemoKeys,
    },
  };
}

export function downloadDemoBusinessExport(
  bundle: DemoBusinessExportBundle,
  filename = `yaglob-demo-business-export-${bundle.exportedAt.slice(0, 10)}.json`,
) {
  if (typeof document === "undefined") {
    throw new Error("Download requires a browser document.");
  }
  const blob = new Blob([JSON.stringify(bundle, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function exportAllDemoBusinessDataFromBrowser(now = new Date()) {
  const storage = browserStorage();
  if (!storage) {
    throw new Error("localStorage is not available in this environment.");
  }
  const bundle = buildAllDemoBusinessExport(storage, now);
  downloadDemoBusinessExport(bundle);
  return bundle;
}
