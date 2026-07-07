import * as React from "react"
import { cn } from "@/lib/utils"

interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string
  description: string
  icon?: React.ReactNode
  primaryAction?: {
    label: string
    onClick?: () => void
  }
  secondaryAction?: {
    label: string
    onClick?: () => void
  }
  linkAction?: {
    label: string
    onClick?: () => void
  }
}

export function EmptyState({
  className,
  title,
  description,
  icon,
  primaryAction,
  secondaryAction,
  linkAction,
  ...props
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center text-center p-8 bg-card border border-border rounded-xl max-w-lg mx-auto shadow-sm gap-4",
        className
      )}
      {...props}
    >
      <div className="w-[88px] h-[88px] rounded-full bg-radial from-[#EFF6FF] to-[#F8FAFC] flex items-center justify-center relative mb-2">
        {icon || (
          <svg width="38" height="38" viewBox="0 0 26 26" fill="none">
            <circle cx="13" cy="13" r="5" fill="#BFDBFE" />
            <ellipse
              cx="13"
              cy="13"
              rx="11"
              ry="4.5"
              stroke="#93C5FD"
              strokeWidth="1.4"
              transform="rotate(-24 13 13)"
            />
            <circle cx="22.5" cy="8.5" r="1.8" fill="#2563EB" />
          </svg>
        )}
      </div>

      <div className="space-y-2">
        <h3 className="text-base font-semibold text-foreground tracking-tight">{title}</h3>
        <p className="text-[13.5px] leading-relaxed text-muted-foreground max-w-xs">{description}</p>
      </div>

      {(primaryAction || secondaryAction) && (
        <div className="flex flex-wrap gap-2.5 justify-center mt-2">
          {primaryAction && (
            <button
              onClick={primaryAction.onClick}
              className="h-9 px-4 rounded-md bg-primary text-white font-semibold text-[13.5px] shadow-sm hover:bg-primary/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#93C5FD] focus-visible:ring-offset-2 transition-colors cursor-pointer"
            >
              {primaryAction.label}
            </button>
          )}
          {secondaryAction && (
            <button
              onClick={secondaryAction.onClick}
              className="h-9 px-4 rounded-md border border-border bg-card text-foreground font-medium text-[13.5px] hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#93C5FD] focus-visible:ring-offset-2 transition-colors cursor-pointer"
            >
              {secondaryAction.label}
            </button>
          )}
        </div>
      )}

      {linkAction && (
        <button
          onClick={linkAction.onClick}
          className="text-[12.5px] font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#93C5FD] rounded-sm px-1 cursor-pointer"
        >
          {linkAction.label}
        </button>
      )}
    </div>
  )
}
