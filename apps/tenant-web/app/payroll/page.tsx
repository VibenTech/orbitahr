"use client"

import { useUser, useIsInitialized } from "@/lib/stores/auth-store"
import { AdminPayrollPanel } from "@/components/payroll/admin-payroll-panel"
import { HRPayrollPanel } from "@/components/payroll/hr-payroll-panel"
import { ManagerPayrollPanel } from "@/components/payroll/manager-payroll-panel"
import { EmployeePayrollPanel } from "@/components/payroll/employee-payroll-panel"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AlertTriangle, Banknote } from "lucide-react"
import { ListPageSkeleton } from "@/components/ui/skeletons"
import { useTranslation } from "react-i18next"

export default function PayrollPage() {
  const { t } = useTranslation()
  const user = useUser()
  const isInitialized = useIsInitialized()

  if (!isInitialized) return <ListPageSkeleton statCount={4} rows={6} cols={5} />

  if (!user) {
    return (
      <div className="container mx-auto p-6">
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            {t('payroll.login_required')}
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  const renderPayrollPanel = () => {
    switch (user.role) {
      case 'ADMIN':
        return <AdminPayrollPanel />
      case 'HR':
        return <HRPayrollPanel />
      case 'MANAGER':
        return <ManagerPayrollPanel />
      case 'EMPLOYEE':
        return <EmployeePayrollPanel />
      default:
        return (
          <Card>
            <CardHeader>
              <CardTitle>{t('common.access_denied')}</CardTitle>
            </CardHeader>
            <CardContent>
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  {t('payroll.no_permission')}
                </AlertDescription>
              </Alert>
            </CardContent>
          </Card>
        )
    }
  }

  return (
    <div className="space-y-6 pt-2 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight flex items-center gap-2">
            <Banknote className="h-5 w-5 text-primary" />
            {t('payroll.management')}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {t('payroll.subtitle')}
          </p>
          {(user.role === "ADMIN" || user.role === "HR") && (
            <p className="mt-2 text-sm text-muted-foreground max-w-xl">
              {t('payroll.delete_warning')}
            </p>
          )}
        </div>
      </div>

      {renderPayrollPanel()}
    </div>
  )
}
