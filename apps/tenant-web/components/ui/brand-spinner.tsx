"use client"

import { RefreshCw } from "lucide-react"
import { cn } from "@/lib/utils"

interface BrandSpinnerProps {
  className?: string
  showText?: boolean
  textClassName?: string
}

export function BrandSpinner({
  className,
  showText = false,
  textClassName = "font-serif text-xl font-semibold tracking-tight text-foreground",
}: BrandSpinnerProps) {
  const icon = (
    <RefreshCw
      className={cn(
        "animate-spin shrink-0",
        showText ? "mx-auto h-8 w-8 text-primary" : "h-8 w-8 text-inherit",
        className,
      )}
    />
  )

  if (showText) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-8">
        {icon}
        <span className={textClassName}>WorkSyncPro</span>
      </div>
    )
  }

  return icon
}

export default BrandSpinner
