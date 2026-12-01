import { createFileRoute } from "@tanstack/react-router";

import { WorkspacePage } from "@/features/auth/WorkspacePage";
import { requireSupabaseWorkspace } from "@/features/auth/guards";

export const Route = createFileRoute("/workspace")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { reason?: string; module?: string } => {
    const next: { reason?: string; module?: string } = {};
    if (typeof search["reason"] === "string") next.reason = search["reason"];
    if (typeof search["module"] === "string") next.module = search["module"];
    return next;
  },
  head: () => ({
    meta: [
      { title: "Workspace | Yaglob CRM" },
      {
        name: "description",
        content:
          "Manage organizations and invitations in your secure workspace.",
      },
    ],
  }),
  beforeLoad: async () => {
    await requireSupabaseWorkspace();
  },
  loader: async () => requireSupabaseWorkspace(),
  component: WorkspacePage,
});
