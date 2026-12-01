import {
  DashboardError,
  type DashboardPeriod,
  type DashboardPeriodKey,
} from "./types";

export function startOfQuarter(date: Date): Date {
  const month = date.getUTCMonth();
  const quarterStartMonth = Math.floor(month / 3) * 3;
  return new Date(
    Date.UTC(date.getUTCFullYear(), quarterStartMonth, 1, 0, 0, 0, 0),
  );
}

export function resolveDashboardPeriod(
  key: DashboardPeriodKey,
  now = new Date(),
): DashboardPeriod {
  const end = new Date(now.getTime());
  let start: Date;
  let label: string;

  switch (key) {
    case "7-days": {
      start = new Date(end.getTime());
      start.setUTCDate(start.getUTCDate() - 7);
      label = "Last 7 days";
      break;
    }
    case "30-days": {
      start = new Date(end.getTime());
      start.setUTCDate(start.getUTCDate() - 30);
      label = "Last 30 days";
      break;
    }
    case "quarter": {
      start = startOfQuarter(end);
      label = "This quarter";
      break;
    }
    default: {
      const _exhaustive: never = key;
      throw new DashboardError(
        "validation_failed",
        `Unsupported dashboard period: ${String(_exhaustive)}`,
      );
    }
  }

  return {
    key,
    startIso: start.toISOString(),
    endIso: end.toISOString(),
    label,
  };
}

export function sanitizeDashboardPeriodKey(raw: unknown): DashboardPeriodKey {
  if (raw == null || raw === "") return "30-days";
  if (typeof raw !== "string") {
    throw new DashboardError(
      "validation_failed",
      "Dashboard period must be a string.",
    );
  }
  if (raw === "7-days" || raw === "30-days" || raw === "quarter") {
    return raw;
  }
  throw new DashboardError(
    "validation_failed",
    "Dashboard period is invalid.",
  );
}

export function isCreatedInPeriod(
  createdAt: string | null | undefined,
  period: DashboardPeriod,
): boolean {
  if (!createdAt) return false;
  const ts = Date.parse(createdAt);
  if (Number.isNaN(ts)) return false;
  const start = Date.parse(period.startIso);
  const end = Date.parse(period.endIso);
  return ts >= start && ts <= end;
}
