import { useEffect, useState } from "react";

import {
  ensureAuthBootstrapped,
  getCurrentUser,
  subscribeAuthStore,
  userCan,
} from "./authStore";
import {
  emptyAuthorizationSnapshot,
  evaluatePermission,
} from "./rbac/evaluate";
import { getSupabaseAuthContext } from "./supabase/server-auth";
import type { SupabaseAuthContext } from "./supabase/types";
import { getAppMode } from "@/lib/supabase/mode";
import type { ActionId, AuthUser, ModuleId } from "./types";
import type { AuthorizationSnapshot } from "./rbac/types";

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(() =>
    getAppMode() === "demo" ? getCurrentUser() : null,
  );
  const [supabase, setSupabase] = useState<SupabaseAuthContext | null>(null);
  const [authorization, setAuthorization] = useState<AuthorizationSnapshot>(
    emptyAuthorizationSnapshot(),
  );
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    const mode = getAppMode();

    if (mode === "supabase") {
      void getSupabaseAuthContext()
        .then((ctx) => {
          if (!mounted) return;
          setSupabase(ctx);
          setAuthorization(ctx.authorization);
          setUser(
            ctx.user
              ? {
                  id: ctx.user.id,
                  name: ctx.user.name,
                  email: ctx.user.email,
                  phone: "",
                  department: "",
                  designation: "",
                  roleId: "employee",
                  status: "Active",
                  permissions: ctx.permissions,
                  password: {
                    algo: "PBKDF2-SHA-256",
                    iterations: 0,
                    salt: "",
                    hash: "",
                  },
                  createdAt: new Date().toISOString(),
                }
              : null,
          );
          setReady(true);
        })
        .catch(() => {
          if (!mounted) return;
          setSupabase(null);
          setAuthorization(emptyAuthorizationSnapshot());
          setUser(null);
          setReady(true);
        });
      return () => {
        mounted = false;
      };
    }

    void ensureAuthBootstrapped().then(() => {
      if (!mounted) return;
      setUser(getCurrentUser());
      setReady(true);
    });
    const unsubscribe = subscribeAuthStore(() => {
      setUser(getCurrentUser());
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  return {
    user,
    ready,
    supabase,
    authorization,
    can: (moduleId: ModuleId, action: ActionId = "view") => {
      if (getAppMode() === "supabase") {
        return evaluatePermission(authorization, moduleId, action).allowed;
      }
      return userCan(user, moduleId, action);
    },
  };
}
