import { describe, expect, it } from "vitest";

import {
  mapDbDealToUi,
  mapDbDealsToUi,
  mapWriteInputToInsert,
  mapWriteInputToUpdate,
  parseClosingDate,
} from "./map";
import type { DealRow } from "./types";

function sampleRow(overrides: Partial<DealRow> = {}): DealRow {
  return {
    id: "11111111-1111-4111-8111-111111111401",
    organization_id: "11111111-1111-4111-8111-111111111101",
    legacy_id: "d1",
    name: "Harbor rebrand",
    customer_id: "11111111-1111-4111-8111-111111111301",
    customer_name: "Harbor & Co",
    value: 185000,
    stage: "Proposal",
    closing_date: "2026-05-31",
    closing_date_label: "2026-05-31",
    probability: 40,
    created_at: "2026-12-01T00:00:00.000Z",
    updated_at: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("mapDbDealToUi", () => {
  it("maps Supabase columns onto the existing Deal UI model", () => {
    expect(mapDbDealToUi(sampleRow())).toEqual({
      id: "11111111-1111-4111-8111-111111111401",
      name: "Harbor rebrand",
      customer: "Harbor & Co",
      value: 185000,
      stage: "Proposal",
      closingDate: "2026-05-31",
      probability: 40,
    });
  });

  it("defaults missing labels and numeric values safely", () => {
    const deal = mapDbDealToUi(
      sampleRow({
        value: Number.NaN,
        probability: Number.NaN,
        stage: "",
        closing_date_label: "",
        closing_date: null,
        customer_name: "",
      }),
    );
    expect(deal.value).toBe(0);
    expect(deal.probability).toBe(0);
    expect(deal.stage).toBe("New");
    expect(deal.closingDate).toBe("");
    expect(deal.customer).toBe("");
  });

  it("maps collections without inventing rows", () => {
    expect(mapDbDealsToUi([])).toEqual([]);
    expect(mapDbDealsToUi([sampleRow()])).toHaveLength(1);
  });
});

describe("deal write mappers", () => {
  const input = {
    name: "Harbor rebrand",
    customer: "Harbor & Co",
    customerId: "customer-1",
    value: 185000,
    stage: "Proposal",
    closingDate: "2026-05-31",
    probability: 40,
  };

  it("injects organization_id on insert and uses resolved customer_id", () => {
    const insert = mapWriteInputToInsert(input, "org-1", "customer-1");
    expect(insert.organization_id).toBe("org-1");
    expect(insert.customer_id).toBe("customer-1");
    expect(insert.customer_name).toBe("Harbor & Co");
    expect(insert.closing_date).toBe("2026-05-31");
  });

  it("never includes organization_id on update payloads", () => {
    const update = mapWriteInputToUpdate(input, "customer-1");
    expect(update).not.toHaveProperty("organization_id");
    expect(update.stage).toBe("Proposal");
  });

  it("parses closing dates safely", () => {
    expect(parseClosingDate("2026-05-31")).toBe("2026-05-31");
    expect(parseClosingDate("")).toBeNull();
    expect(parseClosingDate("not-a-date")).toBeNull();
  });
});
