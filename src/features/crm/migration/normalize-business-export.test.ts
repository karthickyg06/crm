import { describe, expect, it } from "vitest";

import { normalizeBusinessExport } from "./normalize-business-export";

describe("normalizeBusinessExport", () => {
  it("promotes unique accounts with one contact and resolves deal refs", () => {
    const result = normalizeBusinessExport({
      kind: "demo-business-export",
      exportedAt: "2026-12-01T00:00:00.000Z",
      records: {
        customers: [
          {
            id: "c1",
            name: "Existing",
            company: "Fieldwork Labs",
            email: "a@example.com",
            phone: "1",
          },
        ],
        accounts: [
          {
            id: "account-1",
            company: "Prism Retail Co.",
            industry: "Retail",
            city: "Mumbai",
            phone: "2",
            owner: "Rohan",
          },
        ],
        contacts: [
          {
            id: "contact-1",
            name: "Ritika",
            account: "Prism Retail Co.",
            email: "r@example.com",
            phone: "3",
            designation: "Ops",
          },
        ],
        leads: [
          {
            id: "lead-1",
            name: "Anya",
            company: "Prism Retail Co.",
            email: "a@prism.example",
            phone: "4",
            source: "Website",
            status: "New",
            owner: "Rohan",
          },
        ],
        deals: [
          {
            id: "deal-1",
            name: "Suite",
            account: "Prism Retail Co.",
            amount: 100,
            stage: "Proposal",
            expectedClose: "2026-12-18",
          },
          {
            id: "d1",
            name: "Legacy",
            customer: "Fieldwork Labs",
            value: 50,
            stage: "Won",
            closingDate: "2026-05-01",
            probability: 100,
          },
        ],
        products: [{ id: "p1" }],
      },
    });

    expect(result.ambiguousAccountPromotions).toEqual([]);
    expect(result.unresolvedDealRefs).toEqual([]);
    expect(result.softDuplicates).toEqual([]);
    expect(result.bundle.customers).toHaveLength(2);
    expect(result.bundle.leads).toHaveLength(1);
    expect(result.bundle.deals).toHaveLength(2);
    expect(result.bundle.deals[0]?.customer).toBe("Prism Retail Co.");
    expect(result.bundle.deals[0]?.value).toBe(100);
    expect(result.preservedNonCrmCounts["products"]).toBe(1);
    expect(result.sourceAbsentDefaults.leadsMissingValue).toContain("lead-1");
  });

  it("stops on ambiguous account contact mapping", () => {
    const result = normalizeBusinessExport({
      records: {
        customers: [],
        accounts: [{ id: "account-1", company: "Acme" }],
        contacts: [
          { id: "c1", name: "A", account: "Acme", email: "a@x.com" },
          { id: "c2", name: "B", account: "Acme", email: "b@x.com" },
        ],
        leads: [],
        deals: [{ id: "d1", name: "Deal", account: "Acme", amount: 1 }],
      },
    });
    expect(result.ambiguousAccountPromotions.length).toBe(1);
    expect(result.unresolvedDealRefs.length).toBeGreaterThan(0);
  });
});
