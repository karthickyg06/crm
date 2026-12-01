import type { Customer, Deal, Lead } from "@/features/crm/data";

import type { CrmExportBundle } from "./types";

export type BusinessExportLike = {
  kind?: string;
  exportedAt?: string;
  activeWorkspaceId?: string | null;
  counts?: Record<string, number>;
  records: {
    leads?: unknown[];
    customers?: unknown[];
    deals?: unknown[];
    accounts?: unknown[];
    contacts?: unknown[];
    [key: string]: unknown[] | undefined;
  };
};

export type SoftDuplicateGroup = {
  entity: "lead" | "customer" | "deal";
  key: string;
  ids: string[];
};

export type NormalizeBusinessExportResult = {
  bundle: CrmExportBundle;
  promotedCustomersFromAccounts: Array<{
    accountId: string;
    customerLegacyId: string;
    contactId: string | null;
    company: string;
  }>;
  unresolvedDealRefs: string[];
  ambiguousAccountPromotions: string[];
  softDuplicates: SoftDuplicateGroup[];
  sourceAbsentDefaults: {
    leadsMissingValue: string[];
    leadsMissingCreatedOn: string[];
    dealsMissingProbability: string[];
  };
  preservedNonCrmCounts: Record<string, number>;
  dealTotal: number;
  leadStatusDistribution: Record<string, number>;
  leadSourceDistribution: Record<string, number>;
  dealStageDistribution: Record<string, number>;
};

type AccountLike = {
  id: string;
  company: string;
  industry?: string;
  city?: string;
  phone?: string;
  owner?: string;
};

type ContactLike = {
  id: string;
  name: string;
  account: string;
  email?: string;
  phone?: string;
  designation?: string;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return fallback;
}

function asNumber(value: unknown, fallback: number | null = 0): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function softDuplicateGroups(
  entity: SoftDuplicateGroup["entity"],
  rows: Array<{ id: string }>,
  keyFn: (row: { id: string } & Record<string, unknown>) => string | null,
): SoftDuplicateGroup[] {
  const map = new Map<string, string[]>();
  for (const row of rows) {
    const key = keyFn(row as { id: string } & Record<string, unknown>);
    if (!key) continue;
    const list = map.get(key) ?? [];
    list.push(row.id);
    map.set(key, list);
  }
  return [...map.entries()]
    .filter(([, ids]) => ids.length > 1)
    .map(([key, ids]) => ({ entity, key, ids }));
}

function normalizeLead(raw: unknown): Lead {
  const row = asRecord(raw) ?? {};
  return {
    id: asString(row["id"]),
    name: asString(row["name"]),
    company: asString(row["company"]),
    phone: asString(row["phone"]),
    email: asString(row["email"]),
    source: asString(row["source"]),
    status: asString(row["status"], "New"),
    value: asNumber(row["value"], 0) ?? 0,
    nextFollowUp: asString(row["nextFollowUp"]),
    notes: asString(row["notes"]),
    owner: asString(row["owner"]),
    createdOn: asString(row["createdOn"]),
  };
}

function normalizeCustomer(raw: unknown): Customer {
  const row = asRecord(raw) ?? {};
  const phone = asString(row["phone"]);
  return {
    id: asString(row["id"]),
    name: asString(row["name"]),
    company: asString(row["company"]),
    phone,
    whatsappNumber: asString(row["whatsappNumber"], phone),
    email: asString(row["email"]),
    business: asNumber(row["business"], 0) ?? 0,
    outstanding: asNumber(row["outstanding"], 0) ?? 0,
    status: asString(row["status"], "Active"),
    industry: asString(row["industry"]),
    deals: asNumber(row["deals"], 0) ?? 0,
    owner: asString(row["owner"]),
    createdOn: asString(row["createdOn"]),
    billingAddress: asString(row["billingAddress"]),
    shippingAddress: asString(row["shippingAddress"]),
    gstin: asString(row["gstin"]),
    notes: asString(row["notes"]),
  };
}

