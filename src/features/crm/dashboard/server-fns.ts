import { createServerFn } from "@tanstack/react-start";

import { requireDashboardAccess } from "./access.server";
import { resolveDashboardPeriod, sanitizeDashboardPeriodKey } from "./period";
import {
  loadCustomersDashboardMetrics,
  loadDealsDashboardMetrics,
  loadLeadsDashboardMetrics,
} from "./repository.server";
import {
  FINANCE_UNAVAILABLE_REASON,
  INVENTORY_UNAVAILABLE_REASON,
  RECENT_ACTIVITY_UNAVAILABLE_REASON,
  type CrmDashboardSnapshot,
  DashboardError,
} from "./types";

async function settledMetric<T>(
  promise: Promise<T>,
): Promise<{ value: T | null; error?: string }> {
  try {
    return { value: await promise };
  } catch (error) {
    return {
      value: null,
      error:
        error instanceof Error
          ? error.message
          : "Unable to load dashboard metrics.",
    };
  }
}

/**
 * Authenticated, organization-scoped CRM dashboard snapshot.
 * Module view permissions gate each CRM slice independently.
 * Finance/inventory/activity are unavailable until later schema phases.
 */
export const getCrmDashboardForActiveOrg = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (input == null) return { period: "30-days" as const };
    if (typeof input === "string") {
      return { period: sanitizeDashboardPeriodKey(input) };
    }
    if (typeof input !== "object" || Array.isArray(input)) {
      throw new DashboardError(
        "validation_failed",
        "Dashboard request must be an object.",
      );
    }
    const record = input as Record<string, unknown>;
    if ("organizationId" in record || "organization_id" in record) {
      throw new DashboardError(
        "validation_failed",
        "Organization context cannot be supplied by the client.",
      );
    }
    return {
      period: sanitizeDashboardPeriodKey(record["period"]),
    };
  })
  .handler(async ({ data }): Promise<CrmDashboardSnapshot> => {
    const access = await requireDashboardAccess();
    const period = resolveDashboardPeriod(data.period);

    const skipped = {
      value: null as null,
      error: undefined as string | undefined,
    };
    const [leadsResult, customersResult, dealsResult] = await Promise.all([
      access.canViewLeads
        ? settledMetric(
            loadLeadsDashboardMetrics(
              access.client,
              access.organizationId,
              period,
            ),
          )
        : Promise.resolve(skipped),
      access.canViewCustomers
        ? settledMetric(
            loadCustomersDashboardMetrics(
              access.client,
              access.organizationId,
              period,
            ),
          )
        : Promise.resolve(skipped),
      access.canViewDeals
        ? settledMetric(
            loadDealsDashboardMetrics(access.client, access.organizationId),
          )
        : Promise.resolve(skipped),
    ]);

    const errors: CrmDashboardSnapshot["errors"] = {};
    if (leadsResult.error) errors.leads = leadsResult.error;
    if (customersResult.error) errors.customers = customersResult.error;
    if (dealsResult.error) errors.deals = dealsResult.error;

    return {
      period,
      leads: access.canViewLeads ? leadsResult.value : null,
      customers: access.canViewCustomers ? customersResult.value : null,
      deals: access.canViewDeals ? dealsResult.value : null,
      finance: {
        available: false,
        reason: FINANCE_UNAVAILABLE_REASON,
      },
      inventory: {
        available: false,
        reason: INVENTORY_UNAVAILABLE_REASON,
      },
      recentActivity: {
        available: false,
        reason: RECENT_ACTIVITY_UNAVAILABLE_REASON,
      },
      errors,
    };
  });
