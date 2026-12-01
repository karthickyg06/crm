import { ACTIVE_ORG_COOKIE } from "./types";

function canUseDocument() {
  return typeof document !== "undefined";
}

export function readActiveOrgIdFromDocument(): string | null {
  if (!canUseDocument()) return null;
  const match = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${ACTIVE_ORG_COOKIE}=`));
  if (!match) return null;
  const value = decodeURIComponent(match.slice(ACTIVE_ORG_COOKIE.length + 1));
  return value || null;
}

export function writeActiveOrgIdToDocument(organizationId: string | null) {
  if (!canUseDocument()) return;
  if (!organizationId) {
    document.cookie = `${ACTIVE_ORG_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
    return;
  }
  document.cookie = `${ACTIVE_ORG_COOKIE}=${encodeURIComponent(organizationId)}; Path=/; Max-Age=${60 * 60 * 24 * 180}; SameSite=Lax`;
}

export function resolveActiveOrganizationId(
  preferredId: string | null | undefined,
  activeMembershipOrgIds: string[],
): string | null {
  if (preferredId && activeMembershipOrgIds.includes(preferredId)) {
    return preferredId;
  }
  return activeMembershipOrgIds[0] ?? null;
}
