import { ListPageSkeleton } from "@/components/ui/skeletons"

export default function Loading() {
  return <ListPageSkeleton statCount={4} rows={6} cols={5} />
}
