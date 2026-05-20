"use client"

import { Loader2 } from "lucide-react"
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
    <Loader2
      aria-hidden="true"
      className={cn(
        "animate-spin shrink-0 text-primary",
        showText ? "mx-auto h-8 w-8" : "h-8 w-8",
        className,
      )}
    />
  )

  const statusProps = {
    role: "status" as const,
    "aria-live": "polite" as const,
    "aria-label": "Loading",
  }

  if (showText) {
    return (
      <div {...statusProps} className="flex flex-col items-center justify-center gap-2 py-8">
        {icon}
        <span className={textClassName}>WorkSyncPro</span>
      </div>
    )
  }

  return (
    <div {...statusProps} className="inline-flex shrink-0 items-center justify-center">
      {icon}
    </div>
  )
}

export default BrandSpinner
