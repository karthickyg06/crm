import { describe, expect, it } from "vitest";

import {
  resolveDashboardPeriod,
  sanitizeDashboardPeriodKey,
} from "./period";

describe("dashboard period helpers", () => {
  it("resolves consistent date boundaries", () => {
    const now = new Date("2026-12-01T12:00:00.000Z");
    const thirty = resolveDashboardPeriod("30-days", now);
    expect(thirty.label).toBe("Last 30 days");
    expect(Date.parse(thirty.endIso)).toBe(now.getTime());
    expect(Date.parse(thirty.startIso)).toBe(
      Date.parse("2026-11-01T12:00:00.000Z"),
    );

    const quarter = resolveDashboardPeriod("quarter", now);
    expect(quarter.startIso).toBe("2026-10-01T00:00:00.000Z");
  });

  it("rejects invalid period keys", () => {
    expect(sanitizeDashboardPeriodKey(undefined)).toBe("30-days");
    expect(() => sanitizeDashboardPeriodKey("year")).toThrowError(
      /Dashboard period is invalid/,
    );
  });
});
