"use client"

import { RefreshCw } from "lucide-react"
import type React from "react"

interface BrandSpinnerProps {
  className?: string
  showText?: boolean
  textClassName?: string
}

export function BrandSpinner({ className = "h-8 w-8", showText = false, textClassName = "text-base font-bold tracking-tight text-[#1d1d3b]" }: BrandSpinnerProps) {
  return (
    <div className="flex items-center justify-center py-8">
    <div className="text-center space-y-2">
      <RefreshCw className="h-8 w-8 animate-spin mx-auto text-emerald-600 " />
      {showText && (
        <span className={textClassName}>WorkSyncPro</span>
      )}
    </div>
  </div>
  )
}

export default BrandSpinner


