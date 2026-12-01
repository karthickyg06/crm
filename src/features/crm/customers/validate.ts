import {
  CUSTOMER_INDUSTRY_OPTIONS,
  CUSTOMER_STATUS_OPTIONS,
  type CustomerWriteInput,
  CustomersError,
} from "./types";

const MAX_TEXT = 500;
const MAX_NOTES = 4000;
const MAX_ADDRESS = 2000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function trimString(value: unknown, field: string, max = MAX_TEXT): string {
  if (value == null) return "";
  if (typeof value !== "string" && typeof value !== "number") {
    throw new CustomersError(
      "validation_failed",
      `Invalid value for ${field}.`,
    );
  }
  const text = String(value).trim();
  if (text.length > max) {
    throw new CustomersError(
      "validation_failed",
      `${field} must be at most ${max} characters.`,
    );
  }
  return text;
}

function parseNonNegativeNumber(value: unknown, field: string): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    if (value < 0) {
      throw new CustomersError(
        "validation_failed",
        `${field} cannot be negative.`,
      );
    }
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0) {
      throw new CustomersError(
        "validation_failed",
        `${field} must be a non-negative number.`,
      );
    }
    return parsed;
  }
  return 0;
}

/**
 * Validate and sanitize untrusted customer mutation input.
 * Does not accept organization_id — org comes only from server auth context.
 */
export function sanitizeCustomerWriteInput(raw: unknown): CustomerWriteInput {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new CustomersError(
      "validation_failed",
      "Customer payload must be an object.",
    );
  }

  const input = raw as Record<string, unknown>;

  // Reject client-supplied tenancy fields so they cannot become the auth source.
  if ("organizationId" in input || "organization_id" in input) {
    throw new CustomersError(
      "validation_failed",
      "Organization context cannot be supplied by the client.",
    );
  }

  const name = trimString(input["name"], "Customer name");
  const company = trimString(input["company"], "Company");
  if (!name) {
    throw new CustomersError("validation_failed", "Customer name is required.");
  }
  if (!company) {
    throw new CustomersError("validation_failed", "Company is required.");
  }

  const email = trimString(input["email"], "Email");
  if (email && !EMAIL_RE.test(email)) {
    throw new CustomersError("validation_failed", "Email format is invalid.");
  }

  const phone = trimString(input["phone"], "Phone");
  const whatsappNumber = trimString(
    input["whatsappNumber"] ?? input["whatsapp_number"],
    "WhatsApp",
  );

  const status = trimString(input["status"], "Status") || "Active";
  if (
    !(CUSTOMER_STATUS_OPTIONS as readonly string[]).includes(status) &&
    status.length > 40
  ) {
    throw new CustomersError("validation_failed", "Status is invalid.");
  }

  const industry = trimString(input["industry"], "Industry") || "Services";
  if (
    !(CUSTOMER_INDUSTRY_OPTIONS as readonly string[]).includes(industry) &&
    industry.length > 40
  ) {
    throw new CustomersError("validation_failed", "Industry is invalid.");
  }

  return {
    name,
    company,
    phone,
    whatsappNumber: whatsappNumber || phone,
    email,
    business: parseNonNegativeNumber(
      input["business"] ?? input["business_total"],
      "Total business",
    ),
    outstanding: parseNonNegativeNumber(input["outstanding"], "Outstanding"),
    status,
    industry,
    deals: Math.floor(
      parseNonNegativeNumber(
        input["deals"] ?? input["deals_count"],
        "Deals",
      ),
    ),
    owner: trimString(input["owner"] ?? input["owner_name"], "Owner"),
    createdOn: trimString(
      input["createdOn"] ?? input["created_on_label"],
      "Created on",
    ),
    billingAddress: trimString(
      input["billingAddress"] ?? input["billing_address"],
      "Billing address",
      MAX_ADDRESS,
    ),
    shippingAddress: trimString(
      input["shippingAddress"] ?? input["shipping_address"],
      "Shipping address",
      MAX_ADDRESS,
    ),
    gstin: trimString(input["gstin"], "GSTIN", 32),
    notes: trimString(input["notes"], "Notes", MAX_NOTES),
  };
}

export function assertCustomerId(id: unknown): string {
  if (typeof id !== "string" || !id.trim()) {
    throw new CustomersError("validation_failed", "Customer id is required.");
  }
  const trimmed = id.trim();
  if (trimmed.length > 80) {
    throw new CustomersError("validation_failed", "Customer id is invalid.");
  }
  return trimmed;
}
