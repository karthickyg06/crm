import { describe, expect, it, vi } from "vitest";

import {
  createLeadForOrganization,
  deleteLeadForOrganization,
  listLeadsForOrganization,
  updateLeadForOrganization,
} from "./repository.server";
import { LeadsError } from "./types";

const sampleInput = {
  name: "Test Lead",
  company: "Co",
  phone: "",
  email: "t@example.com",
  source: "Website",
  status: "New",
  value: 10,
  nextFollowUp: "—",
  notes: "",
  owner: "Owner",
  createdOn: "1 Dec 2026",
};

const sampleRow = {
  id: "lead-1",
  organization_id: "org-1",
  legacy_id: null,
  name: "Test Lead",
  company: "Co",
  phone: "",
  email: "t@example.com",
  source: "Website",
  status: "New",
  value: 10,
  next_follow_up_label: "—",
  notes: "",
  owner_name: "Owner",
  created_on_label: "1 Dec 2026",
  converted_customer_id: null,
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

describe("listLeadsForOrganization", () => {
  it("rejects empty organization ids before querying", async () => {
    const { client, from } = createListClientMock({ data: [], error: null });
    await expect(listLeadsForOrganization(client, "  ")).rejects.toMatchObject({
      code: "no_active_organization",
    });
    expect(from).not.toHaveBeenCalled();
  });

  it("always scopes the query to organization_id", async () => {
    const { client, from, select, eq, order } = createListClientMock({
      data: [sampleRow],
      error: null,
    });
    const rows = await listLeadsForOrganization(client, "org-1");
    expect(from).toHaveBeenCalledWith("leads");
    expect(select).toHaveBeenCalled();
    expect(eq).toHaveBeenCalledWith("organization_id", "org-1");
    expect(order).toHaveBeenCalledWith("created_at", { ascending: false });
    expect(rows).toEqual([sampleRow]);
  });

  it("maps query failures without leaking details", async () => {
    const { client } = createListClientMock({
      data: null,
      error: { message: "permission denied for table leads" },
    });
    await expect(listLeadsForOrganization(client, "org-1")).rejects.toBeInstanceOf(
      LeadsError,
    );
    await expect(listLeadsForOrganization(client, "org-1")).rejects.toMatchObject({
      code: "query_failed",
    });
  });
});

describe("createLeadForOrganization", () => {
  it("inserts with server organization_id and returns the row", async () => {
    const single = vi.fn().mockResolvedValue({ data: sampleRow, error: null });
    const select = vi.fn().mockReturnValue({ single });
    const insert = vi.fn().mockReturnValue({ select });
    const from = vi.fn().mockReturnValue({ insert });
    const client = { from } as never;

    const row = await createLeadForOrganization(client, "org-1", sampleInput);
    expect(from).toHaveBeenCalledWith("leads");
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        organization_id: "org-1",
        name: "Test Lead",
        status: "New",
      }),
    );
    expect(row.id).toBe("lead-1");
  });

  it("maps insert failures to mutation_failed", async () => {
    const single = vi
      .fn()
      .mockResolvedValue({ data: null, error: { message: "rls" } });
    const select = vi.fn().mockReturnValue({ single });
    const insert = vi.fn().mockReturnValue({ select });
    const from = vi.fn().mockReturnValue({ insert });
    await expect(
      createLeadForOrganization({ from } as never, "org-1", sampleInput),
    ).rejects.toMatchObject({ code: "mutation_failed" });
  });
});

describe("updateLeadForOrganization", () => {
  it("updates only within organization_id and lead id", async () => {
    const maybeSingle = vi
      .fn()
      .mockResolvedValue({ data: { ...sampleRow, status: "Contacted" }, error: null });
    const select = vi.fn().mockReturnValue({ maybeSingle });
    const eqOrg = vi.fn().mockReturnValue({ select });
    const eqId = vi.fn().mockReturnValue({ eq: eqOrg });
    const update = vi.fn().mockReturnValue({ eq: eqId });
    const from = vi.fn().mockReturnValue({ update });

    const row = await updateLeadForOrganization(
      { from } as never,
      "org-1",
      "lead-1",
      { ...sampleInput, status: "Contacted" },
    );
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ status: "Contacted" }),
    );
    const firstUpdateArg = update.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(firstUpdateArg).toBeTruthy();
    expect(firstUpdateArg).not.toHaveProperty("organization_id");
    expect(eqId).toHaveBeenCalledWith("id", "lead-1");
    expect(eqOrg).toHaveBeenCalledWith("organization_id", "org-1");
    expect(row.status).toBe("Contacted");
  });

  it("maps missing rows to not_found", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
    const select = vi.fn().mockReturnValue({ maybeSingle });
    const eqOrg = vi.fn().mockReturnValue({ select });
    const eqId = vi.fn().mockReturnValue({ eq: eqOrg });
    const update = vi.fn().mockReturnValue({ eq: eqId });
    const from = vi.fn().mockReturnValue({ update });
    await expect(
      updateLeadForOrganization(
        { from } as never,
        "org-1",
        "missing",
        sampleInput,
      ),
    ).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("deleteLeadForOrganization", () => {
  it("deletes with id + organization_id scope", async () => {
    const maybeSingle = vi
      .fn()
      .mockResolvedValue({ data: { id: "lead-1" }, error: null });
    const select = vi.fn().mockReturnValue({ maybeSingle });
    const eqOrg = vi.fn().mockReturnValue({ select });
    const eqId = vi.fn().mockReturnValue({ eq: eqOrg });
    const del = vi.fn().mockReturnValue({ eq: eqId });
    const from = vi.fn().mockReturnValue({ delete: del });

    await deleteLeadForOrganization({ from } as never, "org-1", "lead-1");
    expect(eqId).toHaveBeenCalledWith("id", "lead-1");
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
      deleteLeadForOrganization({ from } as never, "org-1", "lead-1"),
    ).rejects.toMatchObject({ code: "mutation_failed" });
  });
});
