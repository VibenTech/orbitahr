import { Skeleton } from "@/components/ui/skeleton"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { cn } from "@/lib/utils"

/**
 * Reusable skeleton building blocks.
 *
 * Use these in place of a centered <BrandSpinner /> for page/section data-loading
 * states so the loading UI mirrors the real content shape. Keep in-button submit
 * spinners (Loader2/RefreshCw) as-is — a button is not a skeleton.
 */

/** Page title + subtitle, optionally with a trailing action button placeholder. */
export function PageHeaderSkeleton({ withAction = true }: { withAction?: boolean }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>
      {withAction && <Skeleton className="h-9 w-32" />}
    </div>
  )
}

/** Row of summary/stat cards. */
export function StatCardsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i}>
          <CardContent className="p-4 space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-16" />
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

/** Grid of content cards. */
export function CardGridSkeleton({
  count = 6,
  className = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3",
}: {
  count?: number
  className?: string
}) {
  return (
    <div className={className}>
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i}>
          <CardHeader className="space-y-2">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </CardHeader>
          <CardContent className="space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-3/4" />
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

/** Tabular placeholder with a header row and body rows. */
export function TableSkeleton({
  rows = 6,
  cols = 5,
  className,
}: {
  rows?: number
  cols?: number
  className?: string
}) {
  return (
    <div className={cn("space-y-3 p-4", className)}>
      {/* header row */}
      <div className="flex gap-4 pb-1">
        {Array.from({ length: cols }).map((_, c) => (
          <Skeleton key={c} className="h-4 flex-1" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-4">
          {Array.from({ length: cols }).map((_, c) => (
            <Skeleton key={c} className="h-8 flex-1" />
          ))}
        </div>
      ))}
    </div>
  )
}

/** Vertical list of rows (avatar + two text lines). */
export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-lg border border-border p-3">
          <Skeleton className="h-10 w-10 rounded-full shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-8 w-20" />
        </div>
      ))}
    </div>
  )
}

/** Form field placeholders (label + input). */
export function FormSkeleton({ fields = 5 }: { fields?: number }) {
  return (
    <div className="space-y-5">
      {Array.from({ length: fields }).map((_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-10 w-full" />
        </div>
      ))}
    </div>
  )
}

/**
 * A whole-page loading placeholder: header, optional stat cards, and a table card.
 * A sensible default for list pages that previously rendered a centered spinner.
 */
export function ListPageSkeleton({
  stats = true,
  statCount = 4,
  rows = 6,
  cols = 5,
}: {
  stats?: boolean
  statCount?: number
  rows?: number
  cols?: number
}) {
  return (
    <div className="space-y-6">
      <PageHeaderSkeleton />
      {stats && <StatCardsSkeleton count={statCount} />}
      <Card>
        <CardContent className="p-0">
          <TableSkeleton rows={rows} cols={cols} />
        </CardContent>
      </Card>
    </div>
  )
}

/** Dashboard placeholder: header, stat cards, and a content card grid. */
export function DashboardSkeleton() {
  return (
    <div className="space-y-6 py-2">
      <PageHeaderSkeleton />
      <StatCardsSkeleton count={4} />
      <CardGridSkeleton count={3} className="grid gap-4 lg:grid-cols-3" />
    </div>
  )
}

/** Chat message stream placeholder — alternating incoming/outgoing bubbles. */
export function ChatMessagesSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: rows }).map((_, i) => {
        const mine = i % 3 === 0
        return (
          <div key={i} className={cn("flex items-end gap-2", mine && "flex-row-reverse")}>
            {!mine && <Skeleton className="h-8 w-8 rounded-full shrink-0" />}
            <div className="space-y-1.5">
              <Skeleton className={cn("h-10 rounded-2xl", mine ? "w-48" : "w-56")} />
              <Skeleton className={cn("h-3 w-16", mine && "ml-auto")} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** Detail-page placeholder: header card + two-column content blocks. */
export function DetailPageSkeleton() {
  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-5">
            <Skeleton className="h-20 w-20 rounded-full shrink-0" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-64" />
              <Skeleton className="h-5 w-24" />
            </div>
          </div>
        </CardContent>
      </Card>
      <div className="grid gap-6 md:grid-cols-2">
        {[0, 1].map((i) => (
          <Card key={i}>
            <CardHeader className="space-y-2">
              <Skeleton className="h-5 w-40" />
            </CardHeader>
            <CardContent className="space-y-3">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-2/3" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
