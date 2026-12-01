import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";

import { exchangeCodeForSession } from "@/features/auth/supabase/client-auth";
import { WORKSPACE_PATH } from "@/features/auth/supabase/types";

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        await exchangeCodeForSession(window.location.href);
        if (!cancelled) {
          void navigate({ to: WORKSPACE_PATH });
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to complete authentication.",
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[linear-gradient(160deg,#F5F8FF_0%,#EEF4FF_42%,#FFFFFF_100%)] px-4">
      <div className="w-full max-w-md rounded-2xl border border-border/70 bg-card/95 p-8 text-center shadow-sm">
        {error ? (
          <>
            <h1 className="text-lg font-semibold text-slate-900">
              Verification failed
            </h1>
            <p className="mt-2 text-sm text-red-700">{error}</p>
          </>
        ) : (
          <>
            <h1 className="text-lg font-semibold text-slate-900">
              Completing sign-in…
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Validating your secure session.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
