import {
  DEAL_STAGE_OPTIONS,
  type DealWriteInput,
  DealsError,
} from "./types";

const MAX_TEXT = 500;

function trimString(value: unknown, field: string, max = MAX_TEXT): string {
  if (value == null) return "";
  if (typeof value !== "string" && typeof value !== "number") {
    throw new DealsError("validation_failed", `Invalid value for ${field}.`);
  }
  const text = String(value).trim();
  if (text.length > max) {
    throw new DealsError(
      "validation_failed",
      `${field} must be at most ${max} characters.`,
    );
  }
  return text;
}

function parseNonNegativeNumber(value: unknown, field: string): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    if (value < 0) {
      throw new DealsError(
        "validation_failed",
        `${field} cannot be negative.`,
      );
    }
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0) {
      throw new DealsError(
        "validation_failed",
        `${field} must be a non-negative number.`,
      );
    }
    return parsed;
  }
  return 0;
}

function parseProbability(value: unknown): number {
  const parsed = parseNonNegativeNumber(value, "Probability");
  const rounded = Math.floor(parsed);
  if (rounded > 100) {
    throw new DealsError(
      "validation_failed",
      "Probability must be between 0 and 100.",
    );
  }
  return rounded;
}

export function assertDealStage(stage: unknown): string {
  const value = trimString(stage, "Stage") || "New";
  if (!(DEAL_STAGE_OPTIONS as readonly string[]).includes(value)) {
    throw new DealsError("validation_failed", "Deal stage is invalid.");
  }
  return value;
}

/**
 * Validate and sanitize untrusted deal mutation input.
 * Does not accept organization_id — org comes only from server auth context.
 */
export function sanitizeDealWriteInput(raw: unknown): DealWriteInput {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new DealsError(
      "validation_failed",
      "Deal payload must be an object.",
    );
  }

  const input = raw as Record<string, unknown>;

  if ("organizationId" in input || "organization_id" in input) {
    throw new DealsError(
      "validation_failed",
      "Organization context cannot be supplied by the client.",
    );
  }

  // Schema has no lead association on deals — reject invented lead ownership fields.
  if ("leadId" in input || "lead_id" in input) {
    throw new DealsError(
      "validation_failed",
      "Deal lead association is not supported by the current schema.",
    );
  }

  const name = trimString(input["name"], "Deal name");
  if (!name) {
    throw new DealsError("validation_failed", "Deal name is required.");
  }

  const customer = trimString(
    input["customer"] ?? input["customer_name"],
    "Customer",
  );

  let customerId: string | null = null;
  const rawCustomerId = input["customerId"] ?? input["customer_id"];
  if (rawCustomerId != null && rawCustomerId !== "") {
    if (typeof rawCustomerId !== "string" || !rawCustomerId.trim()) {
      throw new DealsError(
        "validation_failed",
        "Customer id is invalid.",
      );
    }
    customerId = rawCustomerId.trim();
    if (customerId.length > 80) {
      throw new DealsError(
        "validation_failed",
        "Customer id is invalid.",
      );
    }
  }

  return {
    name,
    customer,
    customerId,
    value: parseNonNegativeNumber(input["value"], "Deal value"),
    stage: assertDealStage(input["stage"]),
    closingDate: trimString(
      input["closingDate"] ??
        input["closing_date_label"] ??
        input["closing_date"],
      "Expected closing date",
    ),
    probability: parseProbability(input["probability"]),
  };
}

export function assertDealId(id: unknown): string {
  if (typeof id !== "string" || !id.trim()) {
    throw new DealsError("validation_failed", "Deal id is required.");
  }
  const trimmed = id.trim();
  if (trimmed.length > 80) {
    throw new DealsError("validation_failed", "Deal id is invalid.");
  }
  return trimmed;
}
