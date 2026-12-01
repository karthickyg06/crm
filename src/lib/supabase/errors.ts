/**
 * Safe configuration / connectivity errors — never embed secret values.
 */

export class SupabaseConfigError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "SupabaseConfigError";
    this.code = code;
  }
}

export class SupabaseConnectivityError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "SupabaseConnectivityError";
    this.code = code;
  }
}

export function toSafeErrorMessage(error: unknown): string {
  if (error instanceof SupabaseConfigError) return error.message;
  if (error instanceof SupabaseConnectivityError) return error.message;
  if (error instanceof Error && error.message) {
    // Strip accidental secret-looking tokens from generic Error messages.
    return error.message.replace(
      /(?:sb_secret_|sb_publishable_|eyJ)[A-Za-z0-9._-]+/g,
      "[redacted]",
    );
  }
  return "Unexpected Supabase error.";
}
