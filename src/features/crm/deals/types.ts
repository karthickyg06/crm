export type DealRow = {
  id: string;
  organization_id: string;
  legacy_id: string | null;
  name: string;
  customer_id: string | null;
  customer_name: string;
  value: number;
  stage: string;
  closing_date: string | null;
  closing_date_label: string;
  probability: number;
  created_at: string;
  updated_at: string;
};

/**
 * Sanitized deal write payload accepted by server mutations.
 * UI uses `customer` (company/display name). Optional `customerId` is validated
 * against the active organization when provided.
 *
 * Note: `public.deals` has no separate status or lead_id column. Stage values
 * include Won/Lost and act as the deal outcome/status.
 */
export type DealWriteInput = {
  name: string;
  customer: string;
  customerId: string | null;
  value: number;
  stage: string;
  closingDate: string;
  probability: number;
};

export type DealsErrorCode =
  | "not_supabase_mode"
  | "unauthenticated"
  | "email_unconfirmed"
  | "profile_suspended"
  | "no_active_organization"
  | "permission_denied"
  | "verification_failed"
  | "query_failed"
  | "mutation_failed"
  | "validation_failed"
  | "not_found"
  | "modules_locked";

export class DealsError extends Error {
  readonly code: DealsErrorCode;

  constructor(code: DealsErrorCode, message: string) {
    super(message);
    this.name = "DealsError";
    this.code = code;
  }
}

export const DEAL_STAGE_OPTIONS = [
  "New",
  "Contacted",
  "Qualified",
  "Proposal",
  "Negotiation",
  "Won",
  "Lost",
] as const;

export type DealStage = (typeof DEAL_STAGE_OPTIONS)[number];
