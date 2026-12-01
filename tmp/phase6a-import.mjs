import fs from "fs";
import path from "path";
import { createHash } from "crypto";

const exportPath = path.resolve(
  "tmp/yaglob-demo-business-export-2026-12-01.json",
);
const reportPath = path.resolve("tmp/phase6a-dry-run-report.json");
const sqlPath = path.resolve("tmp/phase6a-import.sql");

const DEMO_ORG_ID = "11111111-1111-4111-8111-111111111101";
const DEMO_ORG_SLUG = "yaglob-demo-crm";

function fnv1a(input, seed) {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}
function toHex(value, width) {
  return value.toString(16).padStart(width, "0").slice(-width);
}
function deterministicUuid(entity, legacyId) {
  const key = `yaglob-phase6a:${entity}:${legacyId}`;
  const a = fnv1a(key, 0x811c9dc5);
  const b = fnv1a(key, 0x811c9dc5 ^ 0x9e3779b9);
  const c = fnv1a(key.split("").reverse().join(""), 0x811c9dc5);
  const d = fnv1a(`${key}|tail`, 0x85ebca77);
  const timeLow = toHex(a, 8);
  const timeMid = toHex(b & 0xffff, 4);
  const timeHi = toHex(((b >>> 16) & 0x0fff) | 0x4000, 4);
  const clock = toHex(((c & 0x3fff) | 0x8000) & 0xffff, 4);
  const node = `${toHex(c >>> 16, 4)}${toHex(d, 8)}`.slice(0, 12);
  return `${timeLow}-${timeMid}-${timeHi}-${clock}-${node}`;
}

function sqlLiteral(value) {
  if (value == null) return "NULL";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "0";
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  return `'${String(value).replace(/'/g, "''")}'`;
}

function asString(value, fallback = "") {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return fallback;
}
function asNumber(value, fallback = 0) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function normalizeLead(row) {
  return {
    id: asString(row.id),
    name: asString(row.name),
    company: asString(row.company),
    phone: asString(row.phone),
    email: asString(row.email),
    source: asString(row.source),
    status: asString(row.status, "New"),
    value: asNumber(row.value, 0),
    nextFollowUp: asString(row.nextFollowUp),
    notes: asString(row.notes),
    owner: asString(row.owner),
    createdOn: asString(row.createdOn),
  };
}
function normalizeCustomer(row) {
  const phone = asString(row.phone);
  return {
    id: asString(row.id),
    name: asString(row.name),
    company: asString(row.company),
    phone,
    whatsappNumber: asString(row.whatsappNumber, phone),
    email: asString(row.email),
    business: asNumber(row.business, 0),
    outstanding: asNumber(row.outstanding, 0),
    status: asString(row.status, "Active"),
    industry: asString(row.industry),
    deals: asNumber(row.deals, 0),
    owner: asString(row.owner),
    createdOn: asString(row.createdOn),
    billingAddress: asString(row.billingAddress),
    shippingAddress: asString(row.shippingAddress),
    gstin: asString(row.gstin),
    notes: asString(row.notes),
  };
}
function normalizeDeal(row) {
  return {
    id: asString(row.id),
    name: asString(row.name),
    customer: asString(row.customer || row.account),
    value: asNumber(row.value ?? row.amount, 0),
    stage: asString(row.stage, "New"),
    closingDate: asString(row.closingDate || row.expectedClose),
    probability: asNumber(row.probability, 0),
  };
}
function parseClosingDate(label) {
  const trimmed = String(label || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed).toISOString().slice(0, 10);
}

const exported = JSON.parse(fs.readFileSync(exportPath, "utf8"));
const leads = (exported.records.leads || []).map(normalizeLead).filter((r) => r.id);
const customers = (exported.records.customers || [])
  .map(normalizeCustomer)
  .filter((r) => r.id);
const deals = (exported.records.deals || []).map(normalizeDeal).filter((r) => r.id);
const accounts = exported.records.accounts || [];
const contacts = exported.records.contacts || [];

