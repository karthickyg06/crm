import { describe, expect, it } from "vitest";

import {
  assertDealId,
  assertDealStage,
  sanitizeDealWriteInput,
} from "./validate";

describe("sanitizeDealWriteInput", () => {
  it("accepts a valid create/update payload", () => {
    const input = sanitizeDealWriteInput({
      name: "  Harbor rebrand ",
      customer: " Harbor & Co ",
      value: "185000",
      stage: "Proposal",
      closingDate: "2026-05-31",
      probability: "40",
    });
    expect(input.name).toBe("Harbor rebrand");
    expect(input.customer).toBe("Harbor & Co");
    expect(input.value).toBe(185000);
    expect(input.probability).toBe(40);
    expect(input.customerId).toBeNull();
  });

  it("rejects missing required fields and invalid amounts", () => {
    expect(() => sanitizeDealWriteInput({ name: "", customer: "Co" })).toThrowError(
      /Deal name is required/,
    );
    expect(() =>
      sanitizeDealWriteInput({ name: "A", value: -5 }),
    ).toThrowError(/cannot be negative/);
    expect(() =>
      sanitizeDealWriteInput({ name: "A", probability: 120 }),
    ).toThrowError(/between 0 and 100/);
  });

  it("rejects invalid stage and status values", () => {
    expect(() =>
      sanitizeDealWriteInput({ name: "A", stage: "Archived" }),
    ).toThrowError(/Deal stage is invalid/);
    expect(() => assertDealStage("Nope")).toThrowError(/Deal stage is invalid/);
    expect(assertDealStage("Won")).toBe("Won");
  });

  it("rejects client-supplied organization and unsupported lead links", () => {
    expect(() =>
      sanitizeDealWriteInput({
        name: "A",
        organization_id: "org-1",
      }),
    ).toThrowError(/Organization context cannot be supplied/);
    expect(() =>
      sanitizeDealWriteInput({
        name: "A",
        organizationId: "org-1",
      }),
    ).toThrowError(/Organization context cannot be supplied/);
    expect(() =>
      sanitizeDealWriteInput({
        name: "A",
        lead_id: "lead-1",
      }),
    ).toThrowError(/lead association is not supported/);
  });
});

describe("assertDealId", () => {
  it("requires a non-empty id", () => {
    expect(assertDealId(" deal-1 ")).toBe("deal-1");
    expect(() => assertDealId("")).toThrowError(/Deal id is required/);
  });
});
