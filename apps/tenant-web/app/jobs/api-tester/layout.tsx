"use client"

import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { FeatureGuard } from "@/components/feature-guard"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useTranslation } from "react-i18next"


export default function JobsApiTesterLayout({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation()

  return (
    <ProtectedRoute requiredRole={["ADMIN"]}>
      <FeatureGuard
        feature="job-api-tester"
        fallback={
          <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 py-12 w-full max-w-2xl mx-auto">
            <Card className="w-full border-dashed shadow-sm">
              <CardHeader className="text-center">
                <CardTitle>{t("jobs.api_tester.title", "Jobs API test console")}</CardTitle>
                <CardDescription className="text-balance">
                  {t("jobs.api_tester.unauthorized_prefix", "This workspace is not authorized to use the test console. A platform administrator can enable the ")}
                  <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">job-api-tester</code> {t("jobs.api_tester.unauthorized_middle", " feature for your tenant in ")}
                  <span className="font-medium text-foreground">{t("jobs.api_tester.admin_tenants", "Admin → Tenants")}</span>. {t("jobs.api_tester.unauthorized_suffix", "Only workspace administrators see this tool when it is enabled.")}
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        }
      >
        {children}
      </FeatureGuard>
    </ProtectedRoute>
  )
}
