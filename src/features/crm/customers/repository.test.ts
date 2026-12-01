import { describe, expect, it, vi } from "vitest";

import {
  createCustomerForOrganization,
  deleteCustomerForOrganization,
  getCustomerForOrganization,
  listCustomersForOrganization,
  updateCustomerForOrganization,
} from "./repository.server";
import { CustomersError } from "./types";

const sampleInput = {
  name: "Test Customer",
  company: "Co",
  phone: "",
  whatsappNumber: "",
  email: "t@example.com",
  business: 10,
  outstanding: 0,
  status: "Active",
  industry: "Services",
  deals: 0,
  owner: "Owner",
  createdOn: "1 Dec 2026",
  billingAddress: "",
  shippingAddress: "",
  gstin: "",
  notes: "",
};

const sampleRow = {
  id: "customer-1",
  organization_id: "org-1",
  legacy_id: null,
  name: "Test Customer",
  company: "Co",
  phone: "",
  whatsapp_number: "",
  email: "t@example.com",
  business_total: 10,
  outstanding: 0,
  status: "Active",
  industry: "Services",
  deals_count: 0,
  owner_name: "Owner",
  created_on_label: "1 Dec 2026",
  billing_address: "",
  shipping_address: "",
  gstin: "",
  notes: "",
  created_at: "2026-12-01T00:00:00.000Z",
  updated_at: "2026-12-01T00:00:00.000Z",
};

function createListClientMock(result: {
  data: unknown;
  error: { message: string } | null;
}) {
  const order = vi.fn().mockResolvedValue(result);
  const eq = vi.fn().mockReturnValue({ order });
  const select = vi.fn().mockReturnValue({ eq });
  const from = vi.fn().mockReturnValue({ select });
  return { client: { from } as never, from, select, eq, order };
}

describe("listCustomersForOrganization", () => {
  it("rejects empty organization ids before querying", async () => {
    const { client, from } = createListClientMock({ data: [], error: null });
    await expect(
      listCustomersForOrganization(client, "  "),
    ).rejects.toMatchObject({
      code: "no_active_organization",
    });
    expect(from).not.toHaveBeenCalled();
  });

  it("always scopes the query to organization_id", async () => {
    const { client, from, select, eq, order } = createListClientMock({
      data: [sampleRow],
      error: null,
    });
    const rows = await listCustomersForOrganization(client, "org-1");
    expect(from).toHaveBeenCalledWith("customers");
    expect(select).toHaveBeenCalled();
    expect(eq).toHaveBeenCalledWith("organization_id", "org-1");
    expect(order).toHaveBeenCalledWith("created_at", { ascending: false });
    expect(rows).toEqual([sampleRow]);
  });

  it("maps query failures without leaking details", async () => {
    const { client } = createListClientMock({
      data: null,
      error: { message: "permission denied for table customers" },
    });
    await expect(
      listCustomersForOrganization(client, "org-1"),
    ).rejects.toBeInstanceOf(CustomersError);
    await expect(
      listCustomersForOrganization(client, "org-1"),
    ).rejects.toMatchObject({
      code: "query_failed",
    });
  });
});