function normalizeDeal(raw: unknown): {
  deal: Deal;
  unresolvedRef: string | null;
} {
  const row = asRecord(raw) ?? {};
  const customer = asString(row["customer"] || row["account"]);
  const value = asNumber(row["value"] ?? row["amount"], 0) ?? 0;
  const closingDate = asString(row["closingDate"] || row["expectedClose"]);
  const probability = asNumber(row["probability"], 0) ?? 0;
  return {
    deal: {
      id: asString(row["id"]),
      name: asString(row["name"]),
      customer,
      value,
      stage: asString(row["stage"], "New"),
      closingDate,
      probability,
    },
    unresolvedRef: customer ? null : asString(row["id"]) || "unknown-deal",
  };
}

function promoteAccountsToCustomers(input: {
  accounts: AccountLike[];
  contacts: ContactLike[];
  existingCompanies: Set<string>;
}): {
  customers: Customer[];
  promoted: NormalizeBusinessExportResult["promotedCustomersFromAccounts"];
  ambiguous: string[];
} {
  const promoted: NormalizeBusinessExportResult["promotedCustomersFromAccounts"] =
    [];
  const ambiguous: string[] = [];
  const customers: Customer[] = [];

  for (const account of input.accounts) {
    const companyKey = account.company.trim().toLowerCase();
    if (!companyKey) {
      ambiguous.push(`${account.id}:missing-company`);
      continue;
    }
    if (input.existingCompanies.has(companyKey)) {
      // Already represented as a customer — do not merge or invent a second row.
      continue;
    }
    const matches = input.contacts.filter(
      (contact) => contact.account.trim().toLowerCase() === companyKey,
    );
    if (matches.length !== 1) {
      ambiguous.push(
        `${account.id}:${account.company}:contacts=${matches.length}`,
      );
      continue;
    }
    const contact = matches[0]!;
    const phone = asString(contact.phone || account.phone);
    customers.push({
      id: account.id,
      name: contact.name,
      company: account.company,
      phone,
      whatsappNumber: phone,
      email: asString(contact.email),
      business: 0,
      outstanding: 0,
      status: "Active",
      industry: asString(account.industry),
      deals: 0,
      owner: asString(account.owner),
      createdOn: "",
      billingAddress: asString(account.city),
      shippingAddress: "",
      gstin: "",
      notes: `Promoted from workspace account ${account.id}; primary contact ${contact.id}${
        contact.designation ? ` (${contact.designation})` : ""
      }.`,
    });
    promoted.push({
      accountId: account.id,
      customerLegacyId: account.id,
      contactId: contact.id,
      company: account.company,
    });
    input.existingCompanies.add(companyKey);
  }

  return { customers, promoted, ambiguous };
}

/**
 * Normalize active workspace + legacy demoStore CRM shapes into the Phase 6A
 * import bundle. Accounts become customers only when company is unique and a
 * single primary contact exists (unambiguous). ERP collections stay out.
 */
