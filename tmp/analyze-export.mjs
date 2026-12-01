import fs from "fs";

const b = JSON.parse(
  fs.readFileSync("./tmp/yaglob-demo-business-export-2026-12-01.json", "utf8"),
);
const leads = b.records.leads;
const customers = b.records.customers;
const deals = b.records.deals;
const accounts = b.records.accounts;
const contacts = b.records.contacts;

console.log(
  "leads missing value field",
  leads.filter((l) => !("value" in l)).map((l) => l.id),
);
console.log(
  "leads sample fields present",
  leads.map((l) => ({
    id: l.id,
    keys: Object.keys(l).sort(),
    value: l.value ?? null,
    createdOn: l.createdOn ?? null,
  })),
);

const custCompanies = new Set(
  customers.map((c) => c.company.trim().toLowerCase()),
);
const acctCompanies = new Set(
  accounts.map((a) => a.company.trim().toLowerCase()),
);
console.log(
  "account/customer overlap",
  [...acctCompanies].filter((c) => custCompanies.has(c)),
);
console.log(
  "accounts not in customers",
  [...acctCompanies].filter((c) => !custCompanies.has(c)),
);

for (const d of deals) {
  const ref = (d.customer || d.account || "").trim();
  const key = ref.toLowerCase();
  const asCust = customers.find(
    (c) => c.company.trim().toLowerCase() === key,
  );
  const asAcct = accounts.find((a) => a.company.trim().toLowerCase() === key);
  console.log({
    deal: d.id,
    ref,
    value: d.value ?? d.amount,
    close: d.closingDate ?? d.expectedClose,
    stage: d.stage,
    probability: d.probability ?? null,
    matchCustomer: asCust?.id || null,
    matchAccount: asAcct?.id || null,
  });
}

function soft(arr, keyFn) {
  const m = new Map();
  for (const r of arr) {
    const k = keyFn(r);
    if (!k) continue;
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(r.id);
  }
  return [...m.entries()].filter(([, ids]) => ids.length > 1);
}

console.log(
  "lead email soft",
  soft(leads, (l) => l.email?.trim().toLowerCase()),
);
console.log(
  "lead company+name soft",
  soft(
    leads,
    (l) => `${l.company}|${l.name}`.toLowerCase(),
  ),
);
console.log(
  "customer email soft",
  soft(customers, (c) => c.email?.trim().toLowerCase()),
);
console.log(
  "customer company soft",
  soft(customers, (c) => c.company?.trim().toLowerCase()),
);
console.log(
  "deal name+ref soft",
  soft(
    deals,
    (d) => `${d.name}|${d.customer || d.account}`.toLowerCase(),
  ),
);

console.log(
  "lead statuses",
  leads.reduce((a, l) => {
    a[l.status] = (a[l.status] || 0) + 1;
    return a;
  }, {}),
);
console.log(
  "deal stages",
  deals.reduce((a, d) => {
    a[d.stage] = (a[d.stage] || 0) + 1;
    return a;
  }, {}),
);
console.log(
  "deal total",
  deals.reduce((s, d) => s + (Number(d.value ?? d.amount) || 0), 0),
);

for (const a of accounts) {
  const contact = contacts.find(
    (c) => c.account.trim().toLowerCase() === a.company.trim().toLowerCase(),
  );
  console.log({
    account: a.id,
    company: a.company,
    contact: contact
      ? { id: contact.id, name: contact.name, email: contact.email }
      : null,
  });
}