const existingCompanies = new Set(
  customers.map((c) => c.company.trim().toLowerCase()),
);
const promoted = [];
const ambiguous = [];
for (const account of accounts) {
  const companyKey = String(account.company || "").trim().toLowerCase();
  if (!companyKey) {
    ambiguous.push(`${account.id}:missing-company`);
    continue;
  }
  if (existingCompanies.has(companyKey)) continue;
  const matches = contacts.filter(
    (c) => String(c.account || "").trim().toLowerCase() === companyKey,
  );
  if (matches.length !== 1) {
    ambiguous.push(`${account.id}:${account.company}:contacts=${matches.length}`);
    continue;
  }
  const contact = matches[0];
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
  existingCompanies.add(companyKey);
}

for (const customer of customers) {
  const key = customer.company.trim().toLowerCase();
  customer.deals = deals.filter((d) => d.customer.trim().toLowerCase() === key).length;
}

const companySet = new Set(customers.map((c) => c.company.trim().toLowerCase()));
const unresolvedDealRefs = [
  ...new Set(
    deals
      .filter((d) => !d.customer || !companySet.has(d.customer.trim().toLowerCase()))
      .map((d) => `${d.id}:${d.customer || "(blank)"}`),
  ),
];

function soft(entity, rows, keyFn) {
  const map = new Map();
  for (const row of rows) {
    const key = keyFn(row);
    if (!key) continue;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(row.id);
  }
  return [...map.entries()]
    .filter(([, ids]) => ids.length > 1)
    .map(([key, ids]) => ({ entity, key, ids }));
}
const softDuplicates = [
  ...soft("lead", leads, (r) => r.email.trim().toLowerCase() || null),
  ...soft("customer", customers, (r) => r.email.trim().toLowerCase() || null),
  ...soft("customer", customers, (r) => r.company.trim().toLowerCase() || null),
  ...soft(
    "deal",
    deals,
    (r) =>
      r.name.trim() && r.customer.trim()
        ? `${r.name.trim().toLowerCase()}|${r.customer.trim().toLowerCase()}`
        : null,
  ),
];

const mappedCustomers = customers.map((c) => ({
  id: deterministicUuid("customer", c.id),
  organization_id: DEMO_ORG_ID,
  legacy_id: c.id,
  name: c.name,
  company: c.company,
  phone: c.phone,
  whatsapp_number: c.whatsappNumber || c.phone,
  email: c.email,
  business_total: c.business,
  outstanding: c.outstanding,
  status: c.status,
  industry: c.industry,
  deals_count: c.deals,
  owner_name: c.owner,
  created_on_label: c.createdOn,
  billing_address: c.billingAddress,
  shipping_address: c.shippingAddress,
  gstin: c.gstin,
  notes: c.notes,
}));

const byEmail = new Map();
const byCompany = new Map();
for (const c of mappedCustomers) {
  if (c.email) byEmail.set(c.email.trim().toLowerCase(), c.id);
  if (c.company) {
    byCompany.set(c.company.trim().toLowerCase(), c.id);
    byCompany.set(`company:${c.company.trim().toLowerCase()}`, c.id);
  }
}

const mappedLeads = leads.map((l) => {
  const emailKey = l.email.trim().toLowerCase();
  const companyKey = `company:${l.company.trim().toLowerCase()}`;
  const converted =
    l.status.toLowerCase() === "converted"
      ? byEmail.get(emailKey) ?? byCompany.get(companyKey) ?? null
      : null;
  return {
    id: deterministicUuid("lead", l.id),
    organization_id: DEMO_ORG_ID,
    legacy_id: l.id,
    name: l.name,
    company: l.company,
    phone: l.phone,
    email: l.email,
    source: l.source,
    status: l.status,
    value: l.value,
    next_follow_up_label: l.nextFollowUp,
    notes: l.notes,
    owner_name: l.owner,
    created_on_label: l.createdOn,
    converted_customer_id: converted,
  };
});

const mappedDeals = deals.map((d) => ({
  id: deterministicUuid("deal", d.id),
  organization_id: DEMO_ORG_ID,
  legacy_id: d.id,
  name: d.name,
  customer_id: byCompany.get(d.customer.trim().toLowerCase()) ?? null,
  customer_name: d.customer,
  value: d.value,
  stage: d.stage,
  closing_date: parseClosingDate(d.closingDate),
  closing_date_label: d.closingDate,
  probability: d.probability,
}));

const unresolvedMappedDeals = mappedDeals
  .filter((d) => !d.customer_id)
  .map((d) => `${d.legacy_id}:${d.customer_name}`);

