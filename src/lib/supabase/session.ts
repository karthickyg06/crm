/**
 * Request-scoped Supabase session helpers (server-safe).
 * Uses auth.getUser() so JWTs are validated — never trust getSession() alone.
 */

import type { SupabaseClient, User } from "@supabase/supabase-js";

export type ValidatedSupabaseUser = {
  id: string;
  email: string;
  emailConfirmed: boolean;
  fullName: string;
  raw: User;
};

export function mapSupabaseUser(user: User): ValidatedSupabaseUser {
  const meta = user.user_metadata ?? {};
  const metaFullName = meta["full_name"];
  const metaName = meta["name"];
  const fullName =
    (typeof metaFullName === "string" && metaFullName.trim()) ||
    (typeof metaName === "string" && metaName.trim()) ||
    user.email?.split("@")[0] ||
    "User";
  return {
    id: user.id,
    email: (user.email ?? "").toLowerCase(),
    emailConfirmed: Boolean(user.email_confirmed_at),
    fullName,
    raw: user,
  };
}

export async function getValidatedSupabaseUser(
  client: SupabaseClient,
): Promise<ValidatedSupabaseUser | null> {
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return null;
  return mapSupabaseUser(data.user);
}
