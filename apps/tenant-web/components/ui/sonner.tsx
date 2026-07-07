"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, ToasterProps } from "sonner"

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      position="bottom-right"
      visibleToasts={3}
      duration={5000}
      closeButton
      toastOptions={{
        classNames: {
          toast:
            "group toast rounded-xl border border-border bg-card text-foreground shadow-[0_2px_4px_rgba(15,23,42,0.06),0_8px_24px_rgba(15,23,42,0.08)] flex gap-3 p-4",
          title: "font-semibold text-[13.5px]",
          description: "text-muted-foreground text-[12.5px] mt-1",
          actionButton:
            "bg-primary text-primary-foreground text-xs font-semibold rounded-md h-8 px-3 hover:bg-primary/95",
          cancelButton:
            "bg-muted text-muted-foreground text-xs font-semibold rounded-md h-8 px-3 hover:bg-muted/80",
          closeButton:
            "text-muted-foreground border border-border bg-background hover:bg-muted hover:text-foreground",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
