"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Eye, EyeOff, Mail, Lock, ArrowRight, ShieldCheck, Building2 } from "lucide-react";
import { toast } from "sonner";
import { useLogin } from "@/lib/stores/auth-store";
import { tenantSlugFromHostname } from "@/lib/tenant-slug-from-hostname";
import { BrandLogo } from "@/components/brand-logo";

const SLUG_HINT_KEY = "orbitahr_workspace_slug";

// Hostname as an external store: null during SSR, real value on the client.
const noopSubscribe = () => () => {};
function useHostname(): string | null {
  return React.useSyncExternalStore(
    noopSubscribe,
    () => window.location.hostname,
    () => null,
  );
}

export default function LoginPage() {
  const login = useLogin();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [slug, setSlug] = React.useState(
    () => (typeof window === "undefined" ? "" : window.localStorage.getItem(SLUG_HINT_KEY) ?? ""),
  );
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [errors, setErrors] = React.useState<{ email?: string; password?: string; slug?: string }>({});

  // The workspace field is only needed when the hostname carries no tenant
  // subdomain (local dev / direct IP access) — in production the slug comes
  // from <slug>.orbitahr.app and the field stays hidden.
  const hostname = useHostname();
  const needsSlug = hostname !== null && tenantSlugFromHostname(hostname) === null;

  const handleBlur = (field: "email" | "password" | "slug") => {
    setErrors((prev) => {
      const next = { ...prev };
      if (field === "slug" && needsSlug) {
        const clean = slug.trim().toLowerCase();
        if (!clean) next.slug = "Workspace is required";
        else if (!/^[a-z0-9-]{3,63}$/.test(clean)) next.slug = "Lowercase letters, numbers and hyphens only";
        else delete next.slug;
      }
      if (field === "email") {
        if (!email.trim()) next.email = "Email is required";
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = "Enter a valid email";
        else delete next.email;
      }
      if (field === "password") {
        if (!password.trim()) next.password = "Password is required";
        else if (password.length < 6) next.password = "Password must be at least 6 characters";
        else delete next.password;
      }
      return next;
    });
  };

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
    if (!password.trim()) errs.password = "Password is required";
    else if (password.length < 6) errs.password = "Password must be at least 6 characters";
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setLoading(true);
    try {
      await login(email, password, needsSlug ? cleanSlug : undefined);
      if (needsSlug) window.localStorage.setItem(SLUG_HINT_KEY, cleanSlug);
      toast.success("Welcome back to OrbitaHR!");
      // Follow the guard's ?next= return path — internal paths only
      // (reject protocol-relative "//host" open redirects).
      const next = new URLSearchParams(window.location.search).get("next");
      const target = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
      // Full navigation (not router.push): the router's prefetch cache may hold
      // the unauthenticated "/ → /login" redirect, which would bounce us back.
      window.location.assign(target);
      // Keep the button in its loading state until the browser navigates.
      return;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Login failed");
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full bg-background">
      {/* ─── Left: Brand Panel (desktop only) ─── */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-gradient-to-br from-primary via-primary to-indigo-700 p-12 lg:flex">
        {/* Decorative grid */}
        <div className="absolute inset-0 bg-grid opacity-10" />

        {/* Logo — mark sits in a white chip since the wordmark is dark blue */}
        <div className="relative flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm">
            <BrandLogo variant="mark" className="h-full w-auto" priority />
          </div>
          <span className="text-xl font-semibold text-white">OrbitaHR</span>
        </div>

        {/* Hero text */}
        <div className="relative">
          <h1 className="text-4xl font-bold leading-tight text-white">
            The HR platform<br />your people deserve.
          </h1>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/80">
            Manage employees, payroll, attendance, performance, and compliance — all in one
            AI-powered platform built for the enterprise of 2026.
          </p>
          <div className="mt-8 flex items-center gap-6">
            <div>
              <p className="text-2xl font-bold text-white">248</p>
              <p className="text-[12px] text-white/60">Employees</p>
            </div>
            <div className="h-8 w-px bg-white/20" />
            <div>
              <p className="text-2xl font-bold text-white">34</p>
              <p className="text-[12px] text-white/60">Modules</p>
            </div>
            <div className="h-8 w-px bg-white/20" />
            <div>
              <p className="text-2xl font-bold text-white">99.9%</p>
              <p className="text-[12px] text-white/60">Uptime</p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="relative flex items-center gap-2 text-[12px] text-white/50">
          <ShieldCheck className="h-4 w-4" />
          SOC2 Type II · GDPR · ISO 27001 Certified
        </div>
      </div>

      {/* ─── Right: Login Form ─── */}
      <div className="flex w-full flex-col items-center justify-center p-6 lg:w-1/2">
        <div className="w-full max-w-sm">
          {/* Mobile logo — full wordmark on the light form surface */}
          <div className="mb-8 flex items-center justify-center lg:hidden">
            <BrandLogo variant="horizontal" className="h-9 w-auto" priority />
          </div>

          {/* Form header */}
          <div className="mb-6">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">Welcome back</h2>
            <p className="mt-1 text-[14px] text-muted-foreground">
              Sign in to your OrbitaHR workspace
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Workspace slug — only when the hostname has no tenant subdomain */}
            {needsSlug && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="workspace" className="text-[13px] font-medium text-foreground">
                  Workspace
                </label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    id="workspace"
                    type="text"
                    value={slug}
                    onChange={(e) => { setSlug(e.target.value); setErrors((s) => ({ ...s, slug: undefined })); }}
                    onBlur={() => handleBlur("slug")}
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

            {/* Email */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="email" className="text-[13px] font-medium text-foreground">
                Work Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setErrors((s) => ({ ...s, email: undefined })); }}
                  onBlur={() => handleBlur("email")}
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

            {/* Password */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="text-[13px] font-medium text-foreground">
                  Password
                </label>
                <a href="/forgot-password" className="text-[12px] font-medium text-primary hover:underline">
                  Forgot password?
                </a>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setErrors((s) => ({ ...s, password: undefined })); }}
                  onBlur={() => handleBlur("password")}
                  placeholder="Enter your password"
                  className={cn(
                    "h-11 w-full rounded-lg border bg-card pl-10 pr-10 text-[14px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2",
                    errors.password ? "border-destructive focus:ring-destructive/20" : "border-border focus:ring-primary/20 focus:border-primary",
                  )}
                  autoComplete="current-password"
                />
                {/* Eye toggle */}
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

            {/* Remember me */}
            <div className="flex items-center gap-2">
              <input
                id="remember"
                type="checkbox"
                className="h-4 w-4 rounded border-border accent-primary"
              />
              <label htmlFor="remember" className="text-[13px] text-muted-foreground cursor-pointer">
                Keep me signed in
              </label>
            </div>

            {/* Submit */}
            <Button
              type="submit"
              size="lg"
              className="w-full gap-2"
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current/30 border-t-current" />
                  Signing in…
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          {/* Sign up link */}
          <p className="mt-6 text-center text-[13px] text-muted-foreground">
            Don't have an account?{" "}
            <button onClick={() => toast("Contact your administrator")} className="font-medium text-primary hover:underline">
              Contact your administrator
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

// Inline cn to avoid import issues on this page
function cn(...inputs: (string | false | null | undefined)[]) {
  return inputs.filter(Boolean).join(" ");
}