export function normalizeBusinessExport(
  exportBundle: BusinessExportLike,
): NormalizeBusinessExportResult {
  const rawLeads = exportBundle.records.leads ?? [];
  const rawCustomers = exportBundle.records.customers ?? [];
  const rawDeals = exportBundle.records.deals ?? [];
  const rawAccounts = (exportBundle.records.accounts ?? []) as AccountLike[];
  const rawContacts = (exportBundle.records.contacts ?? []) as ContactLike[];

  const leads = rawLeads.map(normalizeLead).filter((row) => row.id);
  const customers = rawCustomers.map(normalizeCustomer).filter((row) => row.id);

  const sourceAbsentDefaults = {
    leadsMissingValue: rawLeads
      .map((row) => asRecord(row))
      .filter((row) => row && !("value" in row))
      .map((row) => asString(row!["id"]))
      .filter(Boolean),
    leadsMissingCreatedOn: rawLeads
      .map((row) => asRecord(row))
      .filter((row) => row && !("createdOn" in row))
      .map((row) => asString(row!["id"]))
      .filter(Boolean),
    dealsMissingProbability: rawDeals
      .map((row) => asRecord(row))
      .filter((row) => row && !("probability" in row))
      .map((row) => asString(row!["id"]))
      .filter(Boolean),
  };

  const existingCompanies = new Set(
    customers.map((customer) => customer.company.trim().toLowerCase()),
  );
  const promotion = promoteAccountsToCustomers({
    accounts: rawAccounts,
    contacts: rawContacts,
    existingCompanies,
  });

  const allCustomers = [...customers, ...promotion.customers];

  const deals: Deal[] = [];
  const unresolvedDealRefs: string[] = [];
  for (const raw of rawDeals) {
    const { deal, unresolvedRef } = normalizeDeal(raw);
    if (!deal.id) continue;
    if (unresolvedRef) unresolvedDealRefs.push(unresolvedRef);
    deals.push(deal);
  }

  // Fill deals_count for promoted customers from normalized deals.
  for (const customer of allCustomers) {
    const companyKey = customer.company.trim().toLowerCase();
    customer.deals = deals.filter(
      (deal) => deal.customer.trim().toLowerCase() === companyKey,
    ).length;
  }

  const softDuplicates = [
    ...softDuplicateGroups("lead", leads, (row) => {
      const email = asString(row["email"]).trim().toLowerCase();
      return email || null;
    }),
    ...softDuplicateGroups(
      "customer",
      allCustomers,
      (row) => asString(row["email"]).trim().toLowerCase() || null,
    ),
    ...softDuplicateGroups(
      "customer",
      allCustomers,
      (row) => asString(row["company"]).trim().toLowerCase() || null,
    ),
    ...softDuplicateGroups("deal", deals, (row) => {
      const name = asString(row["name"]).trim().toLowerCase();
      const customer = asString(row["customer"]).trim().toLowerCase();
      return name && customer ? `${name}|${customer}` : null;
    }),
  ];

  const companySet = new Set(
    allCustomers.map((customer) => customer.company.trim().toLowerCase()),
  );
  for (const deal of deals) {
    const key = deal.customer.trim().toLowerCase();
    if (key && !companySet.has(key)) {
      unresolvedDealRefs.push(`${deal.id}:${deal.customer}`);
    }
  }

  const preservedNonCrmCounts: Record<string, number> = {};
  for (const [key, rows] of Object.entries(exportBundle.records)) {
    if (
      key === "leads" ||
      key === "customers" ||
      key === "deals" ||
      key === "accounts" ||
      key === "contacts"
    ) {
      continue;
    }
    if (Array.isArray(rows)) preservedNonCrmCounts[key] = rows.length;
  }
  preservedNonCrmCounts["accounts"] = rawAccounts.length;
  preservedNonCrmCounts["contacts"] = rawContacts.length;

  const leadStatusDistribution = leads.reduce<Record<string, number>>(
    (acc, lead) => {
      acc[lead.status] = (acc[lead.status] ?? 0) + 1;
      return acc;
    },
    {},
  );
  const leadSourceDistribution = leads.reduce<Record<string, number>>(
    (acc, lead) => {
      acc[lead.source || "(blank)"] = (acc[lead.source || "(blank)"] ?? 0) + 1;
      return acc;
    },
    {},
  );
  const dealStageDistribution = deals.reduce<Record<string, number>>(
    (acc, deal) => {
      acc[deal.stage] = (acc[deal.stage] ?? 0) + 1;
      return acc;
    },
    {},
  );

  return {
    bundle: {
      version: 1,
      exportedAt: exportBundle.exportedAt ?? new Date().toISOString(),
      projectRef: "jurfixizjquipugmgqtc",
      sourceKind: "localstorage-export",
      storageKeys: {
        customers: "yaglob.demo.customers.v1",
        leads: "yaglob.demo.leads.v1",
        deals: "yaglob.demo.deals.v1",
      },
      customers: allCustomers,
      leads,
      deals,
    },
    promotedCustomersFromAccounts: promotion.promoted,
    unresolvedDealRefs: [...new Set(unresolvedDealRefs)],
    ambiguousAccountPromotions: promotion.ambiguous,
    softDuplicates,
    sourceAbsentDefaults,
    preservedNonCrmCounts,
    dealTotal: deals.reduce((sum, deal) => sum + deal.value, 0),
    leadStatusDistribution,
    leadSourceDistribution,
    dealStageDistribution,
  };
}
