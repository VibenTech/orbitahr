"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { AlertCircle, ArrowLeft, KeyRound, Loader2, Play, Terminal } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { apiClient } from "@/lib/api"
import { useTranslation } from "react-i18next"

const PUBLIC_BASE = "/api/public/jobs/v1"

type RunResult = {
  ok: boolean
  status: number
  statusText: string
  ms: number
  body: unknown
  error?: string
}

async function runPublicRequest(url: string, init?: RequestInit): Promise<RunResult> {
  const t0 = performance.now()
  try {
    const res = await fetch(url, { credentials: "same-origin", cache: "no-store", ...init })
    const text = await res.text()
    let body: unknown = text
    try {
      body = text ? JSON.parse(text) : null
    } catch {
      body = text
    }
    return {
      ok: res.ok,
      status: res.status,
      statusText: res.statusText,
      ms: Math.round(performance.now() - t0),
      body,
    }
  } catch (e) {
    return {
      ok: false,
      status: 0,
      statusText: "Network error",
      ms: Math.round(performance.now() - t0),
      body: null,
      error: e instanceof Error ? e.message : String(e),
    }
  }
}

export function JobsApiTesterPanel() {
  const { t } = useTranslation()
  const [slug, setSlug] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<RunResult | null>(null)

  const [listingId, setListingId] = useState("")
  const SESSION_KEY = "orbitahr_job_apply_secret"

  const [applySecret, setApplySecret] = useState("")
  const [secretFromCache, setSecretFromCache] = useState(false)
  const [isRotating, setIsRotating] = useState(false)
  const [rotateError, setRotateError] = useState<string | null>(null)

  const [applyJobId, setApplyJobId] = useState("")
  const [applyCandidateName, setApplyCandidateName] = useState("API Test")
  const [applyCandidateEmail, setApplyCandidateEmail] = useState("api-test@example.com")
  const [applyCandidatePhone, setApplyCandidatePhone] = useState("")
  const [applyResume, setApplyResume] = useState("")
  const [applyResumeFile, setApplyResumeFile] = useState<File | null>(null)
  const [applyCoverLetter, setApplyCoverLetter] = useState("")
  const [applyExperience, setApplyExperience] = useState("")

  useEffect(() => {
    let cancelled = false
    fetch("/api/tenant-context", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { slug?: string | null } | null) => {
        if (!cancelled && data?.slug) setSlug(data.slug)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  // Restore secret from sessionStorage on mount so the field is pre-filled
  // after a page reload without re-rotating (which would break external integrations).
  useEffect(() => {
    try {
      const cached = sessionStorage.getItem(SESSION_KEY)
      if (cached) {
        setApplySecret(cached)
        setSecretFromCache(true)
      }
    } catch {
      // sessionStorage unavailable (private browsing restrictions etc.) — ignore
    }
  }, [])

  function saveSecret(secret: string) {
    setApplySecret(secret)
    setSecretFromCache(false)
    try {
      sessionStorage.setItem(SESSION_KEY, secret)
    } catch {
      // ignore
    }
  }

  async function rotateAndUse() {
    setIsRotating(true)
    setRotateError(null)
    try {
      const res = await apiClient.rotateJobBoardApplySecret()
      if (res.success && res.data?.applySecret) {
        saveSecret(res.data.applySecret)
      } else {
        setRotateError(res.message || t("jobs.api.tester.rotate_failed"))
      }
    } catch (e) {
      setRotateError(e instanceof Error ? e.message : t("jobs.api.tester.rotate_failed"))
    } finally {
      setIsRotating(false)
    }
  }

  const run = useCallback(async (fn: () => Promise<RunResult>) => {
    setLoading(true)
    setResult(null)
    try {
      const r = await fn()
      setResult(r)
    } finally {
      setLoading(false)
    }
  }, [])

  const fmt = (body: unknown) => {
    try {
      return JSON.stringify(body, null, 2)
    } catch {
      return String(body)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <Link href="/jobs">
            <Button variant="ghost" size="sm" className="-ml-3 h-auto text-muted-foreground">
              <ArrowLeft className="mr-2 h-4 w-4" /> {t("jobs.api.tester.back")}
            </Button>
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">{t("jobs.api.tester.title")}</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            {t("jobs.api.tester.subtitle")}
          </p>
          {slug && (
            <p className="text-xs text-muted-foreground">
              {t("jobs.api.tester.slug_ref")} <code className="rounded bg-muted px-1.5 py-0.5 font-mono">{slug}</code>
            </p>
          )}
        </div>
      </div>

      <Alert>
        <Terminal className="h-4 w-4" />
        <AlertTitle>{t("jobs.api.tester.alert_title")}</AlertTitle>
        <AlertDescription>
          {t("jobs.api.tester.alert_desc")}
        </AlertDescription>
      </Alert>

      <Tabs defaultValue="docs" className="space-y-4">
        <TabsList className="grid w-full grid-cols-2 gap-1 sm:grid-cols-4">
          <TabsTrigger value="docs">{t("jobs.api.tester.tab_docs")}</TabsTrigger>
          <TabsTrigger value="listings">{t("jobs.api.tester.tab_listings")}</TabsTrigger>
          <TabsTrigger value="detail">{t("jobs.api.tester.tab_detail")}</TabsTrigger>
          <TabsTrigger value="apply">{t("jobs.api.tester.tab_apply")}</TabsTrigger>
        </TabsList>

        <TabsContent value="docs">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("jobs.api.tester.catalog_title")}</CardTitle>
              <CardDescription>
                <code className="text-xs">GET {PUBLIC_BASE}</code>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button type="button" disabled={loading} onClick={() => run(() => runPublicRequest(`${PUBLIC_BASE}`))}>
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Play className="mr-2 h-4 w-4" />}
                Run GET
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="listings">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("jobs.api.tester.listings_title")}</CardTitle>
              <CardDescription>
                <code className="text-xs">GET {PUBLIC_BASE}/listings</code>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button type="button" disabled={loading} onClick={() => run(() => runPublicRequest(`${PUBLIC_BASE}/listings`))}>
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Play className="mr-2 h-4 w-4" />}
                Run GET listings
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="detail">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("jobs.api.tester.detail_title")}</CardTitle>
              <CardDescription>
                <code className="text-xs">GET {PUBLIC_BASE}/listings/&#123;jobId&#125;</code>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="job-id">Job UUID</Label>
                <Input
                  id="job-id"
                  placeholder={t("jobs.api.tester.uuid_placeholder")}
                  value={listingId}
                  onChange={(e) => setListingId(e.target.value)}
                  className="font-mono text-sm"
                />
              </div>
              <Button
                type="button"
                disabled={loading || !listingId.trim()}
                onClick={() =>
                  run(() =>
                    runPublicRequest(`${PUBLIC_BASE}/listings/${encodeURIComponent(listingId.trim())}`),
                  )
                }
              >
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Play className="mr-2 h-4 w-4" />}
                Run GET detail
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="apply">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("jobs.api.tester.apply_title")}</CardTitle>
              <CardDescription>
                <code className="text-xs">POST {PUBLIC_BASE}/applications</code> — requires integration apply secret (Bearer).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="apply-secret">Apply secret</Label>
                <div className="flex gap-2">
                  <Input
                    id="apply-secret"
                    type="password"
                    autoComplete="off"
                    placeholder={t("jobs.api.tester.secret_placeholder")}
                    value={applySecret}
                    onChange={(e) => saveSecret(e.target.value)}
                    className="font-mono text-sm flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isRotating}
                    onClick={() => void rotateAndUse()}
                    title="Rotate apply secret and auto-fill"
                  >
                    {isRotating ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                    <span className="ml-1.5 hidden sm:inline">Rotate &amp; use</span>
                  </Button>
                </div>
                {rotateError && <p className="text-xs text-destructive">{rotateError}</p>}
                {secretFromCache ? (
                  <p className="text-xs text-muted-foreground">
                    Secret restored from this browser session. &ldquo;Rotate &amp; use&rdquo; will issue a new one (invalidates the current secret).
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    &ldquo;Rotate &amp; use&rdquo; issues a new secret server-side, fills it here, and caches it for this browser session. The previous secret stops working immediately.
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="apply-job-id">Job UUID <span className="text-destructive">*</span></Label>
                  <Input
                    id="apply-job-id"
                    placeholder={t("jobs.api.tester.uuid_placeholder")}
                    value={applyJobId}
                    onChange={(e) => setApplyJobId(e.target.value)}
                    className="font-mono text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="apply-phone">Phone (optional)</Label>
                  <Input
                    id="apply-phone"
                    type="tel"
                    placeholder={t("jobs.api.tester.phone_placeholder")}
                    value={applyCandidatePhone}
                    onChange={(e) => setApplyCandidatePhone(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="apply-name">Candidate name <span className="text-destructive">*</span></Label>
                  <Input
                    id="apply-name"
                    placeholder={t("jobs.api.tester.name_placeholder")}
                    value={applyCandidateName}
                    onChange={(e) => setApplyCandidateName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="apply-email">Candidate email <span className="text-destructive">*</span></Label>
                  <Input
                    id="apply-email"
                    type="email"
                    placeholder={t("jobs.api.tester.email_placeholder")}
                    value={applyCandidateEmail}
                    onChange={(e) => setApplyCandidateEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="apply-resume">Resume (optional — plain text)</Label>
                <Textarea
                  id="apply-resume"
                  rows={5}
                  placeholder={t("jobs.api.tester.resume_placeholder")}
                  className="font-mono text-xs"
                  value={applyResume}
                  onChange={(e) => setApplyResume(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">Max 500,000 characters. Or attach a file below (PDF / Word, max 10 MB).</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="apply-resume-file">Resume file (optional)</Label>
                <Input
                  id="apply-resume-file"
                  type="file"
                  accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  className="cursor-pointer text-sm"
                  onChange={(e) => setApplyResumeFile(e.target.files?.[0] ?? null)}
                />
                {applyResumeFile ? (
                  <p className="text-xs text-muted-foreground">Selected: {applyResumeFile.name}</p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="apply-cover-letter">Cover letter (optional)</Label>
                <Textarea
                  id="apply-cover-letter"
                  rows={4}
                  placeholder={t("jobs.api.tester.cover_placeholder")}
                  className="font-mono text-xs"
                  value={applyCoverLetter}
                  onChange={(e) => setApplyCoverLetter(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">Max 50,000 characters.</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="apply-experience">Experience (optional)</Label>
                <Textarea
                  id="apply-experience"
                  rows={3}
                  placeholder={t("jobs.api.tester.experience_placeholder")}
                  className="font-mono text-xs"
                  value={applyExperience}
                  onChange={(e) => setApplyExperience(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">Max 20,000 characters.</p>
              </div>

              <Button
                type="button"
                disabled={loading || !applySecret.trim() || !applyJobId.trim() || !applyCandidateName.trim() || !applyCandidateEmail.trim()}
                onClick={() =>
                  run(async () => {
                    if (applyResumeFile) {
                      const fd = new FormData()
                      fd.append("jobId", applyJobId.trim())
                      fd.append("candidateName", applyCandidateName.trim())
                      fd.append("candidateEmail", applyCandidateEmail.trim())
                      if (applyCandidatePhone.trim()) fd.append("candidatePhone", applyCandidatePhone.trim())
                      if (applyResume.trim()) fd.append("resume", applyResume.trim())
                      fd.append("resumeFile", applyResumeFile)
                      if (applyCoverLetter.trim()) fd.append("coverLetter", applyCoverLetter.trim())
                      if (applyExperience.trim()) fd.append("experience", applyExperience.trim())
                      return runPublicRequest(`${PUBLIC_BASE}/applications`, {
                        method: "POST",
                        headers: {
                          Authorization: `Bearer ${applySecret.trim()}`,
                        },
                        body: fd,
                      })
                    }
                    const payload: Record<string, string> = {
                      jobId: applyJobId.trim(),
                      candidateName: applyCandidateName.trim(),
                      candidateEmail: applyCandidateEmail.trim(),
                    }
                    if (applyCandidatePhone.trim()) payload.candidatePhone = applyCandidatePhone.trim()
                    if (applyResume.trim()) payload.resume = applyResume.trim()
                    if (applyCoverLetter.trim()) payload.coverLetter = applyCoverLetter.trim()
                    if (applyExperience.trim()) payload.experience = applyExperience.trim()
                    return runPublicRequest(`${PUBLIC_BASE}/applications`, {
                      method: "POST",
                      headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${applySecret.trim()}`,
                      },
                      body: JSON.stringify(payload),
                    })
                  })
                }
              >
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Play className="mr-2 h-4 w-4" />}
                POST application
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {result && (
        <Card className={result.ok ? "border-green-500/40" : "border-destructive/50"}>
          <CardHeader className="pb-2">
            <CardTitle className="flex flex-wrap items-center gap-2 text-base">
              {result.ok ? "Response" : "Response"}
              {!result.ok && <AlertCircle className="h-4 w-4 text-destructive" />}
              <span className="text-muted-foreground font-mono text-sm font-normal">
                HTTP {result.status} {result.statusText}
              </span>
              <span className="text-muted-foreground text-xs">· {result.ms} ms</span>
            </CardTitle>
            {result.error && (
              <CardDescription className="font-mono text-destructive">{result.error}</CardDescription>
            )}
          </CardHeader>
          <CardContent>
            <pre className="max-h-[min(28rem,50vh)] overflow-auto rounded-lg border bg-muted/40 p-4 font-mono text-xs leading-relaxed">
              {fmt(result.body)}
            </pre>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
