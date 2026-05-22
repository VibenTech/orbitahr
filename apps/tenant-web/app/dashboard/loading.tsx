import { PageHeaderSkeleton, StatCardsSkeleton, CardGridSkeleton } from "@/components/ui/skeletons"

export default function Loading() {
  return (
    <div className="space-y-6 py-2">
      <PageHeaderSkeleton />
      <StatCardsSkeleton count={4} />
      <CardGridSkeleton count={3} className="grid gap-4 lg:grid-cols-3" />
    </div>
  )
}