describe("getCustomerForOrganization", () => {
  it("scopes read by id and organization_id", async () => {
    const maybeSingle = vi
      .fn()
      .mockResolvedValue({ data: sampleRow, error: null });
    const eqOrg = vi.fn().mockReturnValue({ maybeSingle });
    const eqId = vi.fn().mockReturnValue({ eq: eqOrg });
    const select = vi.fn().mockReturnValue({ eq: eqId });
    const from = vi.fn().mockReturnValue({ select });

    const row = await getCustomerForOrganization(
      { from } as never,
      "org-1",
      "customer-1",
    );
    expect(from).toHaveBeenCalledWith("customers");
    expect(eqId).toHaveBeenCalledWith("id", "customer-1");
    expect(eqOrg).toHaveBeenCalledWith("organization_id", "org-1");
    expect(row.id).toBe("customer-1");
  });

  it("maps cross-organization misses to not_found", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
    const eqOrg = vi.fn().mockReturnValue({ maybeSingle });
    const eqId = vi.fn().mockReturnValue({ eq: eqOrg });
    const select = vi.fn().mockReturnValue({ eq: eqId });
    const from = vi.fn().mockReturnValue({ select });
    await expect(
      getCustomerForOrganization(
        { from } as never,
        "org-1",
        "other-org-customer",
      ),
    ).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("createCustomerForOrganization", () => {
  it("inserts with server organization_id and returns the row", async () => {
    const single = vi.fn().mockResolvedValue({ data: sampleRow, error: null });
    const select = vi.fn().mockReturnValue({ single });
    const insert = vi.fn().mockReturnValue({ select });
    const from = vi.fn().mockReturnValue({ insert });
    const client = { from } as never;

    const row = await createCustomerForOrganization(
      client,
      "org-1",
      sampleInput,
    );
    expect(from).toHaveBeenCalledWith("customers");
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        organization_id: "org-1",
        name: "Test Customer",
        status: "Active",
      }),
    );
    expect(row.id).toBe("customer-1");
  });

  it("maps insert failures to mutation_failed", async () => {
    const single = vi
      .fn()
      .mockResolvedValue({ data: null, error: { message: "rls" } });
    const select = vi.fn().mockReturnValue({ single });
    const insert = vi.fn().mockReturnValue({ select });
    const from = vi.fn().mockReturnValue({ insert });
    await expect(
      createCustomerForOrganization({ from } as never, "org-1", sampleInput),
    ).rejects.toMatchObject({ code: "mutation_failed" });
  });
});

describe("updateCustomerForOrganization", () => {
  it("updates only within organization_id and customer id", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: { ...sampleRow, status: "Inactive" },
      error: null,
    });
    const select = vi.fn().mockReturnValue({ maybeSingle });
    const eqOrg = vi.fn().mockReturnValue({ select });
    const eqId = vi.fn().mockReturnValue({ eq: eqOrg });
    const update = vi.fn().mockReturnValue({ eq: eqId });
    const from = vi.fn().mockReturnValue({ update });

    const row = await updateCustomerForOrganization(
      { from } as never,
      "org-1",
      "customer-1",
      { ...sampleInput, status: "Inactive" },
    );
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ status: "Inactive" }),
    );
    const firstUpdateArg = update.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(firstUpdateArg).toBeTruthy();
    expect(firstUpdateArg).not.toHaveProperty("organization_id");
    expect(eqId).toHaveBeenCalledWith("id", "customer-1");
    expect(eqOrg).toHaveBeenCalledWith("organization_id", "org-1");
    expect(row.status).toBe("Inactive");
  });

  it("maps missing rows to not_found", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
    const select = vi.fn().mockReturnValue({ maybeSingle });
    const eqOrg = vi.fn().mockReturnValue({ select });
    const eqId = vi.fn().mockReturnValue({ eq: eqOrg });
    const update = vi.fn().mockReturnValue({ eq: eqId });
    const from = vi.fn().mockReturnValue({ update });
    await expect(
      updateCustomerForOrganization(
        { from } as never,
        "org-1",
        "missing",
        sampleInput,
      ),
    ).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("deleteCustomerForOrganization", () => {
  it("deletes with id + organization_id scope", async () => {
    const maybeSingle = vi
      .fn()
      .mockResolvedValue({ data: { id: "customer-1" }, error: null });
    const select = vi.fn().mockReturnValue({ maybeSingle });
    const eqOrg = vi.fn().mockReturnValue({ select });
    const eqId = vi.fn().mockReturnValue({ eq: eqOrg });
    const del = vi.fn().mockReturnValue({ eq: eqId });
    const from = vi.fn().mockReturnValue({ delete: del });

    await deleteCustomerForOrganization(
      { from } as never,
      "org-1",
      "customer-1",
    );
    expect(eqId).toHaveBeenCalledWith("id", "customer-1");
    expect(eqOrg).toHaveBeenCalledWith("organization_id", "org-1");
  });

  it("maps mutation failures safely", async () => {
    const maybeSingle = vi
      .fn()
      .mockResolvedValue({ data: null, error: { message: "boom" } });
    const select = vi.fn().mockReturnValue({ maybeSingle });
    const eqOrg = vi.fn().mockReturnValue({ select });
    const eqId = vi.fn().mockReturnValue({ eq: eqOrg });
    const del = vi.fn().mockReturnValue({ eq: eqId });
    const from = vi.fn().mockReturnValue({ delete: del });
    await expect(
      deleteCustomerForOrganization({ from } as never, "org-1", "customer-1"),
    ).rejects.toMatchObject({ code: "mutation_failed" });
  });
});
