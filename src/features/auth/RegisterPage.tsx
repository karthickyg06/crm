import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/features/crm/shared";
import { signUpWithPassword } from "@/features/auth/supabase/client-auth";

export function RegisterPage() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (!fullName.trim()) {
      setError("Full name is required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setBusy(true);
    try {
      await signUpWithPassword({ email, password, fullName });
      toast("Check your email to verify your account.");
      void navigate({
        to: "/login",
        search: { reason: "registered" },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to register.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[linear-gradient(160deg,#F5F8FF_0%,#EEF4FF_42%,#FFFFFF_100%)] px-4 py-10">
      <div className="relative w-full max-w-md rounded-2xl border border-border/70 bg-card/95 p-8 shadow-[0_20px_60px_-24px_rgba(47,107,255,0.45)]">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Create account
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Registration does not grant access to existing organizations.
          </p>
        </div>
        <form className="space-y-4" onSubmit={onSubmit}>
          <FormField label="Full name" required>
            <Input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="h-11 rounded-xl"
              required
            />
          </FormField>
          <FormField label="Email" required>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11 rounded-xl"
              autoComplete="email"
              required
            />
          </FormField>
          <FormField label="Password" required>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11 rounded-xl"
              autoComplete="new-password"
              required
            />
          </FormField>
          {error ? (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          ) : null}
          <Button
            type="submit"
            disabled={busy}
            className="h-11 w-full rounded-xl bg-[#2F6BFF] text-white hover:bg-[#2558d9]"
          >
            {busy ? "Creating…" : "Create account"}
          </Button>
        </form>
        <p className="mt-6 text-center text-xs text-muted-foreground">
          Already registered?{" "}
          <Link
            to="/login"
            search={{}}
            className="text-[#2F6BFF] hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
