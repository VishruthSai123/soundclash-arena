import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/recover-password")({
  head: () => ({ meta: [{ title: "Recover Password — SoundClash" }] }),
  component: RecoverPasswordPage,
});

function RecoverPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/update-password`,
      });
      if (error) throw error;
      setSuccess(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send recovery email");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <Link to="/" className="inline-flex items-center gap-2">
            <div className="h-10 w-10 rounded-xl bg-primary grid place-items-center text-primary-foreground font-bold">S</div>
            <span className="text-2xl font-display font-bold tracking-tight">SoundClash</span>
          </Link>
          <h1 className="mt-8 text-3xl font-display font-bold">Recover password</h1>
          <p className="mt-2 text-sm text-muted-foreground">We'll send you a link to reset your password</p>
        </div>

        <div className="card-surface p-6 sm:p-8">
          {success ? (
            <div className="text-center space-y-6">
              <div className="mx-auto h-16 w-16 bg-primary/20 rounded-full flex items-center justify-center">
                <div className="h-8 w-8 text-primary">✓</div>
              </div>
              <div>
                <h3 className="font-semibold text-lg">Check your email</h3>
                <p className="text-muted-foreground text-sm mt-2">
                  We've sent a password reset link to <strong>{email}</strong>
                </p>
              </div>
              <button onClick={() => navigate({ to: "/auth" })} className="w-full bg-surface-elevated hover:bg-accent text-foreground px-4 py-3 rounded-xl font-semibold transition-colors mt-4">
                Back to sign in
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1 ml-1">Email address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full bg-surface border border-border rounded-xl px-4 py-3 outline-none focus:border-primary transition-colors"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading || !email}
                className="w-full bg-primary text-primary-foreground px-4 py-3 rounded-xl font-bold hover:scale-105 transition-transform disabled:opacity-50 disabled:hover:scale-100 flex items-center justify-center gap-2 mt-2"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {loading ? "Sending link..." : "Send recovery link"}
              </button>
            </form>
          )}
        </div>

        <div className="mt-8 text-center">
          <Link to="/auth" className="text-sm text-muted-foreground hover:text-foreground hover:underline">
            Remember your password? Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
