import { createServerFn } from "@tanstack/react-start";

/**
 * Client-safe server function bridge.
 * Server-only cookie/session code lives in auth-context.server.ts and is
 * loaded only inside handlers (never imported into the browser graph).
 */

export const getSupabaseAuthContext = createServerFn({ method: "GET" }).handler(
  async () => {
    const { buildSupabaseAuthContext } = await import("./auth-context.server");
    return buildSupabaseAuthContext();
  },
);

export const setActiveOrganization = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (
      typeof input !== "object" ||
      input === null ||
      typeof (input as { organizationId?: unknown }).organizationId !== "string"
    ) {
      throw new Error("organizationId is required.");
    }
    return input as { organizationId: string };
  })
  .handler(async ({ data }) => {
    const { setActiveOrganizationId } = await import("./auth-context.server");
    return setActiveOrganizationId(data.organizationId);
  });
