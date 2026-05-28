"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ArrowLeft } from "lucide-react"
import { useTranslation } from "react-i18next"

export default function PrivacyPolicyPage() {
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
            <h1 className="text-4xl font-bold mb-4">{t("public.privacy.title")}</h1>
            <p className="text-muted-foreground text-lg">{t("public.privacy.last_updated")}</p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>{t("public.privacy.s1_title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{t("public.privacy.s1_intro")}</p>
              <h4 className="font-semibold">{t("public.privacy.s1_personal_heading")}</h4>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li>{t("public.privacy.s1_personal_1")}</li>
                <li>{t("public.privacy.s1_personal_2")}</li>
                <li>{t("public.privacy.s1_personal_3")}</li>
                <li>{t("public.privacy.s1_personal_4")}</li>
              </ul>
              <h4 className="font-semibold">{t("public.privacy.s1_usage_heading")}</h4>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li>{t("public.privacy.s1_usage_1")}</li>
                <li>{t("public.privacy.s1_usage_2")}</li>
                <li>{t("public.privacy.s1_usage_3")}</li>
                <li>{t("public.privacy.s1_usage_4")}</li>
              </ul>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t("public.privacy.s2_title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{t("public.privacy.s2_intro")}</p>
              <ul className="list-disc list-inside space-y-2 ml-4">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <li key={n}>{t(`public.privacy.s2_item_${n}`)}</li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t("public.privacy.s3_title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{t("public.privacy.s3_intro")}</p>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li>
                  <strong>{t("public.privacy.s3_consent_label")}</strong> {t("public.privacy.s3_consent_text")}
                </li>
                <li>
                  <strong>{t("public.privacy.s3_providers_label")}</strong> {t("public.privacy.s3_providers_text")}
                </li>
                <li>
                  <strong>{t("public.privacy.s3_legal_label")}</strong> {t("public.privacy.s3_legal_text")}
                </li>
                <li>
                  <strong>{t("public.privacy.s3_transfers_label")}</strong> {t("public.privacy.s3_transfers_text")}
                </li>
                <li>
                  <strong>{t("public.privacy.s3_safety_label")}</strong> {t("public.privacy.s3_safety_text")}
                </li>
              </ul>
              <p className="mt-4">{t("public.privacy.s3_footer")}</p>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t("public.privacy.s4_title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{t("public.privacy.s4_intro")}</p>
              <ul className="list-disc list-inside space-y-2 ml-4">
                {[1, 2, 3, 4, 5].map((n) => (
                  <li key={n}>{t(`public.privacy.s4_item_${n}`)}</li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t("public.privacy.s5_title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{t("public.privacy.s5_body")}</p>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t("public.privacy.s6_title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{t("public.privacy.s6_intro")}</p>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li>
                  <strong>{t("public.privacy.s6_access_label")}</strong> {t("public.privacy.s6_access_text")}
                </li>
                <li>
                  <strong>{t("public.privacy.s6_correction_label")}</strong> {t("public.privacy.s6_correction_text")}
                </li>
                <li>
                  <strong>{t("public.privacy.s6_deletion_label")}</strong> {t("public.privacy.s6_deletion_text")}
                </li>
                <li>
                  <strong>{t("public.privacy.s6_portability_label")}</strong> {t("public.privacy.s6_portability_text")}
                </li>
                <li>
                  <strong>{t("public.privacy.s6_objection_label")}</strong> {t("public.privacy.s6_objection_text")}
                </li>
                <li>
                  <strong>{t("public.privacy.s6_withdrawal_label")}</strong> {t("public.privacy.s6_withdrawal_text")}
                </li>
              </ul>
              <p className="mt-4">{t("public.privacy.s6_footer")}</p>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t("public.privacy.s7_title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{t("public.privacy.s7_intro")}</p>
              <h4 className="font-semibold">{t("public.privacy.s7_types_heading")}</h4>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li>
                  <strong>{t("public.privacy.s7_essential_label")}</strong> {t("public.privacy.s7_essential_text")}
                </li>
                <li>
                  <strong>{t("public.privacy.s7_analytics_label")}</strong> {t("public.privacy.s7_analytics_text")}
                </li>
                <li>
                  <strong>{t("public.privacy.s7_preference_label")}</strong> {t("public.privacy.s7_preference_text")}
                </li>
                <li>
                  <strong>{t("public.privacy.s7_marketing_label")}</strong> {t("public.privacy.s7_marketing_text")}
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t("public.privacy.s8_title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{t("public.privacy.s8_body")}</p>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t("public.privacy.s9_title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{t("public.privacy.s9_body")}</p>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t("public.privacy.s10_title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{t("public.privacy.s10_body")}</p>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>{t("public.privacy.s11_title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{t("public.privacy.s11_intro")}</p>
              <div className="ml-4 space-y-2">
                <p>
                  <strong>{t("public.privacy.s11_email")}</strong> {t("public.privacy.s11_email_value")}
                </p>
                <p>
                  <strong>{t("public.privacy.s11_address")}</strong> {t("public.privacy.s11_address_value")}
                </p>
                <p>
                  <strong>{t("public.privacy.s11_phone")}</strong> {t("public.privacy.s11_phone_value")}
                </p>
              </div>
            </CardContent>
          </Card>

          <div className="mt-8 text-center">
            <Button asChild>
              <Link href="/signup">{t("public.privacy.continue_button")}</Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
