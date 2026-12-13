import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/password-input";
import { Label } from "@/components/ui/label";
import { recoverPassword } from "@/lib/password-recovery";

export const Route = createFileRoute("/auth/reset-password")({
  validateSearch: (search: Record<string, unknown>): { token_hash?: string } =>
    typeof search["token_hash"] === "string" ? { token_hash: search["token_hash"] } : {},
  head: () => ({ meta: [{ title: "Reset your password — TaskReddit" }, { name: "description", content: "Choose a new password for your TaskReddit account." }, { property: "og:title", content: "Reset your password — TaskReddit" }, { property: "og:description", content: "Update your TaskReddit account password." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [linkError, setLinkError] = useState("");
  const verified = useRef(false);
  const { token_hash } = Route.useSearch();

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    if (token_hash) {
      setReady(true);
    } else {
      // A fragment plus an ordinary persisted session is not recovery proof.
      setLinkError(hash.get("type") === "recovery"
        ? "Request a new reset link from the sign-in page to securely update your password."
        : "Open the password reset link from your email, or request a new link from the sign-in page.");
    }
  }, [token_hash]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const password = String(fd.get("password") ?? "");
    const confirm = String(fd.get("confirm") ?? "");

    if (password.length < 8) return toast.error("8 characters minimum");
    if (password !== confirm) return toast.error("Passwords do not match");
    if (!ready) return;

    setLoading(true);
    try {
      await recoverPassword(supabase.auth, token_hash, password, verified);
      window.history.replaceState(null, "", window.location.pathname);
      toast.success("Password updated.");
      navigate({ to: "/opportunities/comments", replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update your password. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="hero-surface flex min-h-screen flex-col items-center justify-center px-5 py-12">
      <h1 className="mb-6 text-center text-2xl font-bold">Choose a new password</h1>
      {linkError ? <div className="panel elevated w-full max-w-md space-y-4 p-6">
        <p role="alert">{linkError}</p>
        <Link to="/auth" className="text-primary underline">Request a new reset link</Link>
      </div> :
      <form onSubmit={handleSubmit} className="panel elevated w-full max-w-md space-y-4 p-6">
        <div className="space-y-2">
          <Label htmlFor="password">New password</Label>
          <PasswordInput id="password" name="password" required minLength={8} maxLength={72} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm">Confirm password</Label>
          <PasswordInput id="confirm" name="confirm" required minLength={8} maxLength={72} />
        </div>
        <Button type="submit" className="w-full" disabled={loading || !ready}>
          Update password
        </Button>
      </form>}
    </div>
  );
}
