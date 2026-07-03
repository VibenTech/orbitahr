"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Textarea } from "@/components/ui/textarea"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { apiClient } from "@/lib/api"
import { useTenantFeatures } from "@/hooks/use-feature-flag"
import { toast } from "sonner"
import { BookOpen, ClipboardCheck, Copy, ExternalLink, GlobeLock, KeyRound, Loader2 } from "lucide-react"
import { toastErrorWithCause } from "@/lib/toast-errors"
import { z } from "zod"
import { LIMITS } from "@/lib/validation/limits"

const corsOriginsSchema = z
  .array(
    z
      .string()
      .max(LIMITS.URL, `Each origin must be at most ${LIMITS.URL} characters`)
      .regex(/^https?:\/\/[^\s/]+$/, "Each origin must be a scheme + host with no path (e.g. https://example.com)"),
  )
  .max(32, "At most 32 origins are allowed")

export function JobsCareerApiPanel() {
  const user = useUser()
  const hasPermission = useHasPermission()
  const { features, isLoaded } = useTenantFeatures()
  const [slug, setSlug] = useState<string | null>(null)
  const [applyConfigured, setApplyConfigured] = useState(false)
  const [secretPrefix, setSecretPrefix] = useState<string | null>(null)
  const [issuedAt, setIssuedAt] = useState<string | null>(null)
  const [oneTimeSecret, setOneTimeSecret] = useState<string | null>(null)
  const [rotateOpen, setRotateOpen] = useState(false)
  const [corsOriginsText, setCorsOriginsText] = useState("")
  const [corsSaving, setCorsSaving] = useState(false)

  const recruitingEnabled = features.includes("recruitment")

  /** HTTPS origin for public job URLs — from server (`/api/tenant-context`), never NEXT_PUBLIC build-time. */
  const [publicJobBaseUrl, setPublicJobBaseUrl] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch("/api/tenant-context", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { slug?: string | null; jobApiPublicBaseUrl?: string | null } | null) => {
        if (cancelled || !data) return
        setSlug(data.slug ?? null)
        const base =
          typeof data.jobApiPublicBaseUrl === "string" && data.jobApiPublicBaseUrl.length > 0
            ? data.jobApiPublicBaseUrl
            : typeof window !== "undefined"
              ? window.location.origin
              : ""
        setPublicJobBaseUrl(base || null)
      })
      .catch(() => {
        if (!cancelled && typeof window !== "undefined") {
          setPublicJobBaseUrl(window.location.origin)
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  const refreshStatus = useCallback(async () => {
    const res = await apiClient.getJobBoardSettings()
    if (res.success && res.data) {
      setApplyConfigured(res.data.applySecretConfigured)
      setSecretPrefix(res.data.applySecretPrefix)
      setIssuedAt(res.data.applySecretIssuedAt)
      setCorsOriginsText((res.data.allowedCorsOrigins ?? []).join("\n"))
    }
  }, [])

  useEffect(() => {
    if (!hasPermission("jobs:manage")) return
    if (!isLoaded || !recruitingEnabled) return
    refreshStatus().catch(() => {
      toast.error("Could not load career API settings.")
    })
  }, [hasPermission, isLoaded, recruitingEnabled, refreshStatus])

  async function rotateSecret() {
    try {
      const res = await apiClient.rotateJobBoardApplySecret()
      if (!res.success || !res.data?.applySecret) {
        toast.error(res.message || "Could not rotate secret")
        return
      }
      setOneTimeSecret(res.data.applySecret)
      setRotateOpen(false)
      await refreshStatus()
      toast.success("New apply secret issued — save it securely now.")
    } catch (error) {
      toastErrorWithCause("Could not rotate apply secret", error)
    }
  }

  async function saveCorsOrigins() {
    const lines = corsOriginsText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean)
    const corsCheck = corsOriginsSchema.safeParse(lines)
    if (!corsCheck.success) {
      toast.error(corsCheck.error.issues[0]?.message ?? "Invalid origins")
      return
    }
    setCorsSaving(true)
    try {
      const res = await apiClient.updateJobBoardCorsOrigins(lines)
      if (!res.success || !res.data) {
        toast.error(res.message || "Could not save allowed origins")
        return
      }
      setCorsOriginsText((res.data.allowedCorsOrigins ?? []).join("\n"))
      toast.success("Career API CORS allowlist saved.")
    } catch (error) {
      toastErrorWithCause("Could not save allowed origins", error)
    } finally {
      setCorsSaving(false)
    }
  }

  async function copyText(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(`${label} copied`)
    } catch {
      toast.error("Could not copy to clipboard")
    }
  }

  if (!hasPermission("jobs:manage")) return null

  if (!isLoaded) return null

  if (!recruitingEnabled) {
    return (
      <Card className="border-dashed border-amber-500/40 bg-amber-500/5">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4" /> Career website API
          </CardTitle>
          <CardDescription>
            Enable the <Badge variant="outline">recruitment</Badge> feature for this workspace to expose rate-limited
            listings and secured apply submissions.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  if (!publicJobBaseUrl) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4" /> Career website API
          </CardTitle>
          <CardDescription>Resolving integration base URL…</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const baseUrl = publicJobBaseUrl
  const docsPath = `/api/public/jobs/v1`
  const listingsPath = `/api/public/jobs/v1/listings`
  const applyPath = `/api/public/jobs/v1/applications`
  const listingsUrl = `${baseUrl}${listingsPath}`
  const docsFullUrl = `${baseUrl}${docsPath}`

  const listCurl = `curl -sS \\\n  -H "X-Tenant-Slug: ${slug ?? "<your-workspace-slug>"}" \\\n  "${listingsUrl}"`

  const applyCurlHint =
    `curl -sS -X POST "${baseUrl}${applyPath}" \\\n` +
    `  -H "Content-Type: application/json" \\\n` +
    `  -H "X-Tenant-Slug: ${slug ?? "<your-workspace-slug>"}" \\\n` +
    `  -H "Authorization: Bearer YOUR_APPLY_SECRET" \\\n` +
    `  -d '{"jobId":"<uuid>","candidateName":"Jane Doe","candidateEmail":"jane@example.com"}'`

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl flex flex-wrap items-center gap-2">
          <ClipboardCheck className="h-5 w-5" /> Career website API
          <Badge variant="secondary" className="font-mono text-xs">
            GET + rate limits
          </Badge>
          <Badge variant="outline" className="font-mono text-xs">
            POST + integration secret
          </Badge>
        </CardTitle>
        <CardDescription className="max-w-3xl">
          Publish listings on any marketing site using read-only GET endpoints (per-IP limits). Applicants submit via
          POST only when authorized with your workspace&apos;s rotated apply secret — treat it like a webhook password.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="rounded-lg border bg-muted/30 p-4 text-sm space-y-2">
          <p className="font-medium">Security checklist</p>
          <ul className="list-disc pl-5 text-muted-foreground space-y-1">
            <li>Call APIs from your server when possible — never expose the apply secret in public front-end bundles.</li>
            <li>
              Always send <code className="text-xs px-1 py-0.5 rounded bg-muted">X-Tenant-Slug</code> matching this
              workspace ({slug ?? "loading…"}).
            </li>
            <li>Rotate the apply secret immediately if it might have leaked (old secrets stop working).</li>
            <li>
              Only <strong>published</strong> and <strong>active</strong> roles appear publicly; drafts stay internal.
            </li>
          </ul>
          <p className="text-xs text-muted-foreground pt-1">
            For a different API hostname than this app (for example{' '}
            <code className="text-xs px-1 py-0.5 rounded bg-muted">api.&lt;slug&gt;.your-domain</code>), set tenant-web{' '}
            <code className="text-xs px-1 py-0.5 rounded bg-muted">TENANT_JOB_API_PUBLIC_BASE</code>
            {' '}in Docker / runtime <code>.env</code>; otherwise forwarded host headers derive the HTTPS origin automatically.
          </p>
        </div>

        <div className="rounded-lg border border-border bg-card p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <GlobeLock className="h-4 w-4 text-muted-foreground" />
            <p className="text-sm font-medium">Allowed browser origins (CORS)</p>
            <Badge variant="outline" className="text-[10px]">
              workspace secret
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground max-w-3xl">
            If a marketing or careers site runs <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">fetch</code>{" "}
            from the visitor&apos;s browser to this Career API, list each site&apos;s origin here (scheme + host, no path).
            HTTPS required except{" "}
            <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">http://localhost</code>. Empty list:
            production blocks cross-origin browsers until you save at least one origin (server-side calls and curl still work).
            Up to 32 origins.
          </p>
          <Textarea
            rows={5}
            id="career-api-cors-origins"
            name="career-api-cors-origins"
            autoComplete="off"
            spellCheck={false}
            placeholder={
              "https://careers.example.com\nhttps://www.mycompany.org\nhttp://localhost:3001"
            }
            value={corsOriginsText}
            onChange={(e) => setCorsOriginsText(e.target.value)}
            className="font-mono text-xs min-h-[120px]"
          />
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" disabled={corsSaving} onClick={() => void saveCorsOrigins()}>
              {corsSaving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> Saving…
                </>
              ) : (
                "Save allowed origins"
              )}
            </Button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <p className="text-sm font-medium">List openings (GET)</p>
            <code className="block text-xs whitespace-pre-wrap rounded-md bg-muted p-3 break-all">{listingsUrl}</code>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => copyText("List jobs URL", listingsUrl)}>
                <Copy className="h-3.5 w-3.5 mr-1.5" /> Copy URL
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => copyText("curl", listCurl)}>
                <Copy className="h-3.5 w-3.5 mr-1.5" /> Copy curl
              </Button>
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">Machine-readable docs (GET)</p>
            <p className="text-xs text-muted-foreground">
              Schemas plus copy-paste examples (curl and fetch). Slightly tighter rate limits than listings.
            </p>
            <code className="block text-xs whitespace-pre-wrap rounded-md bg-muted p-3 break-all">{docsFullUrl}</code>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" asChild className="w-fit">
                <Link href="/jobs/career-api-docs">
                  <BookOpen className="h-3.5 w-3.5 mr-1.5" /> View reference page
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild className="w-fit">
                <Link href={docsFullUrl} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-3.5 w-3.5 mr-1.5" /> Open docs JSON (new tab)
                </Link>
              </Button>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium flex items-center gap-2">
            <KeyRound className="h-4 w-4" /> Apply secret (POST)
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={applyConfigured ? "default" : "secondary"}>
              {applyConfigured ? "Configured" : "Not generated"}
            </Badge>
            {secretPrefix && (
              <span className="text-xs text-muted-foreground">
                Latest prefix <code className="px-1 py-0.5 rounded bg-muted">{secretPrefix}</code>
              </span>
            )}
            {issuedAt && (
              <span className="text-xs text-muted-foreground">Issued {new Date(issuedAt).toLocaleString()}</span>
            )}
          </div>
          <AlertDialog open={rotateOpen} onOpenChange={setRotateOpen}>
            <AlertDialogTrigger asChild>
              <Button variant="default" size="sm" type="button">
                {applyConfigured ? "Rotate apply secret" : "Generate apply secret"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Rotate integration secret?</AlertDialogTitle>
                <AlertDialogDescription>
                  Sites using the previous secret immediately lose permission to POST applications. Existing candidates in
                  OrbitaHR are not deleted.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel type="button">Cancel</AlertDialogCancel>
                <Button type="button" onClick={() => void rotateSecret()}>
                  Rotate &amp; show new secret
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          {!applyConfigured && (
            <p className="text-xs text-muted-foreground">
              Generate a secret before accepting applications from external career pages.
            </p>
          )}
          <p className="text-xs font-medium mt-4">Submit application (requires secret)</p>
          <pre className="text-xs whitespace-pre-wrap rounded-md bg-muted p-3 overflow-auto max-h-48">{applyCurlHint}</pre>
        </div>

        {oneTimeSecret && (
          <div className="space-y-2 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
            <p className="text-sm font-semibold text-destructive">One-time apply secret — copy before closing</p>
            <Textarea readOnly rows={4} value={oneTimeSecret} className="font-mono text-xs" />
            <div className="flex gap-2 flex-wrap">
              <Button size="sm" variant="destructive" type="button" onClick={() => copyText("Apply secret", oneTimeSecret)}>
                <Copy className="h-3.5 w-3.5 mr-1.5" /> Copy secret
              </Button>
              <Button size="sm" variant="outline" type="button" onClick={() => setOneTimeSecret(null)}>
                I stored it securely
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
