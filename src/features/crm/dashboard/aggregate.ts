import { isCreatedInPeriod } from "./period";
import type {
  CountByKey,
  CustomersDashboardMetrics,
  DealsDashboardMetrics,
  DashboardPeriod,
  LeadsDashboardMetrics,
} from "./types";

function bump(map: CountByKey, key: string) {
  const normalized = key.trim() || "Unknown";
  map[normalized] = (map[normalized] ?? 0) + 1;
}

function asNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

export type LeadAggregateRow = {
  status: string | null;
  created_at: string | null;
};

export type CustomerAggregateRow = {
  status: string | null;
  created_at: string | null;
};

export type DealAggregateRow = {
  stage: string | null;
  value: number | string | null;
  created_at: string | null;
};

export function aggregateLeadsMetrics(
  rows: LeadAggregateRow[],
  period: DashboardPeriod,
): LeadsDashboardMetrics {
  const byStatus: CountByKey = {};
  let newInPeriod = 0;

  for (const row of rows) {
    bump(byStatus, row.status ?? "");
    if (isCreatedInPeriod(row.created_at, period)) newInPeriod += 1;
  }

  return {
    total: rows.length,
    byStatus,
    newInPeriod,
  };
}

export function aggregateCustomersMetrics(
  rows: CustomerAggregateRow[],
  period: DashboardPeriod,
): CustomersDashboardMetrics {
  const byStatus: CountByKey = {};
  let newInPeriod = 0;

  for (const row of rows) {
    bump(byStatus, row.status ?? "");
    if (isCreatedInPeriod(row.created_at, period)) newInPeriod += 1;
  }

  return {
    total: rows.length,
    byStatus,
    newInPeriod,
  };
}

export function aggregateDealsMetrics(
  rows: DealAggregateRow[],
): DealsDashboardMetrics {
  const byStage: CountByKey = {};
  let openCount = 0;
  let pipelineValue = 0;
  let wonCount = 0;
  let lostCount = 0;
  let wonValue = 0;

  for (const row of rows) {
    const stage = (row.stage ?? "").trim() || "Unknown";
    const value = Math.max(0, asNumber(row.value));
    bump(byStage, stage);

    if (stage === "Won") {
      wonCount += 1;
      wonValue += value;
      continue;
    }
    if (stage === "Lost") {
      lostCount += 1;
      continue;
    }

    openCount += 1;
    pipelineValue += value;
  }

  return {
    total: rows.length,
    openCount,
    pipelineValue,
    byStage,
    wonCount,
    lostCount,
    wonValue,
  };
}
