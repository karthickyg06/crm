import { describe, expect, it } from "vitest";

import {
  aggregateCustomersMetrics,
  aggregateDealsMetrics,
  aggregateLeadsMetrics,
} from "./aggregate";
import { resolveDashboardPeriod } from "./period";

const period = resolveDashboardPeriod(
  "30-days",
  new Date("2026-12-01T12:00:00.000Z"),
);

describe("aggregateLeadsMetrics", () => {
  it("totals leads, groups by status, and counts new leads in period", () => {
    const metrics = aggregateLeadsMetrics(
      [
        { status: "New", created_at: "2026-11-20T00:00:00.000Z" },
        { status: "Qualified", created_at: "2026-11-25T00:00:00.000Z" },
        { status: "New", created_at: "2026-10-01T00:00:00.000Z" },
        { status: null, created_at: null },
      ],
      period,
    );
    expect(metrics.total).toBe(4);
    expect(metrics.byStatus).toEqual({
      New: 2,
      Qualified: 1,
      Unknown: 1,
    });
    expect(metrics.newInPeriod).toBe(2);
  });
});

describe("aggregateCustomersMetrics", () => {
  it("totals customers and groups by status with period filtering", () => {
    const metrics = aggregateCustomersMetrics(
      [
        { status: "Active", created_at: "2026-11-28T00:00:00.000Z" },
        { status: "Inactive", created_at: "2026-01-01T00:00:00.000Z" },
        { status: "Active", created_at: "not-a-date" },
      ],
      period,
    );
    expect(metrics.total).toBe(3);
    expect(metrics.byStatus["Active"]).toBe(2);
    expect(metrics.byStatus["Inactive"]).toBe(1);
    expect(metrics.newInPeriod).toBe(1);
  });
});

describe("aggregateDealsMetrics", () => {
  it("computes open pipeline, stage groups, won/lost outcomes and ignores invalid values safely", () => {
    const metrics = aggregateDealsMetrics([
      { stage: "New", value: 100, created_at: null },
      { stage: "Proposal", value: "250", created_at: null },
      { stage: "Won", value: 400, created_at: null },
      { stage: "Lost", value: 50, created_at: null },
      { stage: "Negotiation", value: null, created_at: null },
      { stage: "Qualified", value: -10, created_at: null },
    ]);
    expect(metrics.total).toBe(6);
    expect(metrics.openCount).toBe(4);
    expect(metrics.pipelineValue).toBe(350);
    expect(metrics.wonCount).toBe(1);
    expect(metrics.lostCount).toBe(1);
    expect(metrics.wonValue).toBe(400);
    expect(metrics.byStage["New"]).toBe(1);
    expect(metrics.byStage["Won"]).toBe(1);
  });

  it("handles empty organizations without inventing deals", () => {
    expect(aggregateDealsMetrics([])).toEqual({
      total: 0,
      openCount: 0,
      pipelineValue: 0,
      byStage: {},
      wonCount: 0,
      lostCount: 0,
      wonValue: 0,
    });
  });
});
