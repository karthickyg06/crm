import {
  LEAD_SOURCE_OPTIONS,
  LEAD_STATUS_OPTIONS,
  type LeadWriteInput,
  LeadsError,
} from "./types";

const MAX_TEXT = 500;
const MAX_NOTES = 4000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function trimString(value: unknown, field: string, max = MAX_TEXT): string {
  if (value == null) return "";
  if (typeof value !== "string" && typeof value !== "number") {
    throw new LeadsError(
      "validation_failed",
      `Invalid value for ${field}.`,
    );
  }
  const text = String(value).trim();
  if (text.length > max) {
    throw new LeadsError(
      "validation_failed",
      `${field} must be at most ${max} characters.`,
    );
  }
  return text;
}

function parseValue(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    if (value < 0) {
      throw new LeadsError("validation_failed", "Lead value cannot be negative.");
    }
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0) {
      throw new LeadsError(
        "validation_failed",
        "Lead value must be a non-negative number.",
      );
    }
    return parsed;
  }
  return 0;
}

/**
 * Validate and sanitize untrusted lead mutation input.
 * Does not accept organization_id — org comes only from server auth context.
 */
export function sanitizeLeadWriteInput(raw: unknown): LeadWriteInput {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new LeadsError("validation_failed", "Lead payload must be an object.");
  }

  const input = raw as Record<string, unknown>;

  // Reject client-supplied tenancy fields so they cannot become the auth source.
  if ("organizationId" in input || "organization_id" in input) {
    throw new LeadsError(
      "validation_failed",
      "Organization context cannot be supplied by the client.",
    );
  }

  const name = trimString(input["name"], "Lead name");
  const company = trimString(input["company"], "Company");
  if (!name) {
    throw new LeadsError("validation_failed", "Lead name is required.");
  }
  if (!company) {
    throw new LeadsError("validation_failed", "Company is required.");
  }

  const email = trimString(input["email"], "Email");
  if (email && !EMAIL_RE.test(email)) {
    throw new LeadsError("validation_failed", "Email format is invalid.");
  }

  const status = trimString(input["status"], "Status") || "New";
  if (
    !(LEAD_STATUS_OPTIONS as readonly string[]).includes(status) &&
    status.length > 40
  ) {
    throw new LeadsError("validation_failed", "Status is invalid.");
  }

  const source = trimString(input["source"], "Source") || "Website";
  if (
    !(LEAD_SOURCE_OPTIONS as readonly string[]).includes(source) &&
    source.length > 40
  ) {
    throw new LeadsError("validation_failed", "Lead source is invalid.");
  }

  return {
    name,
    company,
    phone: trimString(input["phone"], "Phone"),
    email,
    source,
    status,
    value: parseValue(input["value"]),
    nextFollowUp:
      trimString(
        input["nextFollowUp"] ?? input["next_follow_up_label"],
        "Next follow-up",
      ) || "—",
    notes: trimString(input["notes"], "Notes", MAX_NOTES),
    owner: trimString(input["owner"] ?? input["owner_name"], "Owner"),
    createdOn: trimString(
      input["createdOn"] ?? input["created_on_label"],
      "Created on",
    ),
  };
}

export function assertLeadId(id: unknown): string {
  if (typeof id !== "string" || !id.trim()) {
    throw new LeadsError("validation_failed", "Lead id is required.");
  }
  const trimmed = id.trim();
  if (trimmed.length > 80) {
    throw new LeadsError("validation_failed", "Lead id is invalid.");
  }
  return trimmed;
}
