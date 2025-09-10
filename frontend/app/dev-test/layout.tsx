import { DashboardLayout } from '@/components/layout/dashboard-layout'

export default function DevTestLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <DashboardLayout>
      {children}
    </DashboardLayout>
  )
}
