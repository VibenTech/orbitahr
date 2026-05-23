"use client"

import * as React from "react"
import { Moon, Sun, Monitor } from "lucide-react"
import { useTheme } from "@/components/theme/theme-provider"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useTranslation } from "react-i18next"

export function ModeToggle() {
  const { mode, setMode } = useTheme()
  const { t } = useTranslation()

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-9 w-9 rounded-lg">
          <Sun className="h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          <span className="sr-only">Toggle theme</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => setMode("light")} className="gap-2">
          <Sun className="h-4 w-4 text-orange-500" />
          <span>{t('settings.light')}</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setMode("dark")} className="gap-2">
          <Moon className="h-4 w-4 text-blue-400" />
          <span>{t('settings.dark')}</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setMode("system")} className="gap-2">
          <Monitor className="h-4 w-4 text-muted-foreground" />
          <span>{t('settings.system')}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
