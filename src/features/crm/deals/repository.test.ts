import { describe, expect, it, vi } from "vitest";

import {
  createDealForOrganization,
  deleteDealForOrganization,
  getDealForOrganization,
  listDealsForOrganization,
  resolveDealCustomerLink,
  updateDealForOrganization,
  updateDealStageForOrganization,
} from "./repository.server";
import { DealsError } from "./types";

const sampleInput = {
  name: "Test Deal",
  customer: "Co",
  customerId: null as string | null,
  value: 10,
  stage: "New",
  closingDate: "2026-05-31",
  probability: 25,
};

const sampleRow = {
  id: "deal-1",
  organization_id: "org-1",
  legacy_id: null,
  name: "Test Deal",
  customer_id: "customer-1",
  customer_name: "Co",
  value: 10,
  stage: "New",
  closing_date: "2026-05-31",
  closing_date_label: "2026-05-31",
  probability: 25,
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

describe("listDealsForOrganization", () => {
  it("rejects empty organization ids before querying", async () => {
    const { client, from } = createListClientMock({ data: [], error: null });
    await expect(listDealsForOrganization(client, "  ")).rejects.toMatchObject({
      code: "no_active_organization",
    });
    expect(from).not.toHaveBeenCalled();
  });

  it("always scopes the query to organization_id", async () => {
    const { client, from, select, eq, order } = createListClientMock({
      data: [sampleRow],
      error: null,
    });
    const rows = await listDealsForOrganization(client, "org-1");
    expect(from).toHaveBeenCalledWith("deals");
    expect(select).toHaveBeenCalled();
    expect(eq).toHaveBeenCalledWith("organization_id", "org-1");
    expect(order).toHaveBeenCalledWith("created_at", { ascending: false });
    expect(rows).toEqual([sampleRow]);
  });

  it("maps query failures without leaking details", async () => {
    const { client } = createListClientMock({
      data: null,
      error: { message: "permission denied for table deals" },
    });
    await expect(listDealsForOrganization(client, "org-1")).rejects.toBeInstanceOf(
      DealsError,
    );
    await expect(listDealsForOrganization(client, "org-1")).rejects.toMatchObject({
      code: "query_failed",
    });
  });
});

describe("getDealForOrganization", () => {
  it("scopes read by id and organization_id", async () => {
    const maybeSingle = vi
      .fn()
      .mockResolvedValue({ data: sampleRow, error: null });
    const eqOrg = vi.fn().mockReturnValue({ maybeSingle });
    const eqId = vi.fn().mockReturnValue({ eq: eqOrg });
    const select = vi.fn().mockReturnValue({ eq: eqId });
    const from = vi.fn().mockReturnValue({ select });

    const row = await getDealForOrganization(
      { from } as never,
      "org-1",
      "deal-1",
    );
    expect(eqId).toHaveBeenCalledWith("id", "deal-1");
    expect(eqOrg).toHaveBeenCalledWith("organization_id", "org-1");
    expect(row.id).toBe("deal-1");
  });

  it("maps cross-organization misses to not_found", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
    const eqOrg = vi.fn().mockReturnValue({ maybeSingle });
    const eqId = vi.fn().mockReturnValue({ eq: eqOrg });
    const select = vi.fn().mockReturnValue({ eq: eqId });
    const from = vi.fn().mockReturnValue({ select });
    await expect(
      getDealForOrganization({ from } as never, "org-1", "other-org-deal"),
    ).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("resolveDealCustomerLink", () => {
  it("rejects customer ids outside the active organization", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
    const eqOrg = vi.fn().mockReturnValue({ maybeSingle });
    const eqId = vi.fn().mockReturnValue({ eq: eqOrg });
    const select = vi.fn().mockReturnValue({ eq: eqId });
    const from = vi.fn().mockReturnValue({ select });

    await expect(
      resolveDealCustomerLink({ from } as never, "org-1", {
        customer: "Co",
        customerId: "foreign-customer",
      }),
    ).rejects.toMatchObject({ code: "validation_failed" });
    expect(from).toHaveBeenCalledWith("customers");
    expect(eqOrg).toHaveBeenCalledWith("organization_id", "org-1");
  });

  it("resolves same-org customer by company name when id is omitted", async () => {
    const maybeSingle = vi
      .fn()
      .mockResolvedValue({ data: { id: "customer-1" }, error: null });
    const limit = vi.fn().mockReturnValue({ maybeSingle });
    const eqCompany = vi.fn().mockReturnValue({ limit });
    const eqOrg = vi.fn().mockReturnValue({ eq: eqCompany });
    const select = vi.fn().mockReturnValue({ eq: eqOrg });
    const from = vi.fn().mockReturnValue({ select });

    const id = await resolveDealCustomerLink({ from } as never, "org-1", {
      customer: "Co",
      customerId: null,
    });
    expect(id).toBe("customer-1");
    expect(eqCompany).toHaveBeenCalledWith("company", "Co");
  });
});

describe("createDealForOrganization", () => {
  it("inserts with server organization_id after customer resolution", async () => {
    const maybeSingle = vi
      .fn()
      .mockResolvedValue({ data: { id: "customer-1" }, error: null });
    const limit = vi.fn().mockReturnValue({ maybeSingle });
    const eqCompany = vi.fn().mockReturnValue({ limit });
    const eqOrg = vi.fn().mockReturnValue({ eq: eqCompany });
    const customerSelect = vi.fn().mockReturnValue({ eq: eqOrg });

    const single = vi.fn().mockResolvedValue({ data: sampleRow, error: null });
    const dealSelect = vi.fn().mockReturnValue({ single });
    const insert = vi.fn().mockReturnValue({ select: dealSelect });

    const from = vi.fn((table: string) => {
      if (table === "customers") return { select: customerSelect };
      return { insert };
    });

    const row = await createDealForOrganization(
      { from } as never,
      "org-1",
      sampleInput,
    );
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        organization_id: "org-1",
        customer_id: "customer-1",
        name: "Test Deal",
        stage: "New",
      }),
    );
    expect(row.id).toBe("deal-1");
  });
});

