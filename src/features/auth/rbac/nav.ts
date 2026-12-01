import { MODULE_REGISTRY } from "../permissions";
import type { ModuleId } from "../types";
import { PRIMARY_NAVIGATION } from "@/features/crm/navigation";
import type { AuthorizationSnapshot } from "./types";
import { evaluatePermission } from "./evaluate";

export type RbacNavItem = {
  moduleId: ModuleId;
  label: string;
  path: string;
  locked: boolean;
};

/** Role-based sidebar candidates for Supabase mode (no demo data access). */
export function buildRbacSidebarItems(
  snapshot: AuthorizationSnapshot,
  options: { businessRoutesEnabled: boolean },
): RbacNavItem[] {
  return PRIMARY_NAVIGATION.flatMap((item) => {
    const def = MODULE_REGISTRY.find((module) => module.path === item.to);
    if (!def) return [];
    const decision = evaluatePermission(snapshot, def.id, "view");
    if (!decision.allowed) return [];
    return [
      {
        moduleId: def.id,
        label: item.label,
        path: item.to,
        locked: !options.businessRoutesEnabled,
      },
    ];
  });
}

export function buildSettingsNavVisibility(snapshot: AuthorizationSnapshot) {
  return {
    settings: evaluatePermission(snapshot, "settings", "view").allowed,
    adminAccess: evaluatePermission(snapshot, "admin-access", "view").allowed,
    developmentStatus: evaluatePermission(
      snapshot,
      "development-status",
      "view",
    ).allowed,
    notifications: evaluatePermission(snapshot, "notifications", "view")
      .allowed,
  };
}
