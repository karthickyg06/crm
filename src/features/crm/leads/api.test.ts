import { beforeEach, describe, expect, it, vi } from "vitest";

const loadLeads = vi.fn(() => [{ id: "demo-1", name: "Demo Lead" }]);
const saveLeads = vi.fn((rows: unknown) => rows);
const listLeadsForActiveOrg = vi.fn(async () => [
  { id: "sb-1", name: "Supabase Lead" },
]);
const createLeadForActiveOrg = vi.fn(async ({ data }: { data: { name: string } }) => ({
  id: "sb-new",
  name: data.name,
}));
const updateLeadForActiveOrg = vi.fn(
  async ({ data }: { data: { id: string; status: string } }) => ({
    id: data.id,
    status: data.status,
  }),
);
const deleteLeadForActiveOrg = vi.fn(async (_args?: unknown) => ({
  id: "sb-1",
}));
const getAppMode = vi.fn(() => "demo" as "demo" | "supabase");
const isDemoMode = vi.fn(() => true);
const isSupabaseMode = vi.fn(() => false);

vi.mock("@/features/erp/demoStore", () => ({
  loadLeads: () => loadLeads(),
  saveLeads: (rows: unknown) => saveLeads(rows),
}));

vi.mock("./server-fns", () => ({
  listLeadsForActiveOrg: () => listLeadsForActiveOrg(),
  createLeadForActiveOrg: (args?: unknown) =>
    createLeadForActiveOrg(args as never),
  updateLeadForActiveOrg: (args?: unknown) =>
    updateLeadForActiveOrg(args as never),
  deleteLeadForActiveOrg: (args?: unknown) =>
    deleteLeadForActiveOrg(args as never),
}));

vi.mock("@/lib/supabase/mode", () => ({
  getAppMode: () => getAppMode(),
  isDemoMode: () => isDemoMode(),
  isSupabaseMode: () => isSupabaseMode(),
}));

describe("leads api facade", () => {
  beforeEach(() => {
    vi.resetModules();
    loadLeads.mockClear();
    saveLeads.mockClear();
    listLeadsForActiveOrg.mockClear();
    createLeadForActiveOrg.mockClear();
    updateLeadForActiveOrg.mockClear();
    deleteLeadForActiveOrg.mockClear();
    getAppMode.mockReturnValue("demo");
    isDemoMode.mockReturnValue(true);
    isSupabaseMode.mockReturnValue(false);
  });

  it("uses demoStore in demo mode and enables CRUD + conversion/import", async () => {
    const api = await import("./api");
    const rows = await api.listLeadsForUi();
    expect(rows[0]?.id).toBe("demo-1");
    expect(loadLeads).toHaveBeenCalledTimes(1);
    expect(listLeadsForActiveOrg).not.toHaveBeenCalled();
    expect(api.areLeadMutationsEnabled()).toBe(true);
    expect(api.areLeadConversionImportEnabled()).toBe(true);
  });

  it("uses server paths in supabase mode and never demoStore for reads/writes", async () => {
    getAppMode.mockReturnValue("supabase");
    isDemoMode.mockReturnValue(false);
    isSupabaseMode.mockReturnValue(true);
    const api = await import("./api");

    const rows = await api.listLeadsForUi();
    expect(rows[0]?.id).toBe("sb-1");
    expect(listLeadsForActiveOrg).toHaveBeenCalledTimes(1);
    expect(loadLeads).not.toHaveBeenCalled();

    await api.createLeadForUi({
      name: "New",
      company: "Co",
      phone: "",
      email: "",
      source: "Website",
      status: "New",
      value: 0,
      nextFollowUp: "—",
      notes: "",
      owner: "Owner",
      createdOn: "1 Dec 2026",
    });
    expect(createLeadForActiveOrg).toHaveBeenCalledTimes(1);
    expect(saveLeads).not.toHaveBeenCalled();

    await api.updateLeadForUi("sb-1", {
      name: "New",
      company: "Co",
      phone: "",
      email: "",
      source: "Website",
      status: "Contacted",
      value: 0,
      nextFollowUp: "—",
      notes: "",
      owner: "Owner",
      createdOn: "1 Dec 2026",
    });
    expect(updateLeadForActiveOrg).toHaveBeenCalledTimes(1);

    await api.deleteLeadForUi("sb-1");
    expect(deleteLeadForActiveOrg).toHaveBeenCalledTimes(1);

    expect(api.areLeadMutationsEnabled()).toBe(true);
    expect(api.areLeadConversionImportEnabled()).toBe(false);
    expect(api.getLeadMutationDisabledMessage()).toMatch(/conversion and import/i);
  });

  it("keeps demo create on local store without calling supabase server fns", async () => {
    const api = await import("./api");
    await api.createLeadForUi({
      name: "Local",
      company: "Demo Co",
      phone: "",
      email: "",
      source: "Website",
      status: "New",
      value: 1,
      nextFollowUp: "—",
      notes: "",
      owner: "Jane",
      createdOn: "1 Dec 2026",
    });
    expect(saveLeads).toHaveBeenCalledTimes(1);
    expect(createLeadForActiveOrg).not.toHaveBeenCalled();
  });
});
