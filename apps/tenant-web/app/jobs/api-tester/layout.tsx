import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { FeatureGuard } from "@/components/feature-guard"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export default function JobsApiTesterLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute requiredRole={["ADMIN"]}>
      <FeatureGuard
        feature="job-api-tester"
        fallback={
          <div className="flex min-h-[50vh] flex-col items-center justify-center px-4 py-10">
            <Card className="max-w-lg border-dashed">
              <CardHeader className="text-center">
                <CardTitle>Jobs API test console</CardTitle>
                <CardDescription className="text-balance">
                  This workspace is not authorized to use the test console. A platform administrator can enable the{" "}
                  <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">job-api-tester</code> feature for your tenant in{" "}
                  <span className="font-medium text-foreground">Admin → Tenants</span>. Only workspace administrators see this tool when it is
                  enabled.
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
