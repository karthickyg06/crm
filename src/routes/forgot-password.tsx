import { createFileRoute, redirect } from "@tanstack/react-router";

import { ForgotPasswordPage } from "@/features/auth/PasswordRecoveryPages";
import { requireGuest } from "@/features/auth/guards";
import { assertSupabaseModeConfig } from "@/lib/supabase/env";
import { isSupabaseMode } from "@/lib/supabase/mode";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Forgot password | Yaglob CRM" },
      {
        name: "description",
        content: "Request a secure password reset link.",
      },
    ],
  }),
  beforeLoad: async () => {
    if (!isSupabaseMode()) {
      throw redirect({ to: "/login", search: {} });
    }
    assertSupabaseModeConfig();
    await requireGuest();
  },
  component: ForgotPasswordPage,
});
