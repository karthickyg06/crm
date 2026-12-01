import { createFileRoute } from "@tanstack/react-router";

import { LoginPage } from "@/features/auth/LoginPage";
import { requireGuest } from "@/features/auth/guards";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { reason?: string } => {
    if (typeof search["reason"] === "string") {
      return { reason: search["reason"] };
    }
    return {};
  },
  head: () => ({
    meta: [
      { title: "Sign in | Yaglob CRM" },
      {
        name: "description",
        content: "Sign in to your Yaglob CRM workspace.",
      },
    ],
  }),
  beforeLoad: async () => {
    await requireGuest();
  },
  component: LoginPage,
});
