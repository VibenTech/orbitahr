"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Lock, Eye, EyeOff, ArrowRight, CheckCircle2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { authApi } from "@/lib/api/auth";
import { BrandLogo } from "@/components/brand-logo";

function ResetPasswordInner() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const slug = params.get("slug") ?? undefined;

  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [done, setDone] = React.useState(false);
  const [errors, setErrors] = React.useState<{ password?: string; confirm?: string }>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (password.length < 8) errs.password = "Password must be at least 8 characters";
    if (confirm !== password) errs.confirm = "Passwords don't match";
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setLoading(true);
    try {
      await authApi.resetPassword(token, password, slug);
      setDone(true);
      toast.success("Password reset — please sign in");
      setTimeout(() => router.push("/login"), 1500);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to reset password");
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background p-6">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center justify-center">
          <BrandLogo variant="horizontal" className="h-12 w-auto" priority />
        </div>

        {!token ? (
          <div className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
              <AlertTriangle className="h-6 w-6 text-destructive" />
            </div>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">Invalid reset link</h2>
            <p className="mt-2 text-[14px] text-muted-foreground">
              This link is missing its token. Request a new reset link and try again.
            </p>
            <Button asChild className="mt-6">
              <Link href="/forgot-password">Request a new link</Link>
            </Button>
          </div>
        ) : done ? (
          <div className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-success/10">
              <CheckCircle2 className="h-6 w-6 text-success" />
            </div>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">Password reset</h2>
            <p className="mt-2 text-[14px] text-muted-foreground">Redirecting you to sign in…</p>
          </div>
        ) : (
          <>
            <div className="mb-6">
              <h2 className="text-2xl font-semibold tracking-tight text-foreground">Choose a new password</h2>
              <p className="mt-1 text-[14px] text-muted-foreground">
                Your new password must be at least 8 characters.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="password" className="text-[13px] font-medium text-foreground">New password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setErrors((s) => ({ ...s, password: undefined })); }}
                    placeholder="Enter a new password"
                    className={cn(
                      "h-11 w-full rounded-lg border bg-card pl-10 pr-10 text-[14px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2",
                      errors.password ? "border-destructive focus:ring-destructive/20" : "border-border focus:ring-primary/20 focus:border-primary",
                    )}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && <p className="text-[12px] font-medium text-destructive">{errors.password}</p>}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="confirm" className="text-[13px] font-medium text-foreground">Confirm password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    id="confirm"
                    type={showPassword ? "text" : "password"}
                    value={confirm}
                    onChange={(e) => { setConfirm(e.target.value); setErrors((s) => ({ ...s, confirm: undefined })); }}
                    placeholder="Re-enter your new password"
                    className={cn(
                      "h-11 w-full rounded-lg border bg-card pl-10 pr-3 text-[14px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2",
                      errors.confirm ? "border-destructive focus:ring-destructive/20" : "border-border focus:ring-primary/20 focus:border-primary",
                    )}
                    autoComplete="new-password"
                  />
                </div>
                {errors.confirm && <p className="text-[12px] font-medium text-destructive">{errors.confirm}</p>}
              </div>

              <Button type="submit" size="lg" className="w-full gap-2" disabled={loading}>
                {loading ? (
                  <><span className="h-4 w-4 animate-spin rounded-full border-2 border-current/30 border-t-current" /> Resetting…</>
                ) : (
                  <>Reset password <ArrowRight className="h-4 w-4" /></>
                )}
              </Button>
            </form>

            <p className="mt-6 text-center text-[13px] text-muted-foreground">
              <Link href="/login" className="font-medium text-primary hover:underline">Back to sign in</Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <React.Suspense fallback={null}>
      <ResetPasswordInner />
    </React.Suspense>
  );
}

function cn(...inputs: (string | false | null | undefined)[]) {
  return inputs.filter(Boolean).join(" ");
}
