"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { AlertCircle, ArrowLeft, Loader2, Play, Terminal } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"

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
  const [slug, setSlug] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<RunResult | null>(null)

  const [listingId, setListingId] = useState("")
  const [applySecret, setApplySecret] = useState("")
  const [applyBody, setApplyBody] = useState(
    '{\n  "jobId": "",\n  "candidateName": "API Test",\n  "candidateEmail": "api-test@example.com"\n}',
  )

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
              <ArrowLeft className="mr-2 h-4 w-4" /> Back to jobs
            </Button>
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">Public jobs API — test console</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Sends real requests through this app&apos;s BFF proxy to the tenant API. <code className="rounded bg-muted px-1 font-mono text-xs">X-Tenant-Slug</code> is injected for same-origin calls. Rate limits and recruitment rules apply.
          </p>
          {slug && (
            <p className="text-xs text-muted-foreground">
              Workspace slug (for your reference): <code className="rounded bg-muted px-1.5 py-0.5 font-mono">{slug}</code>
            </p>
          )}
        </div>
      </div>

      <Alert>
        <Terminal className="h-4 w-4" />
        <AlertTitle>Admin-only, audit use</AlertTitle>
        <AlertDescription>
          POST /applications performs real candidate submissions when the job exists and the apply secret is valid. Use a dedicated test job and email where possible.
        </AlertDescription>
      </Alert>

      <Tabs defaultValue="docs" className="space-y-4">
        <TabsList className="grid w-full grid-cols-2 gap-1 sm:grid-cols-4">
          <TabsTrigger value="docs">GET docs</TabsTrigger>
          <TabsTrigger value="listings">Listings</TabsTrigger>
          <TabsTrigger value="detail">Job detail</TabsTrigger>
          <TabsTrigger value="apply">Apply (POST)</TabsTrigger>
        </TabsList>

        <TabsContent value="docs">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Integration catalog</CardTitle>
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
              <CardTitle className="text-base">Published listings</CardTitle>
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
              <CardTitle className="text-base">Single listing</CardTitle>
              <CardDescription>
                <code className="text-xs">GET {PUBLIC_BASE}/listings/&#123;jobId&#125;</code>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="job-id">Job UUID</Label>
                <Input
                  id="job-id"
                  placeholder="00000000-0000-0000-0000-000000000000"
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
              <CardTitle className="text-base">Submit application</CardTitle>
              <CardDescription>
                <code className="text-xs">POST {PUBLIC_BASE}/applications</code> — requires integration apply secret (Bearer).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="apply-secret">Apply secret</Label>
                <Input
                  id="apply-secret"
                  type="password"
                  autoComplete="off"
                  placeholder="Paste rotate secret from Jobs → Career website API"
                  value={applySecret}
                  onChange={(e) => setApplySecret(e.target.value)}
                  className="font-mono text-sm"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="apply-json">JSON body</Label>
                <Textarea
                  id="apply-json"
                  rows={10}
                  className="font-mono text-xs"
                  value={applyBody}
                  onChange={(e) => setApplyBody(e.target.value)}
                />
              </div>
              <Button
                type="button"
                disabled={loading || !applySecret.trim()}
                onClick={() =>
                  run(async () => {
                    let parsed: Record<string, unknown>
                    try {
                      parsed = JSON.parse(applyBody) as Record<string, unknown>
                    } catch {
                      return {
                        ok: false,
                        status: 0,
                        statusText: "Invalid JSON",
                        ms: 0,
                        body: { message: "Fix the JSON body before sending." },
                      }
                    }
                    return runPublicRequest(`${PUBLIC_BASE}/applications`, {
                      method: "POST",
                      headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${applySecret.trim()}`,
                      },
                      body: JSON.stringify(parsed),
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
