import { describe, expect, it } from "vitest";

import {
  BUSINESS_COLLECTION_KEYS,
  buildAllDemoBusinessExport,
  sanitizeBusinessValue,
  WORKSPACE_INDEX_KEY,
  type LocalStorageReader,
} from "./export-all-demo-business";

function memoryStorage(
  entries: Record<string, string | null>,
): LocalStorageReader {
  const map = new Map(
    Object.entries(entries).filter(([, value]) => value != null) as Array<
      [string, string]
    >,
  );
  const keys = [...map.keys()].sort();
  return {
    length: keys.length,
    key: (index) => keys[index] ?? null,
    getItem: (key) => map.get(key) ?? null,
  };
}

describe("exportAllDemoBusinessData", () => {
  it("identifies active workspace and merges CRM/ERP collections without duplicates", () => {
    const workspaceId = "3f850a0f-2605-49b0-adf2-c0646d5d4bf7";
    const storage = memoryStorage({
      [WORKSPACE_INDEX_KEY]: JSON.stringify({ activeWorkspaceId: workspaceId }),
      [`${WORKSPACE_INDEX_KEY}:${workspaceId}`]: JSON.stringify({
        leads: [
          { id: "lead-1", name: "Anya", status: "New" },
          { id: "lead-2", name: "Ravi", status: "Qualified" },
        ],
        deals: [{ id: "deal-1", name: "Hospital EMR", value: 250000 }],
        customers: [{ id: "cust-1", name: "City Care" }],
      }),
      [`yaglob-industry-hospital-v1:${workspaceId}`]: JSON.stringify({
        departments: [{ id: "dept-001", name: "General Medicine" }],
        leads: [{ id: "lead-1", name: "Anya duplicate" }],
      }),
      "yaglob.demo.customers.v1": JSON.stringify([
        { id: "cust-1", name: "City Care duplicate" },
        { id: "cust-2", name: "Manual Customer" },
      ]),
      "yaglob.demo.deals.v1": JSON.stringify([
        { id: "deal-1", name: "Hospital EMR duplicate" },
        { id: "deal-2", name: "Manual Deal", value: 1000 },
      ]),
      "yaglob.demo.appState.v1": JSON.stringify({
        products: [{ id: "p-1", name: "Service A" }],
        vendors: [{ id: "v-1", name: "Vendor A" }],
        quotations: [],
        payments: [],
        purchaseOrders: [],
        stockMovements: [],
        invoiceIndex: [{ id: "inv-1", number: "INV-1" }],
      }),
      "yaglob.auth.session.v1": JSON.stringify({
        token: "should-not-export",
        userId: "user-admin",
      }),
      "yaglob.auth.users.v1": JSON.stringify({
        users: [{ id: "user-admin", password: { hash: "x", salt: "y" } }],
      }),
    });

    const bundle = buildAllDemoBusinessExport(
      storage,
      new Date("2026-12-01T05:00:00.000Z"),
    );

    expect(bundle.kind).toBe("demo-business-export");
    expect(bundle.activeWorkspaceId).toBe(workspaceId);
    expect(bundle.sourceKeys).toContain(`${WORKSPACE_INDEX_KEY}:${workspaceId}`);
    expect(bundle.sourceKeys).not.toContain("yaglob.auth.session.v1");
    expect(bundle.excludedKeys).toEqual(
      expect.arrayContaining([
        "yaglob.auth.session.v1",
        "yaglob.auth.users.v1",
      ]),
    );
    expect(bundle.counts["leads"]).toBe(2);
    expect(bundle.counts["customers"]).toBe(2);
    expect(bundle.counts["deals"]).toBe(2);
    expect(bundle.counts["departments"]).toBe(1);
    expect(bundle.counts["products"]).toBe(1);
    expect(bundle.counts["invoiceIndex"]).toBe(1);
    expect(
      bundle.records["leads"]?.map((row) => (row as { id: string }).id),
    ).toEqual(["lead-1", "lead-2"]);
    expect(JSON.stringify(bundle)).not.toMatch(/should-not-export/);
  });

  it("strips sensitive fields from exported payloads", () => {
    const cleaned = sanitizeBusinessValue({
      id: "u1",
      name: "Admin",
      password: { hash: "x", salt: "y" },
      accessToken: "tok",
      nested: { session: "abc", note: "keep" },
    });
    expect(cleaned).toEqual({
      id: "u1",
      name: "Admin",
      nested: { note: "keep" },
    });
  });

  it("covers expected business collection keys", () => {
    expect(BUSINESS_COLLECTION_KEYS).toContain("leads");
    expect(BUSINESS_COLLECTION_KEYS).toContain("purchaseOrders");
  });
});
