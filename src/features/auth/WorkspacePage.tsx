import { useMemo, useState, type FormEvent } from "react";
import { getRouteApi, useNavigate, useRouter } from "@tanstack/react-router";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/features/crm/shared";
import {
  acceptOrganizationInvitation,
  createOrganizationInvitation,
  provisionOrganization,
  signOutSupabase,
} from "@/features/auth/supabase/client-auth";
import { setActiveOrganization } from "@/features/auth/supabase/server-auth";
import { writeActiveOrgIdToDocument } from "@/features/auth/supabase/active-org";
import type { SupabaseAuthContext } from "@/features/auth/supabase/types";
import { CRM_BUSINESS_ROUTES_ENABLED } from "@/features/auth/rbac/gates";
import { buildRbacSidebarItems } from "@/features/auth/rbac/nav";

const workspaceRoute = getRouteApi("/workspace");

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function WorkspacePage() {
  const navigate = useNavigate();
  const router = useRouter();
  const search = workspaceRoute.useSearch();
  const ctx = workspaceRoute.useLoaderData() as SupabaseAuthContext;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [orgName, setOrgName] = useState("");
  const [orgSlug, setOrgSlug] = useState("");
  const [inviteToken, setInviteToken] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("employee");
  const [issuedInviteToken, setIssuedInviteToken] = useState("");

  const activeMemberships = useMemo(
    () =>
      ctx.memberships.filter(
        (m) =>
          m.membershipStatus === "active" && m.organizationStatus === "active",
      ),
    [ctx.memberships],
  );
  const suspended = ctx.memberships.filter(
    (m) => m.membershipStatus === "suspended",
  );
  const activeOrg = activeMemberships.find(
    (m) => m.organizationId === ctx.activeOrganizationId,
  );
  const rbacNav = useMemo(
    () =>
      buildRbacSidebarItems(ctx.authorization, {
        businessRoutesEnabled: CRM_BUSINESS_ROUTES_ENABLED,
      }),
    [ctx.authorization],
  );

  const refresh = async () => {
    await router.invalidate();
  };

  const onProvision = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const slug = orgSlug || slugify(orgName);
    if (!orgName.trim() || !slug) {
      setError("Organization name and slug are required.");
      return;
    }
    setBusy(true);
    try {
      const org = await provisionOrganization({
        name: orgName,
        slug,
        industry: "Services",
      });
      writeActiveOrgIdToDocument(org.id);
      await setActiveOrganization({ data: { organizationId: org.id } });
      toast(`Created ${org.name}.`);
      setOrgName("");
      setOrgSlug("");
      await refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to create organization.",
      );
    } finally {
      setBusy(false);
    }
  };

  const onAcceptInvite = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (!inviteToken.trim()) {
      setError("Invitation token is required.");
      return;
    }
    setBusy(true);
    try {
      const orgId = await acceptOrganizationInvitation(inviteToken);
      writeActiveOrgIdToDocument(orgId);
      await setActiveOrganization({ data: { organizationId: orgId } });
      toast("Invitation accepted.");
      setInviteToken("");
      await refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to accept invitation.",
      );
    } finally {
      setBusy(false);
    }
  };

  const onSwitch = async (organizationId: string) => {
    setError("");
    setBusy(true);
    try {
      writeActiveOrgIdToDocument(organizationId);
      await setActiveOrganization({ data: { organizationId } });
      toast("Organization switched.");
      await refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to switch organization.",
      );
    } finally {
      setBusy(false);
    }
  };

  const onInviteMember = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setIssuedInviteToken("");
    if (!activeOrg) {
      setError("Select an active organization first.");
      return;
    }
    if (!inviteEmail.trim()) {
      setError("Invite email is required.");
      return;
    }
    setBusy(true);
    try {
      const invite = await createOrganizationInvitation({
        organizationId: activeOrg.organizationId,
        email: inviteEmail,
        roleKey: inviteRole,
      });
      setIssuedInviteToken(invite.token);
      setInviteEmail("");
      toast("Invitation created (token shown once).");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to create invitation.",
      );
    } finally {
      setBusy(false);
    }
  };

  const onLogout = async () => {
    setBusy(true);
    try {
      await signOutSupabase();
      void navigate({ to: "/login", search: {} });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign out.");
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[linear-gradient(160deg,#F5F8FF_0%,#EEF4FF_42%,#FFFFFF_100%)] px-4 py-10">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <header className="rounded-2xl border border-border/70 bg-card/95 p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#2F6BFF]">
                Secure workspace
              </p>
              <h1 className="mt-1 text-2xl font-bold text-slate-900">
                {ctx.user?.name || "Account"}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {ctx.user?.email}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="rounded-xl"
              disabled={busy}
              onClick={() => void onLogout()}
            >
              Sign out
            </Button>
          </div>
          {search.reason === "modules-locked" ||
          search.reason === "rbac-pending" ? (
            <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              CRM/ERP business routes stay locked until live authentication
              tests pass and modules are migrated. Demo localStorage data is not
              loaded in supabase mode
              {search.module ? ` (blocked: ${search.module})` : ""}.
            </p>
          ) : null}
          {search.reason === "authz-denied" ? (
            <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              Authorization denied
              {search.module ? ` for module “${search.module}”` : ""}.
              Permissions are evaluated fail-closed for the active organization.
            </p>
          ) : null}
          {activeOrg ? (
            <p className="mt-4 text-sm text-slate-700">
              Active organization:{" "}
              <span className="font-semibold">
                {activeOrg.organizationName}
              </span>
              {activeOrg.isOwner ? " (owner)" : ""}
              {ctx.authorization.isPlatformAdmin
                ? " · platform admin (separate from org roles)"
                : ""}
            </p>
          ) : (
            <p className="mt-4 text-sm text-slate-700">
              No active organization yet. Create one or accept an invitation.
            </p>
          )}
        </header>

        <section className="rounded-2xl border border-border/70 bg-card/95 p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            Authorized modules
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Role-based visibility for the active organization. Links remain
            locked until business modules are enabled.
          </p>
          <nav
            aria-label="Authorized modules"
            className="mt-4 flex flex-col gap-1"
          >
            {rbacNav.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No module grants for the active organization yet.
              </p>
            ) : (
              rbacNav.map((item) => (
                <div
                  key={item.moduleId}
                  className="flex items-center justify-between rounded-xl border border-border/60 px-3 py-2 text-sm"
                >
                  <span className="font-medium text-slate-900">
                    {item.label}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {item.locked ? "Locked" : item.path}
                  </span>
                </div>
              ))
            )}
          </nav>
          {ctx.authorization.roles.length > 0 ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Roles:{" "}
              {ctx.authorization.roles.map((role) => role.roleKey).join(", ")}
            </p>
          ) : null}
        </section>

        {error ? (
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        ) : null}

        <section className="rounded-2xl border border-border/70 bg-card/95 p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            Your organizations
          </h2>
          <div className="mt-4 space-y-2">
            {activeMemberships.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No active memberships. Registration alone never joins an
                existing organization.
              </p>
            ) : (
              activeMemberships.map((m) => (
                <div
                  key={m.membershipId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 px-3 py-2"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {m.organizationName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {m.organizationSlug}
                      {m.isOwner ? " · owner" : ""}
                      {m.organizationId === ctx.activeOrganizationId
                        ? " · active"
                        : ""}
                    </p>
                  </div>
                  {m.organizationId !== ctx.activeOrganizationId ? (
                    <Button
                      type="button"
                      size="sm"
                      className="rounded-lg"
                      disabled={busy}
                      onClick={() => void onSwitch(m.organizationId)}
                    >
                      Switch
                    </Button>
                  ) : null}
                </div>
              ))
            )}
          </div>
          {suspended.length > 0 ? (
            <p className="mt-4 text-xs text-amber-800">
              Suspended memberships are hidden from active access (
              {suspended.map((m) => m.organizationName).join(", ")}).
            </p>
          ) : null}
        </section>

        <section className="rounded-2xl border border-border/70 bg-card/95 p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            Create organization
          </h2>
          <form className="mt-4 grid gap-3" onSubmit={onProvision}>
            <FormField label="Name" required>
              <Input
                value={orgName}
                onChange={(e) => {
                  setOrgName(e.target.value);
                  if (!orgSlug || orgSlug === slugify(orgName)) {
                    setOrgSlug(slugify(e.target.value));
                  }
                }}
                className="h-11 rounded-xl"
                required
              />
            </FormField>
            <FormField label="Slug" required>
              <Input
                value={orgSlug}
                onChange={(e) => setOrgSlug(slugify(e.target.value))}
                className="h-11 rounded-xl"
                required
              />
            </FormField>
            <Button
              type="submit"
              disabled={busy}
              className="h-11 rounded-xl bg-[#2F6BFF] text-white hover:bg-[#2558d9]"
            >
              {busy ? "Working…" : "Provision organization"}
            </Button>
          </form>
        </section>

        <section className="rounded-2xl border border-border/70 bg-card/95 p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            Accept invitation
          </h2>
          <form className="mt-4 grid gap-3" onSubmit={onAcceptInvite}>
            <FormField label="Invitation token" required>
              <Input
                value={inviteToken}
                onChange={(e) => setInviteToken(e.target.value)}
                className="h-11 rounded-xl"
                required
              />
            </FormField>
            <Button
              type="submit"
              disabled={busy}
              className="h-11 rounded-xl bg-[#2F6BFF] text-white hover:bg-[#2558d9]"
            >
              Accept invitation
            </Button>
          </form>
        </section>

        {activeOrg?.isOwner ? (
          <section className="rounded-2xl border border-border/70 bg-card/95 p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">
              Invite employee
            </h2>
            <form className="mt-4 grid gap-3" onSubmit={onInviteMember}>
              <FormField label="Email" required>
                <Input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="h-11 rounded-xl"
                  required
                />
              </FormField>
              <FormField label="Role key" required>
                <Input
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  className="h-11 rounded-xl"
                  required
                />
              </FormField>
              <Button
                type="submit"
                disabled={busy}
                className="h-11 rounded-xl bg-[#2F6BFF] text-white hover:bg-[#2558d9]"
              >
                Create invitation
              </Button>
            </form>
            {issuedInviteToken ? (
              <p className="mt-3 break-all rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-950">
                One-time token: {issuedInviteToken}
              </p>
            ) : null}
          </section>
        ) : null}
      </div>
    </div>
  );
}
