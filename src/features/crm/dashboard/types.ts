export type DashboardPeriodKey = "7-days" | "30-days" | "quarter";

export type DashboardPeriod = {
  key: DashboardPeriodKey;
  startIso: string;
  endIso: string;
  label: string;
};

export type CountByKey = Record<string, number>;

export type LeadsDashboardMetrics = {
  total: number;
  byStatus: CountByKey;
  newInPeriod: number;
};

export type CustomersDashboardMetrics = {
  total: number;
  byStatus: CountByKey;
  newInPeriod: number;
};

export type DealsDashboardMetrics = {
  total: number;
  openCount: number;
  pipelineValue: number;
  byStage: CountByKey;
  wonCount: number;
  lostCount: number;
  wonValue: number;
};

/** Finance/inventory remain demo-only until later ERP phases. */
export type FinanceDashboardMetrics = {
  available: true;
  invoiceCount: number;
  totalSales: number;
  paymentsReceived: number;
  outstanding: number;
  revenueSeries: Array<{
    month: string;
    label: string;
    sales: number;
    collections: number;
    revenue: number;
  }>;
  recentInvoices: Array<{
    id: string;
    orderId: string;
    date: string;
    customer: string;
    category: string;
    status: string;
    items: number;
    total: number;
  }>;
  salesGrowth: Array<{ name: string; value: number }>;
  growthPercent: number;
  periodSales: number;
  periodCollections: number;
  periodLabel: string;
  availableYears: number[];
  selectedYear: number;
  granularity: "month" | "quarter";
};

export type FinanceDashboardUnavailable = {
  available: false;
  reason: string;
};

export type InventoryDashboardMetrics = {
  available: true;
  lowStockCount: number;
};

export type InventoryDashboardUnavailable = {
  available: false;
  reason: string;
};

export type RecentActivityUnavailable = {
  available: false;
  reason: string;
};

export type CrmDashboardSnapshot = {
  period: DashboardPeriod;
  leads: LeadsDashboardMetrics | null;
  customers: CustomersDashboardMetrics | null;
  deals: DealsDashboardMetrics | null;
  finance: FinanceDashboardMetrics | FinanceDashboardUnavailable;
  inventory: InventoryDashboardMetrics | InventoryDashboardUnavailable;
  recentActivity: RecentActivityUnavailable;
  errors: {
    leads?: string;
    customers?: string;
    deals?: string;
  };
};

export type DashboardErrorCode =
  | "not_supabase_mode"
  | "unauthenticated"
  | "email_unconfirmed"
  | "profile_suspended"
  | "no_active_organization"
  | "permission_denied"
  | "verification_failed"
  | "query_failed"
  | "validation_failed"
  | "modules_locked";

export class DashboardError extends Error {
  readonly code: DashboardErrorCode;

  constructor(code: DashboardErrorCode, message: string) {
    super(message);
    this.name = "DashboardError";
    this.code = code;
  }
}

export const FINANCE_UNAVAILABLE_REASON =
  "Invoice and payment dashboard metrics remain demo-only until the ERP finance Supabase phase.";

export const INVENTORY_UNAVAILABLE_REASON =
  "Inventory dashboard metrics remain demo-only until the inventory Supabase phase.";

export const RECENT_ACTIVITY_UNAVAILABLE_REASON =
  "No organization-scoped activity or audit table is available in the current CRM schema.";
