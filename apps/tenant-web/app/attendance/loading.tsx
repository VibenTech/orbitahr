import { RefreshCw } from "lucide-react"

export default function Loading() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <div className="flex flex-col items-center gap-2 text-muted-foreground">
        <RefreshCw className="h-8 w-8 animate-spin" />
        <p className="text-sm">Loading attendance…</p>
      </div>
    </div>
  )
}
