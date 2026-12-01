import { useState } from "react";
import { Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/useAuth";
import { exportAllDemoBusinessDataFromBrowser } from "@/features/crm/migration";
import { AppShell, PageHeader } from "@/features/crm/shared";
import { InvoiceSettingsPanel } from "@/features/invoices/components/InvoiceSettingsPanel";
import { notify } from "@/features/notifications/notify";
import { getAppMode } from "@/lib/supabase/mode";

export function SettingsPage() {
  const { can, user } = useAuth();
  const [exporting, setExporting] = useState(false);
  const showDemoExport =
    getAppMode() === "demo" && user?.roleId === "super-admin";

  const handleExportAllDemoBusinessData = () => {
    setExporting(true);
    try {
      const bundle = exportAllDemoBusinessDataFromBrowser();
      const summary = Object.entries(bundle.counts)
        .map(([key, count]) => `${key}: ${count}`)
        .join(", ");
      notify.success({
        title: "Demo business export downloaded",
        description: summary || "No business records found in localStorage.",
      });
    } catch (error) {
      notify.error({
        title: "Export failed",
        description:
          error instanceof Error ? error.message : "Unable to export demo data.",
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <AppShell>
      <PageHeader
        title="Settings"
        description="Company profile, invoice defaults, and demo data controls."
        actions={
          <div className="flex flex-wrap gap-2">
            {can("admin-access", "view") ? (
              <Button
                asChild
                size="sm"
                variant="outline"
                className="rounded-xl"
              >
                <Link to="/settings/admin-access">Admin Access</Link>
              </Button>
            ) : null}
            {can("development-status", "view") ? (
              <Button
                asChild
                size="sm"
                variant="outline"
                className="rounded-xl"
              >
                <Link to="/settings/development-status">
                  Development Status
                </Link>
              </Button>
            ) : null}
          </div>
        }
      />
      {showDemoExport ? (
        <div className="crm-card mb-4 space-y-3 p-4 sm:p-5">
          <div>
            <h2 className="text-sm font-semibold tracking-tight">
              Temporary demo data export
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Downloads existing CRM/ERP records from the active workspace and
              related localStorage keys. Read-only — does not modify storage or
              import into Supabase.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            className="rounded-xl"
            disabled={exporting}
            onClick={handleExportAllDemoBusinessData}
          >
            {exporting ? "Exporting…" : "Export All Demo Business Data"}
          </Button>
        </div>
      ) : null}
      <div className="crm-card p-4 sm:p-5">
        <InvoiceSettingsPanel />
      </div>
    </AppShell>
  );
}
