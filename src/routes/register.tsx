import { createFileRoute } from "@tanstack/react-router";

import { RegisterPage } from "@/features/auth/RegisterPage";
import { requireGuest } from "@/features/auth/guards";
import { assertSupabaseModeConfig } from "@/lib/supabase/env";
import { isSupabaseMode } from "@/lib/supabase/mode";
import { redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "Create account | Yaglob CRM" },
      {
        name: "description",
        content: "Create a Yaglob CRM account with email verification.",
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
  component: RegisterPage,
});
