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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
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
  AlertCircle
} from "lucide-react"
import { useSendPayrollEmail } from "@/lib/hooks/use-payroll"

interface Payroll {
  id: string
  userId: string
  month: number
  year: number
  baseSalary: number
  allowances: number
  deductions: number
  netSalary: number
  status: 'PENDING' | 'PROCESSED' | 'PAID'
  payDate?: string
  processedAt?: string
  createdAt: string
  user: {
    id: string
    firstName: string
    lastName: string
    email: string
    role: string
    department?: {
      id: string
      name: string
    }
    position?: {
      id: string
      title: string
    }
  }
}

interface PayrollViewModalProps {
  payroll: Payroll
  children?: React.ReactNode
}

export function PayrollViewModal({ payroll, children }: PayrollViewModalProps) {
  const [isOpen, setIsOpen] = useState(false)
  const sendEmailMutation = useSendPayrollEmail()

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ]

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      PENDING: { variant: "secondary" as const, icon: Clock, color: "text-yellow-600" },
      PROCESSED: { variant: "default" as const, icon: CheckCircle, color: "text-blue-600" },
      PAID: { variant: "default" as const, icon: CheckCircle, color: "text-green-600" }
    }
    
    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.PENDING
    const Icon = config.icon
    
    return (
      <Badge variant={config.variant} className="flex items-center gap-1">
        <Icon className="h-3 w-3" />
        {status}
      </Badge>
    )
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount)
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const handleSendEmail = async () => {
    try {
      await sendEmailMutation.mutateAsync(payroll.id)
    } catch (error) {
      // Error is handled by the mutation
    }
  }

  const handleDownloadPdf = () => {
    const payslipHtml = `
      <html>
        <head>
          <title>Payslip - ${payroll.user.firstName} ${payroll.user.lastName}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 32px; color: #111827; }
            h1 { margin-bottom: 4px; }
            .meta { color: #6b7280; margin-bottom: 20px; }
            .section { border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px 16px; margin-bottom: 16px; }
            .row { display: flex; justify-content: space-between; margin: 6px 0; }
            .total { font-weight: 700; font-size: 18px; border-top: 1px solid #e5e7eb; padding-top: 8px; margin-top: 8px; }
          </style>
        </head>
        <body>
          <h1>Payslip</h1>
          <p class="meta">${monthNames[payroll.month - 1]} ${payroll.year}</p>
          <div class="section">
            <div class="row"><span>Employee</span><span>${payroll.user.firstName} ${payroll.user.lastName}</span></div>
            <div class="row"><span>Email</span><span>${payroll.user.email}</span></div>
            <div class="row"><span>Department</span><span>${payroll.user.department?.name || 'No Department'}</span></div>
            <div class="row"><span>Position</span><span>${payroll.user.position?.title || 'No Position'}</span></div>
          </div>
          <div class="section">
            <div class="row"><span>Base Salary</span><span>${formatCurrency(payroll.baseSalary)}</span></div>
            <div class="row"><span>Allowances</span><span>+${formatCurrency(payroll.allowances)}</span></div>
            <div class="row"><span>Deductions</span><span>-${formatCurrency(payroll.deductions)}</span></div>
            <div class="row total"><span>Net Salary</span><span>${formatCurrency(payroll.netSalary)}</span></div>
          </div>
        </body>
      </html>
    `

    const printWindow = window.open("", "_blank", "width=900,height=700")
    if (!printWindow) return

    printWindow.document.open()
    printWindow.document.write(payslipHtml)
    printWindow.document.close()
    printWindow.focus()
    printWindow.print()
  }

  return (
    <>
      <span className="inline-flex" onClick={() => setIsOpen(true)} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setIsOpen(true)}>
        {children || (
          <Button variant="ghost" size="sm">
            <Eye className="h-4 w-4" />
          </Button>
        )}
      </span>
      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-2xl">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5" />
              Payroll Details
            </SheetTitle>
            <SheetDescription>
              View detailed information for {payroll.user.firstName} {payroll.user.lastName}&apos;s payroll
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Employee Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Employee Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Full Name</label>
                  <p className="text-lg font-semibold">
                    {payroll.user.firstName} {payroll.user.lastName}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Email</label>
                  <p className="text-sm">{payroll.user.email}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Department</label>
                  <p className="text-sm flex items-center gap-1">
                    <Building className="h-4 w-4" />
                    {payroll.user.department?.name || 'No Department'}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Position</label>
                  <p className="text-sm flex items-center gap-1">
                    <Briefcase className="h-4 w-4" />
                    {payroll.user.position?.title || 'No Position'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Payroll Period */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Pay Period
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center">
                <p className="text-2xl font-bold text-primary">
                  {monthNames[payroll.month - 1]} {payroll.year}
                </p>
                <p className="text-sm text-muted-foreground">Payroll Period</p>
              </div>
            </CardContent>
          </Card>

          {/* Salary Breakdown */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                Salary Breakdown
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div className="flex justify-between items-center py-2 border-b">
                  <span className="text-muted-foreground">Base Salary</span>
                  <span className="font-semibold">{formatCurrency(payroll.baseSalary)}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b text-green-600">
                  <span className="text-muted-foreground">Allowances</span>
                  <span className="font-semibold">+{formatCurrency(payroll.allowances)}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b text-red-600">
                  <span className="text-muted-foreground">Deductions</span>
                  <span className="font-semibold">-{formatCurrency(payroll.deductions)}</span>
                </div>
                <Separator />
                <div className="flex justify-between items-center py-2">
                  <span className="text-lg font-semibold">Net Salary</span>
                  <span className="text-xl font-bold text-primary">{formatCurrency(payroll.netSalary)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Status and Dates */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5" />
                Status & Timeline
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Current Status</span>
                {getStatusBadge(payroll.status)}
              </div>
              
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Created</span>
                  <span>{formatDate(payroll.createdAt)}</span>
                </div>
                {payroll.processedAt && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Processed</span>
                    <span>{formatDate(payroll.processedAt)}</span>
                  </div>
                )}
                {payroll.payDate && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Pay Date</span>
                    <span>{formatDate(payroll.payDate)}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

            </div>
            <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t bg-background px-6 py-4">
              <Button variant="outline" onClick={handleDownloadPdf} className="flex items-center gap-2">
                <Download className="h-4 w-4" />
                Download PDF
              </Button>
              <Button
                variant="outline"
                onClick={handleSendEmail}
                disabled={sendEmailMutation.isPending}
                className="flex items-center gap-2"
              >
                <Mail className="h-4 w-4" />
                {sendEmailMutation.isPending ? "Sending…" : "Send email"}
              </Button>
              <Button onClick={() => setIsOpen(false)}>Close</Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
