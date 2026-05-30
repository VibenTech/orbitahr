"use client"

import { Badge } from "@/components/ui/badge"
import { useTranslation } from "react-i18next"

export function usePayrollI18n() {
  const { t } = useTranslation("payroll")

  const getMonthName = (month: number) => t(`months.${month}`)

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PENDING":
        return (
          <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200">
            {t("status.pending")}
          </Badge>
        )
      case "PROCESSED":
        return (
          <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
            {t("status.processed")}
          </Badge>
        )
      case "PAID":
        return (
          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
            {t("status.paid")}
          </Badge>
        )
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  const formatCurrency = (amount: number, currency: string) =>
    new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount)

  return { t, getMonthName, getStatusBadge, formatCurrency }
}
