"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Check, X } from "lucide-react"
import Link from "next/link"
import { useTranslation } from "react-i18next"

export default function PricingPage() {
  const { t } = useTranslation()

  const starterFeatures = [
    { included: true, key: "public.pricing.starter.feature_employees" },
    { included: true, key: "public.pricing.starter.feature_employee_mgmt" },
    { included: true, key: "public.pricing.starter.feature_attendance" },
    { included: true, key: "public.pricing.starter.feature_payroll" },
    { included: true, key: "public.pricing.starter.feature_email" },
    { included: false, key: "public.pricing.starter.feature_no_projects" },
    { included: false, key: "public.pricing.starter.feature_no_reporting" },
  ] as const

  const professionalFeatures = [
    "public.pricing.professional.feature_employees",
    "public.pricing.professional.feature_starter",
    "public.pricing.professional.feature_attendance",
    "public.pricing.professional.feature_payroll",
    "public.pricing.professional.feature_projects",
    "public.pricing.professional.feature_jobs",
    "public.pricing.professional.feature_listings",
    "public.pricing.professional.feature_support",
  ] as const

  const enterpriseFeatures = [
    "public.pricing.enterprise.feature_employees",
    "public.pricing.enterprise.feature_pro",
    "public.pricing.enterprise.feature_analytics",
    "public.pricing.enterprise.feature_integrations",
    "public.pricing.enterprise.feature_sso",
    "public.pricing.enterprise.feature_manager",
    "public.pricing.enterprise.feature_support",
  ] as const

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center">
            <img src="/logo.png" alt={t("public.nav.brand_alt")} className="h-8 w-auto" />
          </div>

          <nav className="hidden md:flex items-center space-x-6">
            <Link href="/" className="text-muted-foreground hover:text-primary transition-colors">
              {t("public.nav.home")}
            </Link>
            <Link href="/features" className="text-muted-foreground hover:text-primary transition-colors">
              {t("public.nav.features")}
            </Link>
            <Link href="/pricing" className="text-foreground hover:text-primary transition-colors">
              {t("public.nav.pricing")}
            </Link>
            <Link href="/about" className="text-muted-foreground hover:text-primary transition-colors">
              {t("public.nav.about")}
            </Link>
            <Link href="/contact" className="text-muted-foreground hover:text-primary transition-colors">
              {t("public.nav.contact")}
            </Link>
          </nav>

          <div className="flex items-center space-x-3">
            <Button variant="ghost" asChild>
              <Link href="/login">{t("public.nav.login")}</Link>
            </Button>
            <Button asChild>
              <Link href="/signup">{t("public.nav.get_started")}</Link>
            </Button>
          </div>
        </div>
      </header>

      <section className="py-20 px-4">
        <div className="container max-w-4xl mx-auto text-center">
          <h1 className="font-serif font-bold text-4xl md:text-5xl mb-6">{t("public.pricing.hero_title")}</h1>
          <p className="text-xl text-muted-foreground mb-8 leading-relaxed">{t("public.pricing.hero_description")}</p>
        </div>
      </section>

      <section className="py-12 px-4">
        <div className="container max-w-6xl mx-auto">
          <div className="grid md:grid-cols-3 gap-8">
            <Card className="relative">
              <CardHeader className="text-center pb-8">
                <CardTitle className="font-serif text-2xl mb-2">{t("public.pricing.starter.name")}</CardTitle>
                <CardDescription className="text-base">{t("public.pricing.starter.description")}</CardDescription>
                <div className="mt-6">
                  <span className="text-4xl font-bold">$9</span>
                  <span className="text-muted-foreground">{t("public.pricing.per_user_month")}</span>
                </div>
                <p className="text-sm text-muted-foreground mt-2">{t("public.pricing.billed_annually")}</p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  {starterFeatures.map((feature) => (
                    <div key={feature.key} className="flex items-center gap-3">
                      {feature.included ? (
                        <Check className="h-4 w-4 text-primary" />
                      ) : (
                        <X className="h-4 w-4 text-muted-foreground" />
                      )}
                      <span className={`text-sm ${feature.included ? "" : "text-muted-foreground"}`}>
                        {t(feature.key)}
                      </span>
                    </div>
                  ))}
                </div>
                <Button className="w-full mt-6" asChild>
                  <Link href="/signup?plan=starter">{t("public.pricing.get_started")}</Link>
                </Button>
              </CardContent>
            </Card>

            <Card className="relative border-primary shadow-lg">
              <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                <Badge className="bg-primary text-primary-foreground">{t("public.pricing.most_popular")}</Badge>
              </div>
              <CardHeader className="text-center pb-8">
                <CardTitle className="font-serif text-2xl mb-2">{t("public.pricing.professional.name")}</CardTitle>
                <CardDescription className="text-base">{t("public.pricing.professional.description")}</CardDescription>
                <div className="mt-6">
                  <span className="text-4xl font-bold">$19</span>
                  <span className="text-muted-foreground">{t("public.pricing.per_user_month")}</span>
                </div>
                <p className="text-sm text-muted-foreground mt-2">{t("public.pricing.billed_annually_pro")}</p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  {professionalFeatures.map((key) => (
                    <div key={key} className="flex items-center gap-3">
                      <Check className="h-4 w-4 text-primary" />
                      <span className="text-sm">{t(key)}</span>
                    </div>
                  ))}
                </div>
                <Button className="w-full mt-6" asChild>
                  <Link href="/signup?plan=professional">{t("public.pricing.get_started")}</Link>
                </Button>
              </CardContent>
            </Card>

            <Card className="relative">
              <CardHeader className="text-center pb-8">
                <CardTitle className="font-serif text-2xl mb-2">{t("public.pricing.enterprise.name")}</CardTitle>
                <CardDescription className="text-base">{t("public.pricing.enterprise.description")}</CardDescription>
                <div className="mt-6">
                  <span className="text-4xl font-bold">{t("public.pricing.custom_price")}</span>
                </div>
                <p className="text-sm text-muted-foreground mt-2">{t("public.pricing.contact_for_pricing")}</p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  {enterpriseFeatures.map((key) => (
                    <div key={key} className="flex items-center gap-3">
                      <Check className="h-4 w-4 text-primary" />
                      <span className="text-sm">{t(key)}</span>
                    </div>
                  ))}
                </div>
                <Button variant="outline" className="w-full mt-6 bg-transparent" asChild>
                  <Link href="/contact?plan=enterprise">{t("public.pricing.contact_sales")}</Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <section className="py-20 px-4 bg-muted/30">
        <div className="container max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="font-serif font-bold text-3xl mb-4">{t("public.pricing.faq_title")}</h2>
            <p className="text-muted-foreground text-lg">{t("public.pricing.faq_subtitle")}</p>
          </div>

          <div className="space-y-6">
            {[1, 2, 3].map((n) => (
              <Card key={n}>
                <CardHeader>
                  <CardTitle className="text-lg">{t(`public.pricing.faq_${n}_q`)}</CardTitle>
                  <CardDescription>{t(`public.pricing.faq_${n}_a`)}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 px-4 bg-primary text-primary-foreground">
        <div className="container max-w-4xl mx-auto text-center">
          <h2 className="font-serif font-bold text-3xl md:text-4xl mb-6">{t("public.pricing.cta_title")}</h2>
          <p className="text-xl mb-8 opacity-90">{t("public.pricing.cta_description")}</p>
          <Button size="lg" variant="secondary" className="text-lg px-8" asChild>
            <Link href="/signup">{t("public.pricing.cta_button")}</Link>
          </Button>
        </div>
      </section>
    </div>
  )
}
