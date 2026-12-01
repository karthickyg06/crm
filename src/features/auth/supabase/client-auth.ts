import type { SupabaseClient } from "@supabase/supabase-js";

import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseMode } from "@/lib/supabase/mode";

import { writeActiveOrgIdToDocument } from "./active-org";

function requireBrowserClient(): SupabaseClient {
  if (!isSupabaseMode()) {
    throw new Error(
      "Supabase authentication is only available in supabase mode.",
    );
  }
  return createSupabaseBrowserClient();
}

function authRedirectTo(path: string) {
  if (typeof window === "undefined") return path;
  return new URL(path, window.location.origin).toString();
}

export async function signInWithPassword(email: string, password: string) {
  const client = requireBrowserClient();
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function signUpWithPassword(input: {
  email: string;
  password: string;
  fullName: string;
}) {
  const client = requireBrowserClient();
  const email = input.email.trim().toLowerCase();
  const { data, error } = await client.auth.signUp({
    email,
    password: input.password,
    options: {
      emailRedirectTo: authRedirectTo("/auth/callback"),
      data: {
        full_name: input.fullName.trim(),
      },
    },
  });
  if (error) throw new Error(error.message);
  // Registration alone must never imply organization membership.
  return data;
}

export async function signOutSupabase() {
  if (!isSupabaseMode()) return;
  writeActiveOrgIdToDocument(null);
  const client = requireBrowserClient();
  const { error } = await client.auth.signOut();
  if (error) throw new Error(error.message);
}

export async function requestPasswordReset(email: string) {
  const client = requireBrowserClient();
  const { error } = await client.auth.resetPasswordForEmail(
    email.trim().toLowerCase(),
    { redirectTo: authRedirectTo("/reset-password") },
  );
  if (error) throw new Error(error.message);
}

export async function updatePassword(newPassword: string) {
  const client = requireBrowserClient();
  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) throw new Error(error.message);
}

export async function resendSignupVerification(email: string) {
  const client = requireBrowserClient();
  const { error } = await client.auth.resend({
    type: "signup",
    email: email.trim().toLowerCase(),
    options: { emailRedirectTo: authRedirectTo("/auth/callback") },
  });
  if (error) throw new Error(error.message);
}

export async function exchangeCodeForSession(url: string) {
  const client = requireBrowserClient();
  const { error } = await client.auth.exchangeCodeForSession(url);
  if (error) throw new Error(error.message);
}

export async function provisionOrganization(input: {
  name: string;
  slug: string;
  industry?: string;
}) {
  const client = requireBrowserClient();
  const { data, error } = await client.rpc("provision_organization", {
    p_name: input.name.trim(),
    p_slug: input.slug.trim().toLowerCase(),
    p_industry: input.industry?.trim() || null,
  });
  if (error) throw new Error(error.message);
  return data as { id: string; name: string; slug: string };
}

export async function acceptOrganizationInvitation(token: string) {
  const client = requireBrowserClient();
  const { data, error } = await client.rpc("accept_invitation", {
    p_token: token.trim(),
  });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function createOrganizationInvitation(input: {
  organizationId: string;
  email: string;
  roleKey: string;
}) {
  const { authorizeInvitationRole } = await import("../rbac/server-fns");
  const decision = await authorizeInvitationRole({
    data: { roleKey: input.roleKey },
  });
  if (!decision.allowed) {
    throw new Error(
      decision.reason === "role_escalation_denied"
        ? "That role cannot be assigned through invitation."
        : "You are not allowed to create invitations.",
    );
  }

  const client = requireBrowserClient();
  const { data, error } = await client.rpc("create_invitation", {
    p_organization_id: input.organizationId,
    p_email: input.email.trim().toLowerCase(),
    p_role_key: input.roleKey,
    p_expires_in_hours: 72,
  });
  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  return row as { invitation_id: string; token: string; expires_at: string };
}

/** Google OAuth is intentionally disabled until separately configured. */
export function isGoogleOAuthEnabled() {
  return false;
}
