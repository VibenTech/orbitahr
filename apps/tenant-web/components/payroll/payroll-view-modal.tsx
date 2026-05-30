"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import {
  Eye,
  Mail,
  Download,
  Calendar,
  User,
  Building,
  Briefcase,
  DollarSign,
  Clock,
  CheckCircle,
  AlertCircle,
} from "lucide-react"
import { useSendPayrollEmail } from "@/lib/hooks/use-payroll"
import { usePayrollSettings } from "@/lib/hooks/use-payroll-settings"
import { apiClient } from "@/lib/api"
import { toast } from "sonner"
import { usePayrollI18n } from "./payroll-i18n-utils"

interface Payroll {
  id: string
  userId: string
  month: number
  year: number
  baseSalary: number
  allowances: number
  deductions: number
  netSalary: number
  status: "PENDING" | "PROCESSED" | "PAID"
  currency?: string
  payDate?: string
  processedAt?: string
  createdAt: string
  user: {
    id: string
    firstName: string
    lastName: string
    email: string
    role: string
    department?: { id: string; name: string }
    position?: { id: string; title: string }
  }
}

interface PayrollViewModalProps {
  payroll: Payroll
  children?: React.ReactNode
}

export function PayrollViewModal({ payroll, children }: PayrollViewModalProps) {
  const { t, getMonthName, formatCurrency } = usePayrollI18n()
  const [isOpen, setIsOpen] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)
  const sendEmailMutation = useSendPayrollEmail()
  const { data: settings } = usePayrollSettings()
  const currency = payroll.currency || settings?.currency || "USD"

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      PENDING: { variant: "secondary" as const, icon: Clock, label: t("status.pending") },
      PROCESSED: { variant: "default" as const, icon: CheckCircle, label: t("status.processed") },
      PAID: { variant: "default" as const, icon: CheckCircle, label: t("status.paid") },
    }
    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.PENDING
    const Icon = config.icon
    return (
      <Badge variant={config.variant} className="flex items-center gap-1">
        <Icon className="h-3 w-3" />
        {config.label}
      </Badge>
    )
  }

  const formatDate = (dateString: string) =>
    new Date(dateString).toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })

  const handleSendEmail = async () => {
    try {
      await sendEmailMutation.mutateAsync(payroll.id)
    } catch {
      /* mutation onError */
    }
  }

  const handleDownloadPdf = async () => {
    setIsDownloading(true)
    try {
      const filename = `payslip-${getMonthName(payroll.month)}-${payroll.year}.pdf`
      await apiClient.downloadPayslipPdf(payroll.id, filename)
    } catch {
      toast.error(t("toast.download_failed"))
    } finally {
      setIsDownloading(false)
    }
  }

  const employeeName = `${payroll.user.firstName} ${payroll.user.lastName}`

  return (
    <>
      <span
        className="inline-flex"
        onClick={() => setIsOpen(true)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === "Enter" && setIsOpen(true)}
      >
        {children || (
          <Button variant="ghost" size="sm">
            <Eye className="h-4 w-4" />
          </Button>
        )}
      </span>
      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-2xl">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5" />
              {t("view.title")}
            </SheetTitle>
            <SheetDescription>
              {t("view.desc", { name: employeeName })}
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <User className="h-5 w-5" />
                    {t("view.employee_info")}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">{t("view.full_name")}</label>
                      <p className="text-lg font-semibold">{employeeName}</p>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">{t("view.email")}</label>
                      <p className="text-sm">{payroll.user.email}</p>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">{t("view.department")}</label>
                      <p className="text-sm flex items-center gap-1">
                        <Building className="h-4 w-4" />
                        {payroll.user.department?.name || t("form.no_department")}
                      </p>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">{t("view.position")}</label>
                      <p className="text-sm flex items-center gap-1">
                        <Briefcase className="h-4 w-4" />
                        {payroll.user.position?.title || t("form.no_position")}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Calendar className="h-5 w-5" />
                    {t("view.pay_period")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-primary">
                      {getMonthName(payroll.month)} {payroll.year}
                    </p>
                    <p className="text-sm text-muted-foreground">{t("view.payroll_period")}</p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <DollarSign className="h-5 w-5" />
                    {t("view.salary_breakdown")}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-3">
                    <div className="flex justify-between items-center py-2 border-b">
                      <span className="text-muted-foreground">{t("table.base_salary")}</span>
                      <span className="font-semibold">{formatCurrency(payroll.baseSalary, currency)}</span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b text-green-600">
                      <span className="text-muted-foreground">{t("table.allowances")}</span>
                      <span className="font-semibold">+{formatCurrency(payroll.allowances, currency)}</span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b text-red-600">
                      <span className="text-muted-foreground">{t("table.deductions")}</span>
                      <span className="font-semibold">-{formatCurrency(payroll.deductions, currency)}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between items-center py-2">
                      <span className="text-lg font-semibold">{t("table.net_salary")}</span>
                      <span className="text-xl font-bold text-primary">
                        {formatCurrency(payroll.netSalary, currency)}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <AlertCircle className="h-5 w-5" />
                    {t("view.status_timeline")}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">{t("view.current_status")}</span>
                    {getStatusBadge(payroll.status)}
                  </div>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{t("view.created")}</span>
                      <span>{formatDate(payroll.createdAt)}</span>
                    </div>
                    {payroll.processedAt && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">{t("view.processed")}</span>
                        <span>{formatDate(payroll.processedAt)}</span>
                      </div>
                    )}
                    {payroll.payDate && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">{t("view.pay_date")}</span>
                        <span>{formatDate(payroll.payDate)}</span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
            <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t bg-background px-6 py-4">
              <Button
                variant="outline"
                onClick={handleDownloadPdf}
                disabled={isDownloading}
                className="flex items-center gap-2"
              >
                <Download className="h-4 w-4" />
                {isDownloading ? t("actions.downloading") : t("actions.download_pdf")}
              </Button>
              <Button
                variant="outline"
                onClick={handleSendEmail}
                disabled={sendEmailMutation.isPending}
                className="flex items-center gap-2"
              >
                <Mail className="h-4 w-4" />
                {sendEmailMutation.isPending ? t("actions.sending") : t("actions.send_email")}
              </Button>
              <Button onClick={() => setIsOpen(false)}>{t("actions.close")}</Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