const contentHash = createHash("sha256")
  .update(
    JSON.stringify({
      organizationId: DEMO_ORG_ID,
      sourceKind: "localstorage-export",
      customers: mappedCustomers,
      leads: mappedLeads,
      deals: mappedDeals,
    }),
  )
  .digest("hex");

const leadStatusDistribution = leads.reduce((a, l) => {
  a[l.status] = (a[l.status] || 0) + 1;
  return a;
}, {});
const leadSourceDistribution = leads.reduce((a, l) => {
  const key = l.source || "(blank)";
  a[key] = (a[key] || 0) + 1;
  return a;
}, {});
const dealStageDistribution = deals.reduce((a, d) => {
  a[d.stage] = (a[d.stage] || 0) + 1;
  return a;
}, {});
const dealTotal = deals.reduce((s, d) => s + d.value, 0);

const preservedNonCrmCounts = {};
for (const [key, rows] of Object.entries(exported.records || {})) {
  if (["leads", "customers", "deals", "accounts", "contacts"].includes(key)) continue;
  if (Array.isArray(rows)) preservedNonCrmCounts[key] = rows.length;
}
preservedNonCrmCounts.accounts = accounts.length;
preservedNonCrmCounts.contacts = contacts.length;

const canImport =
  ambiguous.length === 0 &&
  unresolvedDealRefs.length === 0 &&
  unresolvedMappedDeals.length === 0 &&
  softDuplicates.length === 0;

const report = {
  projectRef: "jurfixizjquipugmgqtc",
  organization: { id: DEMO_ORG_ID, slug: DEMO_ORG_SLUG },
  sourceFile: exportPath,
  exportedAt: exported.exportedAt,
  activeWorkspaceId: exported.activeWorkspaceId,
  dryRun: true,
  canImport,
  sourceCounts: exported.counts,
  importCounts: {
    customers: mappedCustomers.length,
    leads: mappedLeads.length,
    deals: mappedDeals.length,
  },
  promotedCustomersFromAccounts: promoted,
  ambiguousAccountPromotions: ambiguous,
  unresolvedDealRefs,
  unresolvedMappedDeals,
  softDuplicates,
  sourceAbsentDefaults: {
    leadsMissingValue: (exported.records.leads || [])
      .filter((r) => !("value" in r))
      .map((r) => r.id),
    leadsMissingCreatedOn: (exported.records.leads || [])
      .filter((r) => !("createdOn" in r))
      .map((r) => r.id),
    dealsMissingProbability: (exported.records.deals || [])
      .filter((r) => !("probability" in r))
      .map((r) => r.id),
  },
  leadStatusDistribution,
  leadSourceDistribution,
  dealStageDistribution,
  dealTotal,
  preservedNonCrmCounts,
  contentHash,
  notes: [
    "Accounts promoted to customers using unique company + single primary contact.",
    "Absent numeric/date labels defaulted to 0/empty string (schema defaults), not invented business values.",
    "ERP/workspace extras preserved in export file only (Phase 7).",
    "Auth/session data excluded.",
  ],
};

fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

if (!canImport) {
  console.log(JSON.stringify({ canImport, reportPath, ambiguous, unresolvedDealRefs, unresolvedMappedDeals, softDuplicates }, null, 2));
  process.exit(2);
}

const customerSql = mappedCustomers
  .map(
    (c) =>
      `(${[
        sqlLiteral(c.id),
        sqlLiteral(c.organization_id),
        sqlLiteral(c.legacy_id),
        sqlLiteral(c.name),
        sqlLiteral(c.company),
        sqlLiteral(c.phone),
        sqlLiteral(c.whatsapp_number),
        sqlLiteral(c.email),
        sqlLiteral(c.business_total),
        sqlLiteral(c.outstanding),
        sqlLiteral(c.status),
        sqlLiteral(c.industry),
        sqlLiteral(c.deals_count),
        sqlLiteral(c.owner_name),
        sqlLiteral(c.created_on_label),
        sqlLiteral(c.billing_address),
        sqlLiteral(c.shipping_address),
        sqlLiteral(c.gstin),
        sqlLiteral(c.notes),
      ].join(", ")})`,
  )
  .join(",\n");

