import { describe, expect, it } from "vitest";

import { mapDbLeadToUi, mapDbLeadsToUi } from "./map";
import type { LeadRow } from "./types";

function sampleRow(overrides: Partial<LeadRow> = {}): LeadRow {
  return {
    id: "11111111-1111-4111-8111-111111111201",
    organization_id: "11111111-1111-4111-8111-111111111101",
    legacy_id: "l1",
    name: "Aarav Mehta",
    company: "Northstar Studio",
    phone: "+91 98765 41028",
    email: "aarav@northstar.co",
    source: "Website",
    status: "Qualified",
    value: 185000,
    next_follow_up_label: "28 Apr, 2026",
    notes: "Looking for a quarterly brand and web retainer.",
    owner_name: "Jane Mitchell",
    created_on_label: "2 Dec 2026",
    converted_customer_id: null,
    created_at: "2026-12-01T00:00:00.000Z",
    updated_at: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("mapDbLeadToUi", () => {
  it("maps Supabase columns onto the existing Lead UI model", () => {
    const lead = mapDbLeadToUi(sampleRow());
    expect(lead).toEqual({
      id: "11111111-1111-4111-8111-111111111201",
      name: "Aarav Mehta",
      company: "Northstar Studio",
      phone: "+91 98765 41028",
      email: "aarav@northstar.co",
      source: "Website",
      status: "Qualified",
      value: 185000,
      nextFollowUp: "28 Apr, 2026",
      notes: "Looking for a quarterly brand and web retainer.",
      owner: "Jane Mitchell",
      createdOn: "2 Dec 2026",
    });
  });

  it("defaults missing labels and numeric values safely", () => {
    const lead = mapDbLeadToUi(
      sampleRow({
        value: Number.NaN,
        next_follow_up_label: "",
        owner_name: "",
        created_on_label: "",
        status: "",
      }),
    );
    expect(lead.value).toBe(0);
    expect(lead.nextFollowUp).toBe("—");
    expect(lead.owner).toBe("");
    expect(lead.createdOn).toBe("");
    expect(lead.status).toBe("New");
  });

  it("maps collections without inventing rows", () => {
    expect(mapDbLeadsToUi([])).toEqual([]);
    expect(mapDbLeadsToUi([sampleRow()])).toHaveLength(1);
  });
});
