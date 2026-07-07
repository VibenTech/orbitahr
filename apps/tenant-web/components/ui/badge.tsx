import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-full border px-2.5 py-0.5 text-xs font-semibold w-fit whitespace-nowrap shrink-0 gap-1.5 transition-colors overflow-hidden",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground [a&]:hover:bg-primary/90",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground [a&]:hover:bg-secondary/80",
        destructive:
          "border-transparent bg-tint-red-bg text-tint-red-text [a&]:hover:opacity-90",
        success:
          "border-transparent bg-tint-emerald-bg text-tint-emerald-text [a&]:hover:opacity-90",
        warning:
          "border-transparent bg-tint-amber-bg text-tint-amber-text [a&]:hover:opacity-90",
        info:
          "border-transparent bg-tint-blue-bg text-tint-blue-text [a&]:hover:opacity-90",
        outline:
          "text-foreground border-border [a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

interface BadgeProps
  extends React.ComponentProps<"span">,
    VariantProps<typeof badgeVariants> {
  asChild?: boolean
  showDot?: boolean
}

function Badge({
  className,
  variant,
  asChild = false,
  showDot = true,
  ...props
}: BadgeProps) {
  const Comp = asChild ? Slot : "span"

  const isStatus = variant && ["destructive", "success", "warning", "info"].includes(variant)
  const hasDot = showDot && isStatus

  const dotColorClass = {
    destructive: "bg-tint-red-text",
    success: "bg-tint-emerald-text",
    warning: "bg-tint-amber-text",
    info: "bg-tint-blue-text",
  }[variant as string] || "bg-foreground"

  return (
    <Comp
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    >
      {hasDot && (
        <span
          data-slot="badge-dot"
          className={cn("h-1.5 w-1.5 rounded-full shrink-0", dotColorClass)}
        />
      )}
      {props.children}
    </Comp>
  )
}

export { Badge, badgeVariants }
export type { BadgeProps }
