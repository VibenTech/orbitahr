"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ArrowLeft } from "lucide-react"
import { useTranslation } from "react-i18next"

export default function TermsOfServicePage() {
  const { t } = useTranslation()

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 lg:px-6">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center space-x-4">
              <Link href="/" className="flex items-center space-x-2">
                <img src="/logo.png" alt={t("public.nav.brand_alt")} className="h-8 w-auto" />
                <span className="font-bold text-xl">{t("public.nav.brand_alt")}</span>
              </Link>
            </div>
            <div className="flex items-center space-x-4">
              <Button variant="ghost" asChild>
                <Link href="/">{t("public.nav.back_home")}</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 lg:px-6 py-12">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <Button variant="ghost" asChild className="mb-4">
              <Link href="/signup" className="flex items-center">
                <ArrowLeft className="mr-2 h-4 w-4" />
                {t("public.nav.back_signup")}
              </Link>
            </Button>
            <h1 className="text-4xl font-bold mb-4">{t("public.terms.title")}</h1>
            <p className="text-muted-foreground text-lg">{t("public.terms.last_updated")}</p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>{t("public.terms.s1_title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{t("public.terms.s1_body")}</p>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t("public.terms.s2_title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{t("public.terms.s2_intro")}</p>
              <ul className="list-disc list-inside space-y-2 ml-4">
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <li key={n}>{t(`public.terms.s2_item_${n}`)}</li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t("public.terms.s3_title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{t("public.terms.s3_intro")}</p>
              <ul className="list-disc list-inside space-y-2 ml-4">
                {[1, 2, 3, 4, 5].map((n) => (
                  <li key={n}>{t(`public.terms.s3_item_${n}`)}</li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t("public.terms.s4_title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{t("public.terms.s4_intro")}</p>
              <ul className="list-disc list-inside space-y-2 ml-4">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <li key={n}>{t(`public.terms.s4_item_${n}`)}</li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t("public.terms.s5_title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{t("public.terms.s5_body")}</p>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t("public.terms.s6_title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{t("public.terms.s6_body")}</p>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t("public.terms.s7_title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{t("public.terms.s7_intro")}</p>
              <ul className="list-disc list-inside space-y-2 ml-4">
                {[1, 2, 3, 4, 5].map((n) => (
                  <li key={n}>{t(`public.terms.s7_item_${n}`)}</li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t("public.terms.s8_title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{t("public.terms.s8_body")}</p>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t("public.terms.s9_title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{t("public.terms.s9_body")}</p>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t("public.terms.s10_title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{t("public.terms.s10_body")}</p>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t("public.terms.s11_title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{t("public.terms.s11_body")}</p>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t("public.terms.s12_title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{t("public.terms.s12_intro")}</p>
              <div className="ml-4">
                <p>{t("public.terms.s12_email")}</p>
                <p>{t("public.terms.s12_address")}</p>
              </div>
            </CardContent>
          </Card>

          <div className="mt-8 text-center">
            <Button asChild>
              <Link href="/signup">{t("public.terms.continue_button")}</Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
