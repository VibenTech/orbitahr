"use client"

import { Button } from "@/components/ui/button"
import { AlertTriangle, RefreshCw } from "lucide-react"
import { useTranslation } from "react-i18next"

export default function SectionError({ error, reset }: { error: Error; reset: () => void }) {
  const { t } = useTranslation("attendance")

  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 p-8 text-center">
      <AlertTriangle className="h-8 w-8 text-destructive" />
      <p className="font-medium text-sm">{t("section_failed")}</p>
      <p className="text-xs text-muted-foreground max-w-xs">
        {error.message || t("unexpected_error")}
      </p>
      <Button onClick={reset} variant="outline" size="sm">
        <RefreshCw className="mr-2 h-3.5 w-3.5" />
        {t("common.retry", { ns: "translation" })}
      </Button>
    </div>
  )
}
