import { getCookie, setCookie } from "@tanstack/react-start/server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getValidatedSupabaseUser } from "@/lib/supabase/session";
import { isSupabaseMode } from "@/lib/supabase/mode";

import { emptyAuthorizationSnapshot } from "../rbac/evaluate";
import { loadAuthorizationSnapshot } from "../rbac/load-permissions.server";
import { resolveActiveOrganizationId } from "./active-org";
import {
  ACTIVE_ORG_COOKIE,
  type SupabaseAuthContext,
  type SupabaseMembership,
} from "./types";

async function loadMemberships(
  client: ReturnType<typeof createSupabaseServerClient>,
  profileId: string,
): Promise<SupabaseMembership[]> {
  const { data, error } = await client
    .from("organization_memberships")
    .select(
      "id, organization_id, status, is_owner, organizations(id, name, slug, status)",
    )
    .eq("profile_id", profileId);

  if (error || !data) return [];

  return data.flatMap((row) => {
    const org = Array.isArray(row.organizations)
      ? row.organizations[0]
      : row.organizations;
    if (!org) return [];
    return [
      {
        membershipId: row.id as string,
        organizationId: row.organization_id as string,
        organizationName: org.name as string,
        organizationSlug: org.slug as string,
        organizationStatus: org.status as string,
        membershipStatus: row.status as string,
        isOwner: Boolean(row.is_owner),
      },
    ];
  });
}

async function ensureProfileSynced(
  client: ReturnType<typeof createSupabaseServerClient>,
  userId: string,
  email: string,
  fullName: string,
): Promise<boolean> {
  const { data: existing } = await client
    .from("profiles")
    .select("id")
    .eq("id", userId)
    .maybeSingle();

  if (existing?.id) {
    await client
      .from("profiles")
      .update({
        email: email.toLowerCase(),
        full_name: fullName,
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId);
    return true;
  }

  const { error } = await client.from("profiles").insert({
    id: userId,
    email: email.toLowerCase(),
    full_name: fullName,
    status: "active",
  });
  return !error;
}

function emptyContext(): SupabaseAuthContext {
  return {
    user: null,
    memberships: [],
    activeOrganizationId: null,
    profileSynced: false,
    authorization: emptyAuthorizationSnapshot(),
    permissions: [],
  };
}

export async function buildSupabaseAuthContext(): Promise<SupabaseAuthContext> {
  if (!isSupabaseMode()) {
    return emptyContext();
  }

  const client = createSupabaseServerClient();
  const validated = await getValidatedSupabaseUser(client);
  if (!validated) {
    return emptyContext();
  }

  const profileSynced = await ensureProfileSynced(
    client,
    validated.id,
    validated.email,
    validated.fullName,
  );

  const memberships = await loadMemberships(client, validated.id);
  const activeMemberships = memberships.filter(
    (m) => m.membershipStatus === "active" && m.organizationStatus === "active",
  );
  const preferred = getCookie(ACTIVE_ORG_COOKIE) ?? null;
  const activeOrganizationId = resolveActiveOrganizationId(
    preferred,
    activeMemberships.map((m) => m.organizationId),
  );

  if (activeOrganizationId && activeOrganizationId !== preferred) {
    setCookie(ACTIVE_ORG_COOKIE, activeOrganizationId, {
      path: "/",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 180,
    });
  }
  if (!activeOrganizationId && preferred) {
    setCookie(ACTIVE_ORG_COOKIE, "", { path: "/", maxAge: 0 });
  }

  const activeMembership =
    activeMemberships.find((m) => m.organizationId === activeOrganizationId) ??
    null;

  const authorization = await loadAuthorizationSnapshot(client, {
    userId: validated.id,
    emailConfirmed: validated.emailConfirmed,
    organizationId: activeOrganizationId,
    membership: activeMembership
      ? {
          membershipId: activeMembership.membershipId,
          organizationId: activeMembership.organizationId,
          membershipStatus: activeMembership.membershipStatus,
          organizationStatus: activeMembership.organizationStatus,
          isOwner: activeMembership.isOwner,
        }
      : null,
  });

  return {
    user: {
      id: validated.id,
      email: validated.email,
      name: validated.fullName,
      emailConfirmed: validated.emailConfirmed,
    },
    memberships,
    activeOrganizationId,
    profileSynced,
    authorization,
    permissions: authorization.permissions,
  };
}

export async function setActiveOrganizationId(organizationId: string) {
  const ctx = await buildSupabaseAuthContext();
  if (!ctx.user) throw new Error("Not authenticated.");
  if (!ctx.user.emailConfirmed) {
    throw new Error("Confirm your email before selecting an organization.");
  }
  if (
    ctx.authorization.profileStatus &&
    ctx.authorization.profileStatus !== "active"
  ) {
    throw new Error("Suspended profiles cannot select an organization.");
  }
  const allowed = ctx.memberships.some(
    (m) =>
      m.organizationId === organizationId &&
      m.membershipStatus === "active" &&
      m.organizationStatus === "active",
  );
  if (!allowed) {
    throw new Error("You do not have active access to that organization.");
  }
  setCookie(ACTIVE_ORG_COOKIE, organizationId, {
    path: "/",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 180,
  });
  return { organizationId };
}
