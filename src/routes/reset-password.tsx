import { createFileRoute, redirect } from "@tanstack/react-router";

import { ResetPasswordPage } from "@/features/auth/PasswordRecoveryPages";
import { assertSupabaseModeConfig } from "@/lib/supabase/env";
import { isSupabaseMode } from "@/lib/supabase/mode";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset password | Yaglob CRM" },
      {
        name: "description",
        content: "Choose a new password for your Yaglob CRM account.",
      },
    ],
  }),
  beforeLoad: async () => {
    if (!isSupabaseMode()) {
      throw redirect({ to: "/login", search: {} });
    }
    assertSupabaseModeConfig();
  },
  component: ResetPasswordPage,
});
