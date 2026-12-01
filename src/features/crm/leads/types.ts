export type LeadRow = {
  id: string;
  organization_id: string;
  legacy_id: string | null;
  name: string;
  company: string;
  phone: string;
  email: string;
  source: string;
  status: string;
  value: number;
  next_follow_up_label: string;
  notes: string;
  owner_name: string;
  created_on_label: string;
  converted_customer_id: string | null;
  created_at: string;
  updated_at: string;
};

/** Sanitized lead write payload accepted by server mutations. */
export type LeadWriteInput = {
  name: string;
  company: string;
  phone: string;
  email: string;
  source: string;
  status: string;
  value: number;
  nextFollowUp: string;
  notes: string;
  owner: string;
  createdOn: string;
};

export type LeadsErrorCode =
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

export type LeadsReadErrorCode = LeadsErrorCode;

export class LeadsError extends Error {
  readonly code: LeadsErrorCode;

  constructor(code: LeadsErrorCode, message: string) {
    super(message);
    this.name = "LeadsError";
    this.code = code;
  }
}

/** Backward-compatible alias used by the Phase 6B read path. */
export class LeadsReadError extends LeadsError {
  constructor(code: LeadsErrorCode, message: string) {
    super(code, message);
    this.name = "LeadsReadError";
  }
}

export const SUPABASE_LEADS_CONVERSION_IMPORT_DISABLED_MESSAGE =
  "Lead conversion and import remain demo-only until separately approved. Create, edit, and delete are available in Supabase mode with authorization.";

/** @deprecated Prefer SUPABASE_LEADS_CONVERSION_IMPORT_DISABLED_MESSAGE */
export const SUPABASE_LEADS_WRITE_DISABLED_MESSAGE =
  SUPABASE_LEADS_CONVERSION_IMPORT_DISABLED_MESSAGE;

export const LEAD_STATUS_OPTIONS = [
  "New",
  "Contacted",
  "Qualified",
  "Proposal",
  "Converted",
  "Hot",
  "Lost",
  "Unqualified",
] as const;

export const LEAD_SOURCE_OPTIONS = [
  "Website",
  "Google Ads",
  "Referral",
  "Social Media",
  "Others",
  "LinkedIn",
  "Trade show",
  "Campaign",
] as const;
