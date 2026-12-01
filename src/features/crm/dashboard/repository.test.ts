import { describe, expect, it, vi } from "vitest";

import { resolveDashboardPeriod } from "./period";
import {
  loadCustomersDashboardMetrics,
  loadDealsDashboardMetrics,
  loadLeadsDashboardMetrics,
} from "./repository.server";
import { DashboardError } from "./types";

const period = resolveDashboardPeriod(
  "30-days",
  new Date("2026-12-01T00:00:00.000Z"),
);

function createScopedSelectMock(result: {
  data: unknown;
  error: { message: string } | null;
}) {
  const eq = vi.fn().mockResolvedValue(result);
  const select = vi.fn().mockReturnValue({ eq });
  const from = vi.fn().mockReturnValue({ select });
  return { client: { from } as never, from, select, eq };
}

describe("dashboard repository scoping", () => {
  it("rejects empty organization ids before querying", async () => {
    const { client, from } = createScopedSelectMock({ data: [], error: null });
    await expect(
      loadLeadsDashboardMetrics(client, "  ", period),
    ).rejects.toMatchObject({ code: "no_active_organization" });
    expect(from).not.toHaveBeenCalled();
  });

  it("scopes lead/customer/deal projections by organization_id", async () => {
    const leads = createScopedSelectMock({
      data: [{ status: "New", created_at: "2026-11-20T00:00:00.000Z" }],
      error: null,
    });
    const leadMetrics = await loadLeadsDashboardMetrics(
      leads.client,
      "org-1",
      period,
    );
    expect(leads.from).toHaveBeenCalledWith("leads");
    expect(leads.select).toHaveBeenCalledWith("status, created_at");
    expect(leads.eq).toHaveBeenCalledWith("organization_id", "org-1");
    expect(leadMetrics.total).toBe(1);

    const customers = createScopedSelectMock({
      data: [{ status: "Active", created_at: "2026-11-20T00:00:00.000Z" }],
      error: null,
    });
    const customerMetrics = await loadCustomersDashboardMetrics(
      customers.client,
      "org-1",
      period,
    );
    expect(customers.from).toHaveBeenCalledWith("customers");
    expect(customerMetrics.total).toBe(1);

    const deals = createScopedSelectMock({
      data: [{ stage: "New", value: 10, created_at: null }],
      error: null,
    });
    const dealMetrics = await loadDealsDashboardMetrics(deals.client, "org-1");
    expect(deals.from).toHaveBeenCalledWith("deals");
    expect(deals.select).toHaveBeenCalledWith("stage, value, created_at");
    expect(dealMetrics.openCount).toBe(1);
  });

  it("maps query failures without leaking details", async () => {
    const { client } = createScopedSelectMock({
      data: null,
      error: { message: "permission denied for table leads" },
    });
    await expect(
      loadLeadsDashboardMetrics(client, "org-1", period),
    ).rejects.toBeInstanceOf(DashboardError);
    await expect(
      loadLeadsDashboardMetrics(client, "org-1", period),
    ).rejects.toMatchObject({ code: "query_failed" });
  });
});
