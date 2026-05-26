"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Suspense } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { FadeIn } from "@/components/motion/animate-in"
import { useTranslation } from "react-i18next"

function SignupContent() {
  const { t } = useTranslation()
  const searchParams = useSearchParams()
  const rawPlan = (searchParams.get("plan") ?? "").toLowerCase().trim()
  const PLAN_LABELS: Record<string, string> = {
    starter: t("auth.signup.plans.starter"),
    professional: t("auth.signup.plans.professional"),
    enterprise: t("auth.signup.plans.enterprise"),
  }
  const planLabel = rawPlan ? PLAN_LABELS[rawPlan] ?? rawPlan : null

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-lg">
        <FadeIn>
          <div className="mb-8 flex items-center justify-center">
            <img src="/logo.png" alt={t("auth.common.brand_alt")} className="h-10 w-auto" />
          </div>

          <Card>
            <CardHeader className="text-center">
              <CardTitle className="font-serif text-2xl">{t("auth.signup.title")}</CardTitle>
              <CardDescription>
                {t("auth.signup.description")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {planLabel ? (
                <div className="rounded-lg border bg-muted/40 px-4 py-3 text-center text-sm">
                  <span className="text-muted-foreground">{t("auth.signup.selected_plan_prefix")} </span>
                  <Badge variant="secondary" className="mx-1 font-medium">
                    {planLabel}
                  </Badge>
                  <span className="text-muted-foreground">{t("auth.signup.selected_plan_suffix")}</span>
                </div>
              ) : null}

              <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
                <Button asChild size="lg" className="w-full sm:w-auto">
                  <Link href={planLabel ? `/contact?plan=${encodeURIComponent(rawPlan)}` : "/contact"}>
                    {t("auth.signup.contact_us")}
                  </Link>
                </Button>
                <Button variant="outline" asChild size="lg" className="w-full sm:w-auto">
                  <Link href="/login">{t("auth.signup.sign_in")}</Link>
                </Button>
              </div>

              <p className="text-center text-xs text-muted-foreground">
                {t("auth.signup.already_invited_prefix")}{" "}
                <Link href="/accept-invite" className="text-primary underline-offset-4 hover:underline">
                  {t("auth.signup.accept_invite")}
                </Link>{" "}
                {t("auth.signup.already_invited_suffix")}
              </p>
            </CardContent>
          </Card>

          <div className="mt-8 text-center">
            <Link href="/" className="text-sm text-muted-foreground hover:text-primary">
              {t("auth.signup.back_home")}
            </Link>
          </div>
        </FadeIn>
      </div>
    </div>
  )
}

export default function SignupPage() {
  const { t } = useTranslation()
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background px-4">
          <div className="text-sm text-muted-foreground">{t("common.loading")}</div>
        </div>
      }
    >
      <SignupContent />
    </Suspense>
  )
}
