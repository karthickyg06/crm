export type CustomerRow = {
  id: string;
  organization_id: string;
  legacy_id: string | null;
  name: string;
  company: string;
  phone: string;
  whatsapp_number: string;
  email: string;
  business_total: number;
  outstanding: number;
  status: string;
  industry: string;
  deals_count: number;
  owner_name: string;
  created_on_label: string;
  billing_address: string;
  shipping_address: string;
  gstin: string;
  notes: string;
  created_at: string;
  updated_at: string;
};

/** Sanitized customer write payload accepted by server mutations. */
export type CustomerWriteInput = {
  name: string;
  company: string;
  phone: string;
  whatsappNumber: string;
  email: string;
  business: number;
  outstanding: number;
  status: string;
  industry: string;
  deals: number;
  owner: string;
  createdOn: string;
  billingAddress: string;
  shippingAddress: string;
  gstin: string;
  notes: string;
};

export type CustomersErrorCode =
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

export class CustomersError extends Error {
  readonly code: CustomersErrorCode;

  constructor(code: CustomersErrorCode, message: string) {
    super(message);
    this.name = "CustomersError";
    this.code = code;
  }
}

export const SUPABASE_CUSTOMERS_IMPORT_DISABLED_MESSAGE =
  "Customer import remains demo-only until separately approved. Create, edit, and delete are available in Supabase mode with authorization.";

export const CUSTOMER_STATUS_OPTIONS = [
  "Active",
  "Inactive",
  "Blocked",
] as const;

export const CUSTOMER_INDUSTRY_OPTIONS = [
  "Healthcare",
  "Retail",
  "Manufacturing",
  "Services",
  "Others",
] as const;