const leadSql = mappedLeads
  .map(
    (l) =>
      `(${[
        sqlLiteral(l.id),
        sqlLiteral(l.organization_id),
        sqlLiteral(l.legacy_id),
        sqlLiteral(l.name),
        sqlLiteral(l.company),
        sqlLiteral(l.phone),
        sqlLiteral(l.email),
        sqlLiteral(l.source),
        sqlLiteral(l.status),
        sqlLiteral(l.value),
        sqlLiteral(l.next_follow_up_label),
        sqlLiteral(l.notes),
        sqlLiteral(l.owner_name),
        sqlLiteral(l.created_on_label),
        sqlLiteral(l.converted_customer_id),
      ].join(", ")})`,
  )
  .join(",\n");

const dealSql = mappedDeals
  .map(
    (d) =>
      `(${[
        sqlLiteral(d.id),
        sqlLiteral(d.organization_id),
        sqlLiteral(d.legacy_id),
        sqlLiteral(d.name),
        sqlLiteral(d.customer_id),
        sqlLiteral(d.customer_name),
        sqlLiteral(d.value),
        sqlLiteral(d.stage),
        sqlLiteral(d.closing_date),
        sqlLiteral(d.closing_date_label),
        sqlLiteral(d.probability),
      ].join(", ")})`,
  )
  .join(",\n");

const mappingSql = [
  ...mappedCustomers.map(
    (c) =>
      `(${sqlLiteral(DEMO_ORG_ID)}, 'customer', ${sqlLiteral(c.legacy_id)}, ${sqlLiteral(c.id)})`,
  ),
  ...mappedLeads.map(
    (l) =>
      `(${sqlLiteral(DEMO_ORG_ID)}, 'lead', ${sqlLiteral(l.legacy_id)}, ${sqlLiteral(l.id)})`,
  ),
  ...mappedDeals.map(
    (d) =>
      `(${sqlLiteral(DEMO_ORG_ID)}, 'deal', ${sqlLiteral(d.legacy_id)}, ${sqlLiteral(d.id)})`,
  ),
].join(",\n");

const sql = `-- Phase 6A CRM import into ${DEMO_ORG_SLUG}
-- content_hash=${contentHash}
BEGIN;

INSERT INTO public.data_import_batches (
  organization_id, source_kind, entity, content_hash, record_count, status, notes, applied_at
)
VALUES (
  ${sqlLiteral(DEMO_ORG_ID)},
  'localstorage-export',
  'bundle',
  ${sqlLiteral(contentHash)},
  ${mappedCustomers.length + mappedLeads.length + mappedDeals.length},
  'applied',
  'Phase 6A CRM import from browser export; accounts promoted to customers; ERP deferred',
  timezone('utc', now())
)
ON CONFLICT (organization_id, source_kind, entity, content_hash) DO NOTHING;

INSERT INTO public.customers (
  id, organization_id, legacy_id, name, company, phone, whatsapp_number, email,
  business_total, outstanding, status, industry, deals_count, owner_name,
  created_on_label, billing_address, shipping_address, gstin, notes
) VALUES
${customerSql}
ON CONFLICT (organization_id, legacy_id) DO NOTHING;

INSERT INTO public.leads (
  id, organization_id, legacy_id, name, company, phone, email, source, status, value,
  next_follow_up_label, notes, owner_name, created_on_label, converted_customer_id
) VALUES
${leadSql}
ON CONFLICT (organization_id, legacy_id) DO NOTHING;

INSERT INTO public.deals (
  id, organization_id, legacy_id, name, customer_id, customer_name, value, stage,
  closing_date, closing_date_label, probability
) VALUES
${dealSql}
ON CONFLICT (organization_id, legacy_id) DO NOTHING;

INSERT INTO public.data_id_mappings (organization_id, entity, legacy_id, supabase_id)
VALUES
${mappingSql}
ON CONFLICT (organization_id, entity, legacy_id) DO NOTHING;

COMMIT;
`;

fs.writeFileSync(sqlPath, sql);
console.log(
  JSON.stringify(
    {
      canImport,
      reportPath,
      sqlPath,
      importCounts: report.importCounts,
      dealTotal,
      promoted: promoted.length,
      contentHash,
    },
    null,
    2,
  ),
);
