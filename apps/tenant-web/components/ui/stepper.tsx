import * as React from "react"
import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

export interface Step {
  title: string
  description?: string
}

interface StepperProps extends React.HTMLAttributes<HTMLDivElement> {
  steps: Step[]
  currentStep: number // 0-indexed
}

export function Stepper({
  className,
  steps,
  currentStep,
  ...props
}: StepperProps) {
  return (
    <div
      className={cn("flex flex-col gap-0", className)}
      {...props}
    >
      {steps.map((step, idx) => {
        const isCompleted = idx < currentStep
        const isActive = idx === currentStep
        const isPending = idx > currentStep
        const isLast = idx === steps.length - 1

        return (
          <div key={idx} className="flex gap-4">
            <div className="flex flex-col items-center">
              {/* Badge / Circle */}
              {isCompleted ? (
                <div className="w-6 h-6 rounded-full bg-success text-white flex items-center justify-center shrink-0">
                  <Check className="h-3 w-3 stroke-[3]" />
                </div>
              ) : isActive ? (
                <div className="w-6 h-6 rounded-full bg-primary text-white text-[11px] font-bold flex items-center justify-center shrink-0 outline-4 outline-[#DBEAFE]">
                  {idx + 1}
                </div>
              ) : (
                <div className="w-6 h-6 rounded-full bg-muted text-muted-foreground text-[11px] font-bold flex items-center justify-center shrink-0">
                  {idx + 1}
                </div>
              )}

              {/* Line connector */}
              {!isLast && (
                <div
                  className={cn(
                    "w-0.5 flex-1 min-h-[24px] my-1",
                    isCompleted ? "bg-success" : "bg-border"
                  )}
                />
              )}
            </div>

            {/* Label and description */}
            <div className={cn("pb-5", isLast && "pb-0")}>
              <div
                className={cn(
                  "text-[13.5px] font-semibold leading-none",
                  isActive ? "text-primary" : isPending ? "text-muted-foreground" : "text-foreground"
                )}
              >
                {step.title}
              </div>
              {step.description && (
                <div
                  className={cn(
                    "text-xs mt-1.5",
                    isPending ? "text-muted-foreground/60" : "text-muted-foreground"
                  )}
                >
                  {step.description}
                </div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
