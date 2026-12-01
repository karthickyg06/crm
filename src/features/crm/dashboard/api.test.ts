import { beforeEach, describe, expect, it, vi } from "vitest";

const loadLeads = vi.fn(() => [{ id: "l1", status: "New" }]);
const loadCustomers = vi.fn(() => [{ id: "c1", status: "Active" }]);
const loadDeals = vi.fn(() => [
  { id: "d1", stage: "New", value: 100 },
  { id: "d2", stage: "Won", value: 200 },
]);
const computeDashboardMetrics = vi.fn((_options?: unknown) => ({
  invoiceCount: 3,
  totalSales: 1000,
  paymentsReceived: 400,
  outstanding: 600,
  revenueSeries: [],
  recentInvoices: [],
  salesGrowth: [
    { name: "growth", value: 40 },
    { name: "remaining", value: 60 },
  ],
  growthPercent: 40,
  periodSales: 1000,
  periodCollections: 400,
  periodLabel: "Monthly · 2026",
  availableYears: [2026],
  selectedYear: 2026,
  granularity: "month",
  lowStockCount: 2,
}));
const getCrmDashboardForActiveOrg = vi.fn(async (_args?: unknown) => ({
  period: {
    key: "30-days",
    startIso: "2026-11-01T00:00:00.000Z",
    endIso: "2026-12-01T00:00:00.000Z",
    label: "Last 30 days",
  },
  leads: { total: 9, byStatus: { New: 9 }, newInPeriod: 2 },
  customers: { total: 4, byStatus: { Active: 4 }, newInPeriod: 1 },
  deals: {
    total: 5,
    openCount: 3,
    pipelineValue: 300,
    byStage: { New: 3 },
    wonCount: 1,
    lostCount: 1,
    wonValue: 200,
  },
  finance: { available: false, reason: "finance unavailable" },
  inventory: { available: false, reason: "inventory unavailable" },
  recentActivity: { available: false, reason: "no activity table" },
  errors: {},
}));
const getAppMode = vi.fn(() => "demo" as "demo" | "supabase");
const isDemoMode = vi.fn(() => true);
const isSupabaseMode = vi.fn(() => false);

vi.mock("@/features/erp/demoStore", () => ({
  loadLeads: () => loadLeads(),
  loadCustomers: () => loadCustomers(),
  loadDeals: () => loadDeals(),
}));

vi.mock("@/features/erp/selectors", () => ({
  computeDashboardMetrics: (options?: unknown) =>
    computeDashboardMetrics(options),
}));

vi.mock("./server-fns", () => ({
  getCrmDashboardForActiveOrg: (args?: unknown) =>
    getCrmDashboardForActiveOrg(args),
}));

vi.mock("@/lib/supabase/mode", () => ({
  getAppMode: () => getAppMode(),
  isDemoMode: () => isDemoMode(),
  isSupabaseMode: () => isSupabaseMode(),
}));

describe("crm dashboard api facade", () => {
  beforeEach(() => {
    vi.resetModules();
    loadLeads.mockClear();
    loadCustomers.mockClear();
    loadDeals.mockClear();
    computeDashboardMetrics.mockClear();
    getCrmDashboardForActiveOrg.mockClear();
    getAppMode.mockReturnValue("demo");
    isDemoMode.mockReturnValue(true);
    isSupabaseMode.mockReturnValue(false);
  });

  it("uses demoStore aggregates in demo mode and keeps finance available", async () => {
    const api = await import("./api");
    const snapshot = await api.loadCrmDashboardForUi({ period: "30-days" });
    expect(snapshot.leads?.total).toBe(1);
    expect(snapshot.customers?.total).toBe(1);
    expect(snapshot.deals?.openCount).toBe(1);
    expect(snapshot.deals?.wonCount).toBe(1);
    expect(snapshot.finance.available).toBe(true);
    expect(getCrmDashboardForActiveOrg).not.toHaveBeenCalled();
  });

  it("omits module metrics when demo view permissions are denied", async () => {
    const api = await import("./api");
    const snapshot = await api.loadCrmDashboardForUi({
      canViewLeads: false,
      canViewCustomers: true,
      canViewDeals: false,
      canViewFinance: false,
    });
    expect(snapshot.leads).toBeNull();
    expect(snapshot.customers?.total).toBe(1);
    expect(snapshot.deals).toBeNull();
    expect(snapshot.finance.available).toBe(false);
  });

  it("uses server aggregation in supabase mode and never demoStore", async () => {
    getAppMode.mockReturnValue("supabase");
    isDemoMode.mockReturnValue(false);
    isSupabaseMode.mockReturnValue(true);
    const api = await import("./api");
    const snapshot = await api.loadCrmDashboardForUi({ period: "7-days" });
    expect(snapshot.leads?.total).toBe(9);
    expect(getCrmDashboardForActiveOrg).toHaveBeenCalledTimes(1);
    expect(loadLeads).not.toHaveBeenCalled();
    expect(loadCustomers).not.toHaveBeenCalled();
    expect(loadDeals).not.toHaveBeenCalled();
    expect(computeDashboardMetrics).not.toHaveBeenCalled();
    expect(snapshot.finance.available).toBe(false);
    expect(snapshot.recentActivity.available).toBe(false);
  });
});
