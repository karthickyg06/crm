import { beforeEach, describe, expect, it, vi } from "vitest";

const loadCustomers = vi.fn(() => [{ id: "demo-1", name: "Demo Customer" }]);
const saveCustomers = vi.fn((rows: unknown) => rows);
const upsertCustomer = vi.fn((row: unknown) => row);
const getCustomerById = vi.fn((id: string) =>
  id === "demo-1"
    ? { id: "demo-1", name: "Demo Customer", outstanding: 0, business: 0 }
    : null,
);
const recomputeCustomerOutstanding = vi.fn(() => [
  { id: "demo-1", name: "Demo Customer", outstanding: 0 },
]);
const listCustomersForActiveOrg = vi.fn(async () => [
  { id: "sb-1", name: "Supabase Customer" },
]);
const getCustomerForActiveOrg = vi.fn(async ({ data }: { data: { id: string } }) => ({
  id: data.id,
  name: "Supabase Customer",
}));
const createCustomerForActiveOrg = vi.fn(
  async ({ data }: { data: { name: string } }) => ({
    id: "sb-new",
    name: data.name,
  }),
);
const updateCustomerForActiveOrg = vi.fn(
  async ({ data }: { data: { id: string; status: string } }) => ({
    id: data.id,
    status: data.status,
  }),
);
const deleteCustomerForActiveOrg = vi.fn(async (_args?: unknown) => ({
  id: "sb-1",
}));
const getAppMode = vi.fn(() => "demo" as "demo" | "supabase");
const isDemoMode = vi.fn(() => true);
const isSupabaseMode = vi.fn(() => false);

vi.mock("@/features/erp/demoStore", () => ({
  loadCustomers: () => loadCustomers(),
  saveCustomers: (rows: unknown) => saveCustomers(rows),
  upsertCustomer: (row: unknown) => upsertCustomer(row),
  getCustomerById: (id: string) => getCustomerById(id),
  recomputeCustomerOutstanding: () => recomputeCustomerOutstanding(),
}));

vi.mock("./server-fns", () => ({
  listCustomersForActiveOrg: () => listCustomersForActiveOrg(),
  getCustomerForActiveOrg: (args?: unknown) =>
    getCustomerForActiveOrg(args as never),
  createCustomerForActiveOrg: (args?: unknown) =>
    createCustomerForActiveOrg(args as never),
  updateCustomerForActiveOrg: (args?: unknown) =>
    updateCustomerForActiveOrg(args as never),
  deleteCustomerForActiveOrg: (args?: unknown) =>
    deleteCustomerForActiveOrg(args as never),
}));

vi.mock("@/lib/supabase/mode", () => ({
  getAppMode: () => getAppMode(),
  isDemoMode: () => isDemoMode(),
  isSupabaseMode: () => isSupabaseMode(),
}));

const sampleWrite = {
  name: "Local",
  company: "Demo Co",
  phone: "",
  whatsappNumber: "",
  email: "",
  business: 1,
  outstanding: 0,
  status: "Active",
  industry: "Services",
  deals: 0,
  owner: "Jane",
  createdOn: "1 Dec 2026",
  billingAddress: "",
  shippingAddress: "",
  gstin: "",
  notes: "",
};

describe("customers api facade", () => {
  beforeEach(() => {
    vi.resetModules();
    loadCustomers.mockClear();
    saveCustomers.mockClear();
    upsertCustomer.mockClear();
    getCustomerById.mockClear();
    recomputeCustomerOutstanding.mockClear();
    listCustomersForActiveOrg.mockClear();
    getCustomerForActiveOrg.mockClear();
    createCustomerForActiveOrg.mockClear();
    updateCustomerForActiveOrg.mockClear();
    deleteCustomerForActiveOrg.mockClear();
    getAppMode.mockReturnValue("demo");
    isDemoMode.mockReturnValue(true);
    isSupabaseMode.mockReturnValue(false);
  });

  it("uses demoStore in demo mode and enables CRUD + import", async () => {
    const api = await import("./api");
    const rows = await api.listCustomersForUi();
    expect(rows[0]?.id).toBe("demo-1");
    expect(loadCustomers).toHaveBeenCalledTimes(1);
    expect(listCustomersForActiveOrg).not.toHaveBeenCalled();
    expect(api.areCustomerMutationsEnabled()).toBe(true);
    expect(api.areCustomerImportEnabled()).toBe(true);
  });

  it("uses server paths in supabase mode and never demoStore for reads/writes", async () => {
    getAppMode.mockReturnValue("supabase");
    isDemoMode.mockReturnValue(false);
    isSupabaseMode.mockReturnValue(true);
    const api = await import("./api");

    const rows = await api.listCustomersForUi();
    expect(rows[0]?.id).toBe("sb-1");
    expect(listCustomersForActiveOrg).toHaveBeenCalledTimes(1);
    expect(loadCustomers).not.toHaveBeenCalled();

    await api.getCustomerForUi("sb-1");
    expect(getCustomerForActiveOrg).toHaveBeenCalledTimes(1);
    expect(getCustomerById).not.toHaveBeenCalled();

    await api.createCustomerForUi(sampleWrite);
    expect(createCustomerForActiveOrg).toHaveBeenCalledTimes(1);
    expect(upsertCustomer).not.toHaveBeenCalled();
    expect(saveCustomers).not.toHaveBeenCalled();
    expect(recomputeCustomerOutstanding).not.toHaveBeenCalled();

    await api.updateCustomerForUi("sb-1", {
      ...sampleWrite,
      status: "Inactive",
    });
    expect(updateCustomerForActiveOrg).toHaveBeenCalledTimes(1);

    await api.deleteCustomerForUi("sb-1");
    expect(deleteCustomerForActiveOrg).toHaveBeenCalledTimes(1);

    expect(api.areCustomerMutationsEnabled()).toBe(true);
    expect(api.areCustomerImportEnabled()).toBe(false);
    expect(api.getCustomerImportDisabledMessage()).toMatch(/import remains demo-only/i);
  });

  it("keeps demo create on local store without calling supabase server fns", async () => {
    getCustomerById.mockImplementation((id: string) => ({
      id,
      name: "Local",
      outstanding: 0,
      business: 1,
    }));
    const api = await import("./api");
    await api.createCustomerForUi(sampleWrite);
    expect(upsertCustomer).toHaveBeenCalledTimes(1);
    expect(recomputeCustomerOutstanding).toHaveBeenCalledTimes(1);
    expect(createCustomerForActiveOrg).not.toHaveBeenCalled();
  });
});
