"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpFromLine,
  BookOpen,
  Braces,
  ChevronRight,
  Copy,
  ExternalLink,
  Hash,
  ListTree,
  RefreshCw,
  Send,
  Link2,
  FileJson,
} from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Skeleton } from "@/components/ui/skeleton"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { useTenantFeatures } from "@/hooks/use-feature-flag"
import { cn } from "@/lib/utils"
import { useTranslation } from "react-i18next"
import i18n from "@/lib/i18n"

/** Mirrors `services/tenant-api/src/doc/publicJobsIntegration.ts` — API returns this inside `successResponse.data`. */
export interface PublicJobsIntegrationEndpoint {
  id: string
  method: string
  path: string
  summary: string
  authentication: string
  queryOrBodySchema: Record<string, string>
  successResponseShape: Record<string, string>
  /** Typical success status (200 or 201 for applications). Present on API payloads from tenant-api docs builder. */
  successStatusCode?: number
  /** Full example JSON envelope: { success, message, data } */
  sampleSuccessResponse?: Record<string, unknown>
  examples: {
    curl: string
    javascriptFetchListing: string
    javascriptFetchApply: string
  }
}

export interface PublicJobsIntegrationEnvelope {
  version: string
  title: string
  securityRecommendations: string[]
  authentication: {
    listJobsGet: string
    applyJobsPost: string
  }
  requiredHeaders: { name: string; description: string }[]
  rateLimits: { scope: string; limit: string; note: string }[]
  endpoints: PublicJobsIntegrationEndpoint[]
}

function isDocEnvelope(value: unknown): value is PublicJobsIntegrationEnvelope {
  if (value === null || typeof value !== "object") return false
  const v = value as Record<string, unknown>
  return typeof v.version === "string" && typeof v.title === "string" && Array.isArray(v.endpoints)
}

function pathParamNames(path: string): string[] {
  const re = /\{([^}]+)\}/g
  const names: string[] = []
  let m: RegExpExecArray | null
  while ((m = re.exec(path)) !== null) names.push(m[1])
  return names
}

type HeaderRow = { name: string; required: boolean; description: string }

function headersForEndpoint(
  ep: PublicJobsIntegrationEndpoint,
  globalHeaders: PublicJobsIntegrationEnvelope["requiredHeaders"],
): HeaderRow[] {
  const rows: HeaderRow[] = []
  const tenant = globalHeaders.find((h) => h.name.toLowerCase() === "x-tenant-slug")
  rows.push({
    name: "X-Tenant-Slug",
    required: true,
    description: tenant?.description ?? "Workspace slug used for tenant routing.",
  })

  const isApplicationsPost =
    ep.method === "POST" && (ep.path.includes("/applications") || ep.path.endsWith("/applications"))

  if (!isApplicationsPost && ep.method !== "POST") {
    return rows
  }

  if (ep.method === "POST") {
    const ct = globalHeaders.find((h) => h.name.toLowerCase() === "content-type")
    rows.push({
      name: "Content-Type",
      required: isApplicationsPost,
      description:
        ct?.description ??
        (isApplicationsPost ? "application/json" : "Typically application/json when sending a body."),
    })
  }

  if (isApplicationsPost) {
    rows.push({
      name: "Authorization",
      required: true,
      description:
        "Bearer <apply_secret> — value from Jobs → Career website integration (rotate immediately if leaked).",
    })
    rows.push({
      name: "X-Job-Board-Apply-Secret",
      required: false,
      description: "Optional substitute for Bearer: send the same secret string in this header.",
    })
  }

  return rows
}

function splitSchemaFields(ep: PublicJobsIntegrationEndpoint) {
  const pNames = pathParamNames(ep.path)
  const entries = Object.entries(ep.queryOrBodySchema)
  const pathFields = entries.filter(([key]) => pNames.includes(key))
  const rest = entries.filter(([key]) => !pNames.includes(key))
  const implicitPath = pNames
    .filter((name) => !pathFields.some(([k]) => k === name))
    .map<[string, string]>((name) => [name, ep.queryOrBodySchema[name] ?? "UUID in path"])
  const pathRows = [...implicitPath, ...pathFields]
  return { pathRows, bodyOrQueryRows: rest }
}

const SAMPLE_CLASS =
  "max-h-[min(28rem,55vh)] text-xs whitespace-pre-wrap rounded-lg border border-border bg-zinc-950 p-4 text-zinc-100 overflow-x-auto shadow-inner dark:border-zinc-800"