describe("updateDealForOrganization / stage", () => {
  it("updates only within organization_id and never sets organization_id", async () => {
    const maybeSingleCustomer = vi
      .fn()
      .mockResolvedValue({ data: { id: "customer-1" }, error: null });
    const limit = vi.fn().mockReturnValue({ maybeSingle: maybeSingleCustomer });
    const eqCompany = vi.fn().mockReturnValue({ limit });
    const eqOrgCustomer = vi.fn().mockReturnValue({ eq: eqCompany });
    const customerSelect = vi.fn().mockReturnValue({ eq: eqOrgCustomer });

    const maybeSingle = vi.fn().mockResolvedValue({
      data: { ...sampleRow, stage: "Qualified" },
      error: null,
    });
    const select = vi.fn().mockReturnValue({ maybeSingle });
    const eqOrg = vi.fn().mockReturnValue({ select });
    const eqId = vi.fn().mockReturnValue({ eq: eqOrg });
    const update = vi.fn().mockReturnValue({ eq: eqId });

    const from = vi.fn((table: string) => {
      if (table === "customers") return { select: customerSelect };
      return { update };
    });

    const row = await updateDealForOrganization(
      { from } as never,
      "org-1",
      "deal-1",
      { ...sampleInput, stage: "Qualified" },
    );
    const firstUpdateArg = update.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(firstUpdateArg).not.toHaveProperty("organization_id");
    expect(eqId).toHaveBeenCalledWith("id", "deal-1");
    expect(eqOrg).toHaveBeenCalledWith("organization_id", "org-1");
    expect(row.stage).toBe("Qualified");
  });

  it("updates stage/outcome within organization scope", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: { ...sampleRow, stage: "Won" },
      error: null,
    });
    const select = vi.fn().mockReturnValue({ maybeSingle });
    const eqOrg = vi.fn().mockReturnValue({ select });
    const eqId = vi.fn().mockReturnValue({ eq: eqOrg });
    const update = vi.fn().mockReturnValue({ eq: eqId });
    const from = vi.fn().mockReturnValue({ update });

    const row = await updateDealStageForOrganization(
      { from } as never,
      "org-1",
      "deal-1",
      "Won",
    );
    expect(update).toHaveBeenCalledWith({ stage: "Won" });
    expect(eqId).toHaveBeenCalledWith("id", "deal-1");
    expect(eqOrg).toHaveBeenCalledWith("organization_id", "org-1");
    expect(row.stage).toBe("Won");
  });
});

describe("deleteDealForOrganization", () => {
  it("deletes with id + organization_id scope", async () => {
    const maybeSingle = vi
      .fn()
      .mockResolvedValue({ data: { id: "deal-1" }, error: null });
    const select = vi.fn().mockReturnValue({ maybeSingle });
    const eqOrg = vi.fn().mockReturnValue({ select });
    const eqId = vi.fn().mockReturnValue({ eq: eqOrg });
    const del = vi.fn().mockReturnValue({ eq: eqId });
    const from = vi.fn().mockReturnValue({ delete: del });

    await deleteDealForOrganization({ from } as never, "org-1", "deal-1");
    expect(eqId).toHaveBeenCalledWith("id", "deal-1");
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
      deleteDealForOrganization({ from } as never, "org-1", "deal-1"),
    ).rejects.toMatchObject({ code: "mutation_failed" });
  });
});
