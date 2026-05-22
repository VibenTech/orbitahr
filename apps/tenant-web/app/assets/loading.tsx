import { ListPageSkeleton } from "@/components/ui/skeletons"

export default function AssetsLoading() {
  return <ListPageSkeleton statCount={4} rows={6} cols={6} />
}
