/**
 * Server-only CRM dashboard repository.
 * Fetches minimal projection columns and aggregates in-process.
 * Never import from browser bundles.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import {
  aggregateCustomersMetrics,
  aggregateDealsMetrics,
  aggregateLeadsMetrics,
  type CustomerAggregateRow,
  type DealAggregateRow,
  type LeadAggregateRow,
} from "./aggregate";
import type {
  CustomersDashboardMetrics,
  DealsDashboardMetrics,
  DashboardPeriod,
  LeadsDashboardMetrics,
} from "./types";
import { DashboardError } from "./types";

function assertOrganizationId(organizationId: string) {
  if (!organizationId.trim()) {
    throw new DashboardError(
      "no_active_organization",
      "An active organization is required for dashboard operations.",
    );
  }
}

export async function loadLeadsDashboardMetrics(
  client: SupabaseClient,
  organizationId: string,
  period: DashboardPeriod,
): Promise<LeadsDashboardMetrics> {
  assertOrganizationId(organizationId);

  const { data, error } = await client
    .from("leads")
    .select("status, created_at")
    .eq("organization_id", organizationId);

  if (error) {
    throw new DashboardError(
      "query_failed",
      "Unable to load lead dashboard metrics for the active organization.",
    );
  }

  return aggregateLeadsMetrics((data ?? []) as LeadAggregateRow[], period);
}

export async function loadCustomersDashboardMetrics(
  client: SupabaseClient,
  organizationId: string,
  period: DashboardPeriod,
): Promise<CustomersDashboardMetrics> {
  assertOrganizationId(organizationId);

  const { data, error } = await client
    .from("customers")
    .select("status, created_at")
    .eq("organization_id", organizationId);

  if (error) {
    throw new DashboardError(
      "query_failed",
      "Unable to load customer dashboard metrics for the active organization.",
    );
  }

  return aggregateCustomersMetrics(
    (data ?? []) as CustomerAggregateRow[],
    period,
  );
}

export async function loadDealsDashboardMetrics(
  client: SupabaseClient,
  organizationId: string,
): Promise<DealsDashboardMetrics> {
  assertOrganizationId(organizationId);

  const { data, error } = await client
    .from("deals")
    .select("stage, value, created_at")
    .eq("organization_id", organizationId);

  if (error) {
    throw new DashboardError(
      "query_failed",
      "Unable to load deal dashboard metrics for the active organization.",
    );
  }

  return aggregateDealsMetrics((data ?? []) as DealAggregateRow[]);
}
