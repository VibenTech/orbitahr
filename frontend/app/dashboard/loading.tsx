import { BrandSpinner } from "@/components/ui/brand-spinner"

export default function Loading() {
  return (
    <div className="flex items-center justify-center min-h-[400px]">
      <div className="text-center space-y-4">
        <BrandSpinner showText={true} />
        <p className="text-sm text-muted-foreground">Loading your dashboard...</p>
      </div>
    </div>
  )
}
