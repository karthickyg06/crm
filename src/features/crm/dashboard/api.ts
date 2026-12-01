/**
 * Browser-safe CRM dashboard facade.
 * Demo mode → demoStore selectors. Supabase mode → server aggregation.
 * Never falls back to localStorage in supabase mode.
 */

import {
  loadCustomers,
  loadDeals,
  loadLeads,
} from "@/features/erp/demoStore";
import {
  computeDashboardMetrics,
  type RevenueGranularity,
} from "@/features/erp/selectors";
import { getAppMode, isDemoMode, isSupabaseMode } from "@/lib/supabase/mode";

import {
  aggregateCustomersMetrics,
  aggregateDealsMetrics,
  aggregateLeadsMetrics,
} from "./aggregate";
import { getCrmDashboardForActiveOrg } from "./server-fns";
import { resolveDashboardPeriod, sanitizeDashboardPeriodKey } from "./period";
import {
  DashboardError,
  FINANCE_UNAVAILABLE_REASON,
  INVENTORY_UNAVAILABLE_REASON,
  RECENT_ACTIVITY_UNAVAILABLE_REASON,
  type CrmDashboardSnapshot,
  type DashboardPeriodKey,
  type FinanceDashboardMetrics,
} from "./types";

export {
  DashboardError,
  FINANCE_UNAVAILABLE_REASON,
  INVENTORY_UNAVAILABLE_REASON,
  RECENT_ACTIVITY_UNAVAILABLE_REASON,
} from "./types";
export type {
  CrmDashboardSnapshot,
  DashboardPeriodKey,
} from "./types";

export type LoadCrmDashboardOptions = {
  period?: DashboardPeriodKey | string;
  year?: number;
  granularity?: RevenueGranularity;
  /** Demo-only permission gates mirroring UI can() checks. */
  canViewLeads?: boolean;
  canViewCustomers?: boolean;
  canViewDeals?: boolean;
  canViewFinance?: boolean;
  canViewInventory?: boolean;
};

function assertSupportedMode() {
  const mode = getAppMode();
  if (mode !== "demo" && mode !== "supabase") {
    throw new DashboardError(
      "not_supabase_mode",
      "Unsupported application mode for the CRM dashboard.",
    );
  }
  return mode;
}

function buildDemoFinance(
  year?: number,
  granularity?: RevenueGranularity,
): FinanceDashboardMetrics {
  const options: { year?: number; granularity?: RevenueGranularity } = {};
  if (typeof year === "number") options.year = year;
  if (granularity) options.granularity = granularity;
  const metrics = computeDashboardMetrics(options);
  return {
    available: true,
    invoiceCount: metrics.invoiceCount,
    totalSales: metrics.totalSales,
    paymentsReceived: metrics.paymentsReceived,
    outstanding: metrics.outstanding,
    revenueSeries: metrics.revenueSeries,
    recentInvoices: metrics.recentInvoices,
    salesGrowth: metrics.salesGrowth,
    growthPercent: metrics.growthPercent,
    periodSales: metrics.periodSales,
    periodCollections: metrics.periodCollections,
    periodLabel: metrics.periodLabel,
    availableYears: metrics.availableYears,
    selectedYear: metrics.selectedYear,
    granularity: metrics.granularity,
  };
}

function buildDemoSnapshot(
  options: LoadCrmDashboardOptions,
): CrmDashboardSnapshot {
  const periodKey = sanitizeDashboardPeriodKey(options.period);
  const period = resolveDashboardPeriod(periodKey);
  const canViewLeads = options.canViewLeads !== false;
  const canViewCustomers = options.canViewCustomers !== false;
  const canViewDeals = options.canViewDeals !== false;
  const canViewFinance = options.canViewFinance !== false;
  const canViewInventory = options.canViewInventory !== false;

  const leads = canViewLeads
    ? aggregateLeadsMetrics(
        loadLeads().map((lead) => ({
          status: lead.status,
          // Demo lead model has createdOn label only; treat as outside period unless ISO-like.
          created_at: null,
        })),
        period,
      )
    : null;

  // Prefer counting from demo leads list totals for the existing all-time KPI.
  if (leads) {
    leads.total = loadLeads().length;
    const byStatus: Record<string, number> = {};
    for (const lead of loadLeads()) {
      const key = lead.status || "Unknown";
      byStatus[key] = (byStatus[key] ?? 0) + 1;
    }
    leads.byStatus = byStatus;
  }

  const customers = canViewCustomers
    ? aggregateCustomersMetrics(
        loadCustomers().map((customer) => ({
          status: customer.status,
          created_at: null,
        })),
        period,
      )
    : null;
  if (customers) {
    customers.total = loadCustomers().length;
    const byStatus: Record<string, number> = {};
    for (const customer of loadCustomers()) {
      const key = customer.status || "Unknown";
      byStatus[key] = (byStatus[key] ?? 0) + 1;
    }
    customers.byStatus = byStatus;
  }

  const deals = canViewDeals
    ? aggregateDealsMetrics(
        loadDeals().map((deal) => ({
          stage: deal.stage,
          value: deal.value,
          created_at: null,
        })),
      )
    : null;

  const finance = canViewFinance
    ? buildDemoFinance(options.year, options.granularity)
    : {
        available: false as const,
        reason: "Finance metrics are hidden without invoice/payment view access.",
      };

  const inventory = canViewInventory
    ? {
        available: true as const,
        lowStockCount: computeDashboardMetrics().lowStockCount,
      }
    : {
        available: false as const,
        reason: "Inventory metrics are hidden without inventory/product view access.",
      };

  return {
    period,
    leads,
    customers,
    deals,
    finance,
    inventory,
    recentActivity: {
      available: false,
      reason: RECENT_ACTIVITY_UNAVAILABLE_REASON,
    },
    errors: {},
  };
}

export async function loadCrmDashboardForUi(
  options: LoadCrmDashboardOptions = {},
): Promise<CrmDashboardSnapshot> {
  const mode = assertSupportedMode();
  if (mode === "demo") {
    return buildDemoSnapshot(options);
  }
  return getCrmDashboardForActiveOrg({
    data: {
      period: sanitizeDashboardPeriodKey(options.period),
    },
  });
}

export function isDashboardFinanceAvailable(
  snapshot: CrmDashboardSnapshot,
): snapshot is CrmDashboardSnapshot & { finance: FinanceDashboardMetrics } {
  return snapshot.finance.available;
}
