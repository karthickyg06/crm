import { beforeEach, describe, expect, it, vi } from "vitest";

const loadDeals = vi.fn(() => [{ id: "demo-1", name: "Demo Deal", stage: "New" }]);
const saveDeals = vi.fn((rows: unknown) => rows);
const listDealsForActiveOrg = vi.fn(async () => [
  { id: "sb-1", name: "Supabase Deal", stage: "New" },
]);
const getDealForActiveOrg = vi.fn(async ({ data }: { data: { id: string } }) => ({
  id: data.id,
  name: "Supabase Deal",
  stage: "New",
}));
const createDealForActiveOrg = vi.fn(
  async ({ data }: { data: { name: string } }) => ({
    id: "sb-new",
    name: data.name,
    stage: "New",
  }),
);
const updateDealForActiveOrg = vi.fn(
  async ({ data }: { data: { id: string; stage: string } }) => ({
    id: data.id,
    stage: data.stage,
  }),
);
const updateDealStageForActiveOrg = vi.fn(
  async ({ data }: { data: { id: string; stage: string } }) => ({
    id: data.id,
    stage: data.stage,
  }),
);
const deleteDealForActiveOrg = vi.fn(async (_args?: unknown) => ({
  id: "sb-1",
}));
const getAppMode = vi.fn(() => "demo" as "demo" | "supabase");
const isDemoMode = vi.fn(() => true);
const isSupabaseMode = vi.fn(() => false);

vi.mock("@/features/erp/demoStore", () => ({
  loadDeals: () => loadDeals(),
  saveDeals: (rows: unknown) => saveDeals(rows),
}));

vi.mock("./server-fns", () => ({
  listDealsForActiveOrg: () => listDealsForActiveOrg(),
  getDealForActiveOrg: (args?: unknown) => getDealForActiveOrg(args as never),
  createDealForActiveOrg: (args?: unknown) =>
    createDealForActiveOrg(args as never),
  updateDealForActiveOrg: (args?: unknown) =>
    updateDealForActiveOrg(args as never),
  updateDealStageForActiveOrg: (args?: unknown) =>
    updateDealStageForActiveOrg(args as never),
  deleteDealForActiveOrg: (args?: unknown) =>
    deleteDealForActiveOrg(args as never),
}));

vi.mock("@/lib/supabase/mode", () => ({
  getAppMode: () => getAppMode(),
  isDemoMode: () => isDemoMode(),
  isSupabaseMode: () => isSupabaseMode(),
}));

const sampleWrite = {
  name: "Local",
  customer: "Demo Co",
  customerId: null,
  value: 1,
  stage: "New",
  closingDate: "2026-05-31",
  probability: 25,
};

describe("deals api facade", () => {
  beforeEach(() => {
    vi.resetModules();
    loadDeals.mockClear();
    saveDeals.mockClear();
    listDealsForActiveOrg.mockClear();
    getDealForActiveOrg.mockClear();
    createDealForActiveOrg.mockClear();
    updateDealForActiveOrg.mockClear();
    updateDealStageForActiveOrg.mockClear();
    deleteDealForActiveOrg.mockClear();
    getAppMode.mockReturnValue("demo");
    isDemoMode.mockReturnValue(true);
    isSupabaseMode.mockReturnValue(false);
  });

  it("uses demoStore in demo mode and enables mutations", async () => {
    const api = await import("./api");
    const rows = await api.listDealsForUi();
    expect(rows[0]?.id).toBe("demo-1");
    expect(loadDeals).toHaveBeenCalledTimes(1);
    expect(listDealsForActiveOrg).not.toHaveBeenCalled();
    expect(api.areDealMutationsEnabled()).toBe(true);
  });

  it("uses server paths in supabase mode and never demoStore for reads/writes", async () => {
    getAppMode.mockReturnValue("supabase");
    isDemoMode.mockReturnValue(false);
    isSupabaseMode.mockReturnValue(true);
    const api = await import("./api");

    const rows = await api.listDealsForUi();
    expect(rows[0]?.id).toBe("sb-1");
    expect(listDealsForActiveOrg).toHaveBeenCalledTimes(1);
    expect(loadDeals).not.toHaveBeenCalled();

    await api.getDealForUi("sb-1");
    expect(getDealForActiveOrg).toHaveBeenCalledTimes(1);

    await api.createDealForUi(sampleWrite);
    expect(createDealForActiveOrg).toHaveBeenCalledTimes(1);
    expect(saveDeals).not.toHaveBeenCalled();

    await api.updateDealForUi("sb-1", { ...sampleWrite, stage: "Qualified" });
    expect(updateDealForActiveOrg).toHaveBeenCalledTimes(1);

    await api.updateDealStageForUi("sb-1", "Won");
    expect(updateDealStageForActiveOrg).toHaveBeenCalledTimes(1);

    await api.deleteDealForUi("sb-1");
    expect(deleteDealForActiveOrg).toHaveBeenCalledTimes(1);
    expect(api.areDealMutationsEnabled()).toBe(true);
  });

  it("keeps demo create on local store without calling supabase server fns", async () => {
    const api = await import("./api");
    await api.createDealForUi(sampleWrite);
    expect(saveDeals).toHaveBeenCalledTimes(1);
    expect(createDealForActiveOrg).not.toHaveBeenCalled();
  });
});
