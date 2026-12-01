import { describe, expect, it } from "vitest";

import {
  mapDbCustomerToUi,
  mapDbCustomersToUi,
  mapWriteInputToInsert,
  mapWriteInputToUpdate,
} from "./map";
import type { CustomerRow } from "./types";

function sampleRow(overrides: Partial<CustomerRow> = {}): CustomerRow {
  return {
    id: "11111111-1111-4111-8111-111111111301",
    organization_id: "11111111-1111-4111-8111-111111111101",
    legacy_id: "c1",
    name: "Priya Nair",
    company: "Harbor & Co",
    phone: "+91 98111 22334",
    whatsapp_number: "+91 98111 22334",
    email: "priya@harbor.co",
    business_total: 250000,
    outstanding: 12000,
    status: "Active",
    industry: "Retail",
    deals_count: 3,
    owner_name: "Jane Mitchell",
    created_on_label: "2 Dec 2026",
    billing_address: "12 Marine Drive, Mumbai",
    shipping_address: "12 Marine Drive, Mumbai",
    gstin: "27AABCU9603R1ZM",
    notes: "Prefers email follow-ups.",
    created_at: "2026-12-01T00:00:00.000Z",
    updated_at: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("mapDbCustomerToUi", () => {
  it("maps Supabase columns onto the existing Customer UI model", () => {
    const customer = mapDbCustomerToUi(sampleRow());
    expect(customer).toEqual({
      id: "11111111-1111-4111-8111-111111111301",
      name: "Priya Nair",
      company: "Harbor & Co",
      phone: "+91 98111 22334",
      whatsappNumber: "+91 98111 22334",
      email: "priya@harbor.co",
      business: 250000,
      outstanding: 12000,
      status: "Active",
      industry: "Retail",
      deals: 3,
      owner: "Jane Mitchell",
      createdOn: "2 Dec 2026",
      billingAddress: "12 Marine Drive, Mumbai",
      shippingAddress: "12 Marine Drive, Mumbai",
      gstin: "27AABCU9603R1ZM",
      notes: "Prefers email follow-ups.",
    });
  });

  it("defaults missing labels and numeric values safely", () => {
    const customer = mapDbCustomerToUi(
      sampleRow({
        business_total: Number.NaN,
        outstanding: Number.NaN,
        deals_count: Number.NaN,
        whatsapp_number: "",
        status: "",
        industry: "",
        owner_name: "",
        created_on_label: "",
      }),
    );
    expect(customer.business).toBe(0);
    expect(customer.outstanding).toBe(0);
    expect(customer.deals).toBe(0);
    expect(customer.whatsappNumber).toBe("+91 98111 22334");
    expect(customer.status).toBe("Active");
    expect(customer.industry).toBe("Services");
    expect(customer.owner).toBe("");
    expect(customer.createdOn).toBe("");
  });

  it("maps collections without inventing rows", () => {
    expect(mapDbCustomersToUi([])).toEqual([]);
    expect(mapDbCustomersToUi([sampleRow()])).toHaveLength(1);
  });
});

describe("customer write mappers", () => {
  const input = {
    name: "Priya Nair",
    company: "Harbor & Co",
    phone: "+91 98111 22334",
    whatsappNumber: "+91 98111 22334",
    email: "priya@harbor.co",
    business: 250000,
    outstanding: 0,
    status: "Active",
    industry: "Retail",
    deals: 3,
    owner: "Jane Mitchell",
    createdOn: "2 Dec 2026",
    billingAddress: "12 Marine Drive, Mumbai",
    shippingAddress: "12 Marine Drive, Mumbai",
    gstin: "27AABCU9603R1ZM",
    notes: "Prefers email follow-ups.",
  };

  it("injects organization_id on insert only", () => {
    const insert = mapWriteInputToInsert(input, "org-1");
    expect(insert.organization_id).toBe("org-1");
    expect(insert.legacy_id).toBeNull();
    expect(insert.business_total).toBe(250000);
    expect(insert.deals_count).toBe(3);
  });

  it("never includes organization_id on update payloads", () => {
    const update = mapWriteInputToUpdate(input);
    expect(update).not.toHaveProperty("organization_id");
    expect(update.name).toBe("Priya Nair");
    expect(update.whatsapp_number).toBe("+91 98111 22334");
  });
});
