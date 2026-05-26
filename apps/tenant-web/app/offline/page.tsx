"use client"

import { WifiOff, RefreshCw, ClipboardCheck } from "lucide-react"
import Link from "next/link"
import { useTranslation } from "react-i18next"

export default function OfflinePage() {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 p-8 text-center bg-background">
      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-muted">
        <WifiOff className="h-10 w-10 text-muted-foreground" />
      </div>

      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">{t("public.offline.title")}</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          {t("public.offline.description")}
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          onClick={() => window.location.reload()}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <RefreshCw className="h-4 w-4" />
          {t("public.offline.try_again")}
        </button>
        <Link
          href="/attendance/check-in"
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-background px-5 py-2.5 text-sm font-medium text-foreground hover:bg-muted transition-colors"
        >
          <ClipboardCheck className="h-4 w-4" />
          {t("public.offline.checkin_page")}
        </Link>
      </div>

      <p className="text-xs text-muted-foreground">
        {t("public.offline.footer")}
      </p>
    </div>
  )
}
