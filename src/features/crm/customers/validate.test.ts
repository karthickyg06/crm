import { describe, expect, it } from "vitest";

import { assertCustomerId, sanitizeCustomerWriteInput } from "./validate";

describe("sanitizeCustomerWriteInput", () => {
  it("accepts a valid create/update payload", () => {
    const input = sanitizeCustomerWriteInput({
      name: "  Priya Nair ",
      company: " Harbor & Co ",
      phone: "+91 98111 22334",
      whatsappNumber: "+91 98111 22334",
      email: "priya@harbor.co",
      business: "250000",
      outstanding: "0",
      status: "Active",
      industry: "Retail",
      deals: "3",
      owner: "Jane",
      createdOn: "2 Dec 2026",
      billingAddress: "12 Marine Drive",
      shippingAddress: "12 Marine Drive",
      gstin: "27AABCU9603R1ZM",
      notes: "Follow up",
    });
    expect(input.name).toBe("Priya Nair");
    expect(input.company).toBe("Harbor & Co");
    expect(input.business).toBe(250000);
    expect(input.deals).toBe(3);
    expect(input.status).toBe("Active");
  });

  it("rejects missing required fields", () => {
    expect(() =>
      sanitizeCustomerWriteInput({ name: "", company: "Co" }),
    ).toThrowError(/Customer name is required/);
    expect(() =>
      sanitizeCustomerWriteInput({ name: "A", company: "  " }),
    ).toThrowError(/Company is required/);
  });

  it("rejects invalid email and negative amounts", () => {
    expect(() =>
      sanitizeCustomerWriteInput({
        name: "A",
        company: "B",
        email: "not-an-email",
      }),
    ).toThrowError(/Email format is invalid/);
    expect(() =>
      sanitizeCustomerWriteInput({
        name: "A",
        company: "B",
        business: -5,
      }),
    ).toThrowError(/cannot be negative/);
  });

  it("rejects client-supplied organization identifiers", () => {
    expect(() =>
      sanitizeCustomerWriteInput({
        name: "A",
        company: "B",
        organization_id: "org-1",
      }),
    ).toThrowError(/Organization context cannot be supplied/);
    expect(() =>
      sanitizeCustomerWriteInput({
        name: "A",
        company: "B",
        organizationId: "org-1",
      }),
    ).toThrowError(/Organization context cannot be supplied/);
  });
});

describe("assertCustomerId", () => {
  it("requires a non-empty id", () => {
    expect(assertCustomerId(" customer-1 ")).toBe("customer-1");
    expect(() => assertCustomerId("")).toThrowError(/Customer id is required/);
  });
});
