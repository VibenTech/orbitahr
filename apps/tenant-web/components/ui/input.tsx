import * as React from "react"

import { cn } from "@/lib/utils"

/** Native input types that expose a browser picker (date, time, etc.) */
const PICKER_INPUT_TYPES = new Set([
  "date",
  "time",
  "datetime-local",
  "month",
  "week",
])

function openNativePicker(el: HTMLInputElement) {
  if (el.disabled || el.readOnly) return
  try {
    if (typeof el.showPicker === "function") {
      el.showPicker()
    }
  } catch {
    // showPicker can throw if not supported or not allowed in this context
  }
}

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, inputMode, onClick, onMouseDown, ...props }, ref) => {
    const isPickerInput = type != null && PICKER_INPUT_TYPES.has(type)
    // Numeric fields default to the mobile decimal keypad; callers can override
    // (e.g. inputMode="numeric" for integer-only counts).
    const resolvedInputMode = inputMode ?? (type === "number" ? "decimal" : undefined)

    const handlePickerActivate = (el: HTMLInputElement) => {
      if (isPickerInput) openNativePicker(el)
    }

    return (
      <input
        ref={ref}
        type={type}
        inputMode={resolvedInputMode}
        data-slot="input"
        className={cn(
          "file:text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground border-border bg-background text-foreground flex h-9 w-full min-w-0 rounded-md border px-3 py-1 text-base shadow-xs transition-[color,box-shadow,background-color,border-color] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#93C5FD] focus-visible:ring-offset-2",
          "aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
          isPickerInput && "cursor-pointer relative",
          className
        )}
        {...props}
        onMouseDown={(e) => {
          if (e.button === 0) handlePickerActivate(e.currentTarget)
          onMouseDown?.(e)
        }}
        onClick={(e) => {
          handlePickerActivate(e.currentTarget)
          onClick?.(e)
        }}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }
