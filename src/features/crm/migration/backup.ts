import { CRM_STORAGE_KEYS, DEMO_ORG_ID, PHASE6_PROJECT_REF } from "./constants";
import type { MigrationBackupManifest } from "./types";

export function buildMigrationBackupManifest(
  now = new Date(),
): MigrationBackupManifest {
  return {
    createdAt: now.toISOString(),
    projectRef: PHASE6_PROJECT_REF,
    demoOrgId: DEMO_ORG_ID,
    includesLocalStorageKeys: Object.values(CRM_STORAGE_KEYS),
    rollbackSteps: [
      "1. Keep browser localStorage untouched until post-import verification passes.",
      "2. Before remote import, export Supabase demo-org tables: customers, leads, deals, data_id_mappings, data_import_batches.",
      "3. On failure: DELETE FROM customers/leads/deals WHERE organization_id = demo org id; delete matching data_id_mappings and mark batch rolled_back.",
      "4. Never DROP tables during rollback of a failed import.",
      "5. Never copy demo rows into other organizations.",
      "6. Restore from table export only into yaglob-demo-crm.",
    ],
  };
}