const HTTP_STATUS_ROWS = [
  {
    code: "200",
    meaning:
      'OK — JSON uses { success: true, message?, data }; the table below maps the usual data payload.',
  },
  { code: "400", meaning: "Validation error — malformed UUID, JSON, or missing required fields." },
  { code: "401", meaning: "Apply secret missing or invalid (POST /applications only)." },
  { code: "404", meaning: "Job not found or not publicly listed." },
  { code: "429", meaning: "Rate limited — honour Retry-After when the API sends it." },
] as const

function MethodBadge({ method }: { method: string }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "shrink-0 font-mono text-xs tabular-nums",
        method === "GET" && "border-sky-500/50 bg-sky-500/10 text-sky-800 dark:text-sky-200",
        method === "POST" && "border-amber-500/50 bg-amber-500/10 text-amber-900 dark:text-amber-100",
      )}
    >
      {method}
    </Badge>
  )
}

function SectionLabel({ icon: Icon, children }: { icon: typeof Link2; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
      {children}
    </div>
  )
}

type Column = { key: string; label: string; className?: string }

function DataTable({ columns, rows, empty }: { columns: Column[]; rows: Record<string, unknown>[]; empty?: string }) {
  if (rows.length === 0 && empty) {
    return <p className="text-sm italic text-muted-foreground">{empty}</p>
  }
  if (rows.length === 0) return null
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm ring-1 ring-border/60">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/70">
            {columns.map((c) => (
              <th key={c.key} className={cn("px-3 py-3 font-semibold tracking-tight text-muted-foreground", c.className)}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="bg-card">
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-border/70 last:border-0">
              {columns.map((c) => (
                <td key={c.key} className={cn("px-3 py-3 align-top [&_code]:tabular-nums", c.className)}>
                  {row[c.key] as React.ReactNode}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

async function clipboardCopy(label: string, text: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(`${label} copied`)
  } catch {
    toast.error(i18n.t("jobs.api.docs.copy_failed"))
  }
}

function RequestLineBar({ ep }: { ep: PublicJobsIntegrationEndpoint }) {
  const line = `${ep.method} ${ep.path}`
  return (
    <div className="flex items-stretch overflow-hidden rounded-xl border border-border bg-muted/30 ring-1 ring-border/70">
      <div className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 font-mono text-sm">
        <MethodBadge method={ep.method} />
        <span className="truncate text-foreground" title={ep.path}>
          {ep.path}
        </span>
      </div>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="shrink-0 rounded-none border-l px-4"
        onClick={() => clipboardCopy("HTTP line", line)}
      >
        <Copy className="h-4 w-4" aria-hidden />
        <span className="hidden sm:inline">Copy</span>
      </Button>
    </div>
  )
}

function ExampleTabs({ endpoint }: { endpoint: PublicJobsIntegrationEndpoint }) {
  const { curl, javascriptFetchListing, javascriptFetchApply } = endpoint.examples
  const hasApply = javascriptFetchApply.trim().length > 0 && javascriptFetchApply !== "// N/A for docs endpoint"
  const hasListJs = javascriptFetchListing.trim().length > 0
  const hasCurl = curl.trim().length > 0

  const tabCount = [hasCurl, hasListJs, hasApply].filter(Boolean).length
  const firstTab = hasCurl ? "curl" : hasListJs ? "listing" : "apply"

  if (tabCount <= 1) {
    const code = hasCurl ? curl : hasListJs ? javascriptFetchListing : javascriptFetchApply
    if (!code.trim()) return null
    return (
      <div className="space-y-3">
        <div className="flex justify-end">
          <Button type="button" variant="outline" size="sm" onClick={() => clipboardCopy("Snippet", code)}>
            <Copy className="h-3.5 w-3.5 mr-1.5" /> Copy snippet
          </Button>
        </div>
        <pre className={SAMPLE_CLASS}>{code}</pre>
      </div>
    )
  }

  return (
    <Tabs defaultValue={firstTab} className="w-full">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <TabsList className="h-auto flex-wrap rounded-lg bg-muted/80 p-1">
          {hasCurl && (
            <TabsTrigger value="curl" className="rounded-md text-xs data-[state=active]:shadow-sm">
              curl
            </TabsTrigger>
          )}
          {hasListJs && (
            <TabsTrigger value="listing" className="rounded-md text-xs data-[state=active]:shadow-sm">
              fetch (reads)
            </TabsTrigger>
          )}
          {hasApply && (
            <TabsTrigger value="apply" className="rounded-md text-xs data-[state=active]:shadow-sm">
              fetch (apply)
            </TabsTrigger>
          )}
        </TabsList>
      </div>
      {hasCurl && (
        <TabsContent value="curl" className="mt-0 space-y-3">
          <div className="flex justify-end">
            <Button type="button" variant="outline" size="sm" onClick={() => clipboardCopy("curl", curl)}>
              <Copy className="h-3.5 w-3.5 mr-1.5" /> Copy
            </Button>
          </div>
          <pre className={SAMPLE_CLASS}>{curl}</pre>
        </TabsContent>
      )}
      {hasListJs && (
        <TabsContent value="listing" className="mt-0 space-y-3">
          <div className="flex justify-end">
            <Button type="button" variant="outline" size="sm" onClick={() => clipboardCopy("fetch snippet", javascriptFetchListing)}>
              <Copy className="h-3.5 w-3.5 mr-1.5" /> Copy
            </Button>
          </div>
          <pre className={SAMPLE_CLASS}>{javascriptFetchListing}</pre>
        </TabsContent>
      )}
      {hasApply && (
        <TabsContent value="apply" className="mt-0 space-y-3">
          <div className="flex justify-end">
            <Button type="button" variant="outline" size="sm" onClick={() => clipboardCopy("fetch POST", javascriptFetchApply)}>
              <Copy className="h-3.5 w-3.5 mr-1.5" /> Copy
            </Button>
          </div>
          <pre className={SAMPLE_CLASS}>{javascriptFetchApply}</pre>
        </TabsContent>
      )}
    </Tabs>
  )
}

function EndpointCard({ ep, doc }: { key?: React.Key; ep: PublicJobsIntegrationEndpoint; doc: PublicJobsIntegrationEnvelope }) {
  const headerRows = headersForEndpoint(ep, doc.requiredHeaders)
  const { pathRows, bodyOrQueryRows } = splitSchemaFields(ep)
  const showPathTable = pathRows.length > 0
  const showBody = ep.method === "POST" && bodyOrQueryRows.length > 0
  const showQuery = ep.method === "GET" && bodyOrQueryRows.length > 0

  const responseFieldRows = Object.entries(ep.successResponseShape).map(([field, desc]) => ({
    field: <code className="break-all rounded-md bg-muted px-2 py-0.5 font-mono text-xs ring-1 ring-border/80">{field}</code>,
    description: <span className="text-muted-foreground">{desc}</span>,
  }))

  const headerTableRows = headerRows.map((h) => ({
    name: <code className="font-mono text-[13px] text-foreground">{h.name}</code>,
    required: h.required ? (
      <Badge className="pointer-events-none text-[10px] font-semibold uppercase">Yes</Badge>
    ) : (
      <Badge variant="secondary" className="pointer-events-none text-[10px] font-medium">
        Optional
      </Badge>
    ),
    description: <span className="leading-relaxed text-muted-foreground">{h.description}</span>,
  }))

  return (
    <Card id={`endpoint-${ep.id}`} className="scroll-mt-24 overflow-hidden shadow-md ring-1 ring-border/60">
      <CardHeader className="space-y-3 border-b border-border/80 bg-gradient-to-br from-muted/40 to-transparent pb-5">
        <div className="flex flex-wrap items-center gap-2">
          <MethodBadge method={ep.method} />
          <code className="break-all rounded-lg bg-background px-3 py-1 font-mono text-[13px] ring-1 ring-border">{ep.path}</code>
        </div>
        <div>
          <CardTitle className="text-lg font-semibold leading-snug">{ep.summary}</CardTitle>
          <CardDescription className="mt-2 text-sm leading-relaxed text-muted-foreground">
            <span className="font-medium text-foreground">Access: </span>
            {ep.authentication}
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className="space-y-10 pt-8">
        <div className="space-y-4">
          <SectionLabel icon={Link2}>Request line</SectionLabel>
          <RequestLineBar ep={ep} />
          <p className="text-xs leading-relaxed text-muted-foreground">
            Prefix with your public careers API origin (see curl samples). Paths live under{" "}
            <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">/api/public/jobs/v1</code>.
          </p>
        </div>

        <Separator />

        <div className="space-y-4">
          <SectionLabel icon={ArrowDownToLine}>Request headers</SectionLabel>
          <DataTable
            columns={[
              { key: "name", label: "Header", className: "w-[230px]" },
              { key: "required", label: "Required", className: "w-[110px]" },
              { key: "description", label: "Description" },
            ]}
            rows={headerTableRows}
          />
        </div>

        {(showPathTable || showBody || showQuery) && (
          <>
            <Separator />
            <div className="space-y-10">
              {showPathTable && (
                <div className="space-y-4">
                  <SectionLabel icon={ChevronRight}>Path parameters</SectionLabel>
                  <DataTable
                    columns={[
                      { key: "name", label: "Name", className: "font-mono text-[13px] w-[28%]" },
                      { key: "description", label: "Description / format" },
                    ]}
                    rows={pathRows.map(([name, desc]) => ({
                      name: <code className="font-mono text-[13px]">{name}</code>,
                      description: <span className="text-muted-foreground">{desc}</span>,
                    }))}
                  />
                </div>
              )}
              {showQuery && (
                <div className="space-y-4">
                  <SectionLabel icon={ListTree}>Query parameters</SectionLabel>
                  <DataTable
                    columns={[
                      { key: "field", label: "Field", className: "font-mono w-[28%]" },
                      { key: "description", label: "Description" },
                    ]}
                    rows={bodyOrQueryRows.map(([field, description]) => ({
                      field: <code className="font-mono text-[13px]">{field}</code>,
                      description: <span className="text-muted-foreground">{description}</span>,
                    }))}
                    empty="No query parameters for this route."
                  />
                </div>
              )}
              {showBody && (
                <div className="space-y-4">
                  <SectionLabel icon={FileJson}>JSON body</SectionLabel>
                  <DataTable
                    columns={[
                      { key: "field", label: "Field", className: "font-mono w-[28%]" },
                      { key: "description", label: "Type / constraints" },
                    ]}
                    rows={bodyOrQueryRows.map(([field, description]) => ({
                      field: <code className="font-mono text-[13px]">{field}</code>,
                      description: <span className="text-muted-foreground">{description}</span>,
                    }))}
                    empty="No documented body fields."
                  />
                </div>
              )}
            </div>
          </>
        )}

        <Separator />

        <div className="space-y-4">
          <SectionLabel icon={ArrowUpFromLine}>Response body</SectionLabel>
          <p className="text-sm leading-relaxed text-muted-foreground">
            JSON responses share an envelope:{" "}
            <code className="whitespace-nowrap rounded-md bg-muted px-2 py-0.5 font-mono text-xs ring-1 ring-border/80">
              {"{ success, message?, data }"}
            </code>
            . The rows below explain the usual <span className="font-medium text-foreground">data</span> object for successes.
          </p>
          <DataTable
            columns={[
              { key: "field", label: "Field / key", className: "w-[42%]" },
              { key: "description", label: "Meaning" },
            ]}
            rows={responseFieldRows}
          />
        </div>

        {typeof ep.successStatusCode === "number" &&
          ep.sampleSuccessResponse &&
          Object.keys(ep.sampleSuccessResponse).length > 0 && (
            <>
              <Separator />
              <div className="space-y-4">
                <SectionLabel icon={FileJson}>Example success response body</SectionLabel>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Full JSON matching a successful API call (<code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">success</code>,{" "}
                  <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">message</code>, <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">data</code>
                  ). For <code className="rounded bg-muted px-1 text-xs">GET /api/public/jobs/v1</code>, the sample <code className="rounded bg-muted px-1 text-xs">data</code> payload is abbreviated;
                  fetch the endpoint for complete nested definitions.
                </p>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Badge variant="secondary" className="font-mono text-xs tabular-nums">
                    HTTP {ep.successStatusCode}
                  </Badge>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      clipboardCopy(
                        "Sample response JSON",
                        JSON.stringify(ep.sampleSuccessResponse, null, 2),
                      )
                    }
                  >
                    <Copy className="mr-2 h-3.5 w-3.5" /> Copy sample JSON
                  </Button>
                </div>
                <pre className={SAMPLE_CLASS}>{JSON.stringify(ep.sampleSuccessResponse, null, 2)}</pre>
              </div>
            </>
          )}

        <Separator />

        <div className="space-y-4">
          <SectionLabel icon={Hash}>HTTP status codes</SectionLabel>
          <DataTable
            columns={[
              { key: "code", label: "Code", className: "w-[88px] font-mono" },
              { key: "meaning", label: "Typical cause" },
            ]}
            rows={HTTP_STATUS_ROWS.map((r) => ({
              code: <span className="font-mono text-sm font-semibold">{r.code}</span>,
              meaning: <span className="text-muted-foreground">{r.meaning}</span>,
            }))}
          />
        </div>

        <Separator />

        <div className="space-y-4">
          <SectionLabel icon={Braces}>Examples</SectionLabel>
          <ExampleTabs endpoint={ep} />
        </div>
      </CardContent>
    </Card>
  )
}

export function PublicJobsApiDocsView() {
  const { t } = useTranslation()
  const user = useUser()
  const { features, isLoaded } = useTenantFeatures()
  const [doc, setDoc] = useState<PublicJobsIntegrationEnvelope | null>(null)
  const [loadState, setLoadState] = useState<"idle" | "loading" | "error">("idle")
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const hasPermission = useHasPermission()
  const recruitingEnabled = features.includes("recruitment")
  const allowed = hasPermission("jobs:manage")

  const load = useCallback(async () => {
    setLoadState("loading")
    setErrorMessage(null)
    try {
      const res = await fetch("/api/public/jobs/v1", { credentials: "same-origin" })
      const json: unknown = await res.json().catch(() => null)
      if (!res.ok) {
        const msg =
          typeof json === "object" && json !== null && "message" in json && typeof (json as { message: unknown }).message === "string"
            ? (json as { message: string }).message
            : res.status === 429
              ? "Rate limited. Wait a moment and try again."
              : `Request failed (${res.status})`
        setErrorMessage(msg)
        setLoadState("error")
        return
      }
      if (
        typeof json === "object" &&
        json !== null &&
        "success" in json &&
        (json as { success: boolean }).success &&
        "data" in json &&
        isDocEnvelope((json as { data: unknown }).data)
      ) {
        setDoc((json as { data: PublicJobsIntegrationEnvelope }).data)
        setLoadState("idle")
        return
      }
      setErrorMessage("Unexpected response from the documentation endpoint.")
      setLoadState("error")
    } catch {
      setErrorMessage("Could not load documentation.")
      setLoadState("error")
    }
  }, [])

  useEffect(() => {
    if (!isLoaded || !allowed || !recruitingEnabled) return
    void load()
  }, [isLoaded, allowed, recruitingEnabled, load])

  if (!isLoaded) {
    return (
      <div className="space-y-4 py-2">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-4 w-full max-w-md" />
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }

  if (!allowed) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t("jobs.api.docs.title")}</CardTitle>
          <CardDescription>{t("jobs.api.docs.access_denied")}</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  if (!recruitingEnabled) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t("jobs.api.docs.title")}</CardTitle>
          <CardDescription>
            {t("jobs.api.docs.recruitment_required")}
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  if (loadState === "loading" && !doc) {
    return (
      <div className="space-y-4 py-2">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-4 w-full max-w-md" />
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }

  if (loadState === "error" && !doc) {
    return (
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="text-lg">{t("jobs.api.docs.load_failed")}</CardTitle>
          <CardDescription>{errorMessage}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button type="button" onClick={() => void load()}>
            <RefreshCw className="mr-2 h-4 w-4" /> {t("jobs.api.docs.try_again")}
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (!doc) return null

  return (
    <div className="w-full min-w-0 space-y-10 pb-12">
      <div className="space-y-4">
        <Link href="/jobs">
          <Button variant="ghost" size="sm" className="-ml-3 h-auto py-1 text-muted-foreground">
            <ArrowLeft className="mr-2 h-4 w-4" /> {t("jobs.api.docs.back")}
          </Button>
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <BookOpen className="h-8 w-8 text-primary" />
              <h1 className="text-3xl font-semibold tracking-tight">{doc.title}</h1>
              <Badge variant="secondary" className="font-mono text-xs">
                v{doc.version}
              </Badge>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Human-readable reference generated from{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">GET /api/public/jobs/v1</code> for this workspace (URLs and
              tenant slug are already resolved in the examples).
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button type="button" variant="outline" size="sm" onClick={() => void load()} disabled={loadState === "loading"}>
                <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", loadState === "loading" && "animate-spin")} />
                {t("jobs.api.docs.refresh_doc")}
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href="/api/public/jobs/v1" target="_blank" rel="noreferrer">
                  <ExternalLink className="mr-1.5 h-3.5 w-3.5" /> Raw JSON
                </Link>
              </Button>
            </div>
          </div>
        </div>

        <nav aria-label="Jump to endpoint" className="rounded-xl border border-dashed border-border/80 bg-muted/20 px-4 py-3">
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Jump to endpoint</p>
          <div className="flex flex-wrap gap-2">
            {doc.endpoints.map((ep) => (
              <Button key={ep.id} variant="secondary" size="sm" className="h-8 rounded-full font-normal" asChild>
                <a href={`#endpoint-${ep.id}`}>
                  <span className="font-mono text-xs">{ep.method}</span>
                  <span className="mx-1.5 text-muted-foreground">·</span>
                  <span className="max-w-[14rem] truncate text-xs">{ep.path.replace(/^\/api\/public\/jobs\/v1/, "") || "/"}</span>
                </a>
              </Button>
            ))}
          </div>
        </nav>
      </div>

      <div className="grid gap-10 lg:grid-cols-[1fr_minmax(200px,280px)] lg:items-start">
        <div className="space-y-10 lg:col-start-1">
          <Card id="workspace-reference" className="scroll-mt-24 ring-1 ring-border/70">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Send className="h-4 w-4 shrink-0" />
                Workspace-wide reference
              </CardTitle>
              <CardDescription>Policies that apply before calling any endpoint</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Security</h3>
                <ul className="space-y-2 text-sm leading-relaxed text-muted-foreground">
                  {doc.securityRecommendations.map((line) => (
                    <li key={line} className="flex gap-2">
                      <span className="mt-2 block h-1 w-1 shrink-0 rounded-full bg-primary/70" aria-hidden />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Separator />
              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Auth model</h3>
                  <div className="space-y-3 text-sm text-muted-foreground">
                    <p>
                      <span className="font-medium text-foreground">GET endpoints — </span>
                      {doc.authentication.listJobsGet}
                    </p>
                    <p>
                      <span className="font-medium text-foreground">POST /applications — </span>
                      {doc.authentication.applyJobsPost}
                    </p>
                  </div>
                </div>
                <div>
                  <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Global headers</h3>
                  <DataTable
                    columns={[
                      { key: "name", label: "Header", className: "w-[40%]" },
                      { key: "description", label: "When to send" },
                    ]}
                    rows={doc.requiredHeaders.map((h) => ({
                      name: <code className="font-mono text-xs">{h.name}</code>,
                      description: <span className="text-muted-foreground">{h.description}</span>,
                    }))}
                  />
                </div>
              </div>
              <Separator />
              <div>
                <h3 className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Rate limiting
                  <Badge variant="outline" className="text-[10px] font-normal">
                    per IP + workspace
                  </Badge>
                </h3>
                <DataTable
                  columns={[
                    { key: "scope", label: "Routes", className: "w-[42%] font-mono text-xs" },
                    { key: "limit", label: "Budget" },
                    { key: "note", label: "Notes" },
                  ]}
                  rows={doc.rateLimits.map((row) => ({
                    scope: <span>{row.scope}</span>,
                    limit: <span className="font-medium text-foreground">{row.limit}</span>,
                    note: <span className="text-muted-foreground">{row.note}</span>,
                  }))}
                />
              </div>
            </CardContent>
          </Card>

          <div className="space-y-6">
            <h2 className="text-xl font-semibold tracking-tight">Endpoints</h2>
            {doc.endpoints.map((ep) => (
              <EndpointCard key={ep.id} ep={ep} doc={doc} />
            ))}
          </div>
        </div>

        <aside className="hidden lg:col-start-2 lg:block">
          <div className="sticky top-24 space-y-3 rounded-xl border border-border bg-card/95 p-4 shadow-sm ring-1 ring-border/60 backdrop-blur-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">On this page</p>
            <ul className="space-y-1 text-sm">
              <li>
                <a
                  href="#workspace-reference"
                  className="block rounded-md px-2 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  Policies &amp; limits
                </a>
              </li>
              {doc.endpoints.map((ep) => (
                <li key={`toc-${ep.id}`}>
                  <a
                    href={`#endpoint-${ep.id}`}
                    className="flex flex-col gap-0.5 rounded-md px-2 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground sm:flex-row sm:items-baseline sm:gap-2"
                  >
                    <span className="shrink-0 font-mono text-xs text-foreground">{ep.method}</span>
                    <span className="line-clamp-2 text-xs sm:text-sm">{ep.summary}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  )
}
