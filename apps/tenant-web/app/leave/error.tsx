"use client"
import { Button } from "@/components/ui/button"
import { AlertTriangle, RefreshCw } from "lucide-react"
export default function SectionError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 p-8 text-center">
      <AlertTriangle className="h-8 w-8 text-destructive" />
      <p className="font-medium text-sm">Failed to load this section</p>
      <p className="text-xs text-muted-foreground max-w-xs">{error.message || "An unexpected error occurred."}</p>
      <Button onClick={reset} variant="outline" size="sm"><RefreshCw className="mr-2 h-3.5 w-3.5" />Retry</Button>
    </div>
  )
}
