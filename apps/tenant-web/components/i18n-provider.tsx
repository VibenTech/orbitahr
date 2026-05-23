"use client"

import { ReactNode, useEffect, useState } from "react"
import "@/lib/i18n"
import { useTranslation } from "react-i18next"

export function I18nProvider({ children }: { children: ReactNode }) {
  return <>{children}</>
}
