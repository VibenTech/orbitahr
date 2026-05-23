"use client"

import { ReactNode, useEffect, useState } from "react"
import "@/lib/i18n"
import { useTranslation } from "react-i18next"

export function I18nProvider({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Avoid hydration mismatch by waiting for client-side mount
  if (!mounted) {
    return <>{children}</>
  }

  return <>{children}</>
}
