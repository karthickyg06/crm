import { createFileRoute, redirect } from "@tanstack/react-router";

import { AuthCallbackPage } from "@/features/auth/AuthCallbackPage";
import { assertSupabaseModeConfig } from "@/lib/supabase/env";
import { isSupabaseMode } from "@/lib/supabase/mode";

export const Route = createFileRoute("/auth/callback")({
  head: () => ({
    meta: [
      { title: "Verifying | Yaglob CRM" },
      {
        name: "description",
        content: "Completing secure authentication.",
      },
    ],
  }),
  beforeLoad: async () => {
    if (!isSupabaseMode()) {
      throw redirect({ to: "/login", search: {} });
    }
    assertSupabaseModeConfig();
  },
  component: AuthCallbackPage,
});
