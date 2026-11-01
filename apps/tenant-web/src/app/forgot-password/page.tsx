"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Mail, Building2, ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { authApi } from "@/lib/api/auth";
import { tenantSlugFromHostname } from "@/lib/tenant-slug-from-hostname";
import { BrandLogo } from "@/components/brand-logo";

const SLUG_HINT_KEY = "orbitahr_workspace_slug";

const noopSubscribe = () => () => {};
function useHostname(): string | null {
  return React.useSyncExternalStore(noopSubscribe, () => window.location.hostname, () => null);
}

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [slug, setSlug] = React.useState(
    () => (typeof window === "undefined" ? "" : window.localStorage.getItem(SLUG_HINT_KEY) ?? ""),
  );
  const [loading, setLoading] = React.useState(false);
  const [sent, setSent] = React.useState(false);
  const [errors, setErrors] = React.useState<{ email?: string; slug?: string }>({});

  const hostname = useHostname();
  const needsSlug = hostname !== null && tenantSlugFromHostname(hostname) === null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    const cleanSlug = slug.trim().toLowerCase();
    if (needsSlug) {
      if (!cleanSlug) errs.slug = "Workspace is required";
      else if (!/^[a-z0-9-]{3,63}$/.test(cleanSlug)) errs.slug = "Lowercase letters, numbers and hyphens only";
    }
    if (!email.trim()) errs.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.email = "Enter a valid email";
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setLoading(true);
    try {
      if (needsSlug) window.localStorage.setItem(SLUG_HINT_KEY, cleanSlug);
      // Always resolves the same way regardless of whether the account exists.
      await authApi.forgotPassword(email.trim(), needsSlug ? cleanSlug : undefined);
      setSent(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background p-6">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center justify-center">
          <BrandLogo variant="horizontal" className="h-12 w-auto" priority />
        </div>

        {sent ? (
          <div className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-success/10">
              <CheckCircle2 className="h-6 w-6 text-success" />
            </div>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">Check your email</h2>
            <p className="mt-2 text-[14px] text-muted-foreground">
              If an account exists for <span className="font-medium text-foreground">{email}</span>, we&apos;ve sent a
              link to reset your password. The link expires in 1 hour.
            </p>
            <Button asChild variant="outline" className="mt-6 gap-1.5">
              <Link href="/login">
                <ArrowLeft className="h-4 w-4" /> Back to sign in
              </Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="mb-6">
              <h2 className="text-2xl font-semibold tracking-tight text-foreground">Reset your password</h2>
              <p className="mt-1 text-[14px] text-muted-foreground">
                Enter your email and we&apos;ll send you a reset link.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {needsSlug && (
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="workspace" className="text-[13px] font-medium text-foreground">Workspace</label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      id="workspace"
                      type="text"
                      value={slug}
                      onChange={(e) => { setSlug(e.target.value); setErrors((s) => ({ ...s, slug: undefined })); }}
                      placeholder="your-workspace"
                      className={cn(
                        "h-11 w-full rounded-lg border bg-card pl-10 pr-3 text-[14px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2",
                        errors.slug ? "border-destructive focus:ring-destructive/20" : "border-border focus:ring-primary/20 focus:border-primary",
                      )}
                      autoComplete="organization"
                      autoCapitalize="none"
                      spellCheck={false}
                    />
                  </div>
                  {errors.slug && <p className="text-[12px] font-medium text-destructive">{errors.slug}</p>}
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label htmlFor="email" className="text-[13px] font-medium text-foreground">Work Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); setErrors((s) => ({ ...s, email: undefined })); }}
                    placeholder="alex.morgan@orbitahr.com"
                    className={cn(
                      "h-11 w-full rounded-lg border bg-card pl-10 pr-3 text-[14px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2",
                      errors.email ? "border-destructive focus:ring-destructive/20" : "border-border focus:ring-primary/20 focus:border-primary",
                    )}
                    autoComplete="email"
                  />
                </div>
                {errors.email && <p className="text-[12px] font-medium text-destructive">{errors.email}</p>}
              </div>

              <Button type="submit" size="lg" className="w-full gap-2" disabled={loading}>
                {loading ? (
                  <><span className="h-4 w-4 animate-spin rounded-full border-2 border-current/30 border-t-current" /> Sending…</>
                ) : (
                  <>Send reset link <ArrowRight className="h-4 w-4" /></>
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

function cn(...inputs: (string | false | null | undefined)[]) {
  return inputs.filter(Boolean).join(" ");
}
