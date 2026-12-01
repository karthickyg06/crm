import { describe, expect, it } from "vitest";

import { assertLeadId, sanitizeLeadWriteInput } from "./validate";

describe("sanitizeLeadWriteInput", () => {
  it("accepts a valid create/update payload", () => {
    const input = sanitizeLeadWriteInput({
      name: "  Aarav Mehta ",
      company: " Northstar ",
      phone: "+91 1",
      email: "aarav@northstar.co",
      source: "Website",
      status: "Qualified",
      value: "185000",
      nextFollowUp: "28 Apr, 2026",
      notes: "Retainer",
      owner: "Jane",
      createdOn: "2 Dec 2026",
    });
    expect(input.name).toBe("Aarav Mehta");
    expect(input.company).toBe("Northstar");
    expect(input.value).toBe(185000);
    expect(input.status).toBe("Qualified");
  });

  it("rejects missing required fields", () => {
    expect(() =>
      sanitizeLeadWriteInput({ name: "", company: "Co" }),
    ).toThrowError(/Lead name is required/);
    expect(() =>
      sanitizeLeadWriteInput({ name: "A", company: "  " }),
    ).toThrowError(/Company is required/);
  });

  it("rejects invalid email and negative values", () => {
    expect(() =>
      sanitizeLeadWriteInput({
        name: "A",
        company: "B",
        email: "not-an-email",
      }),
    ).toThrowError(/Email format is invalid/);
    expect(() =>
      sanitizeLeadWriteInput({
        name: "A",
        company: "B",
        value: -5,
      }),
    ).toThrowError(/cannot be negative/);
  });

  it("rejects client-supplied organization identifiers", () => {
    expect(() =>
      sanitizeLeadWriteInput({
        name: "A",
        company: "B",
        organization_id: "org-1",
      }),
    ).toThrowError(/Organization context cannot be supplied/);
    expect(() =>
      sanitizeLeadWriteInput({
        name: "A",
        company: "B",
        organizationId: "org-1",
      }),
    ).toThrowError(/Organization context cannot be supplied/);
  });
});

describe("assertLeadId", () => {
  it("requires a non-empty id", () => {
    expect(assertLeadId(" lead-1 ")).toBe("lead-1");
    expect(() => assertLeadId("")).toThrowError(/Lead id is required/);
  });
});
