"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Users, Target, Heart, Award } from "lucide-react"
import Link from "next/link"
import { useTranslation } from "react-i18next"

export default function AboutPage() {
  const { t } = useTranslation()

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
            <Link href="/pricing" className="text-muted-foreground hover:text-primary transition-colors">
              {t("public.nav.pricing")}
            </Link>
            <Link href="/about" className="text-foreground hover:text-primary transition-colors">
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
          <Badge variant="secondary" className="mb-6">
            {t("public.about.badge")}
          </Badge>
          <h1 className="font-serif font-bold text-4xl md:text-5xl mb-6">{t("public.about.hero_title")}</h1>
          <p className="text-xl text-muted-foreground mb-8 leading-relaxed">{t("public.about.hero_description")}</p>
        </div>
      </section>

      <section className="py-12 px-4">
        <div className="container max-w-6xl mx-auto">
          <div className="grid md:grid-cols-2 gap-12">
            <Card className="border-0 shadow-sm">
              <CardHeader className="text-center">
                <div className="h-16 w-16 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <Target className="h-8 w-8 text-primary" />
                </div>
                <CardTitle className="font-serif text-2xl">{t("public.about.mission_title")}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-center leading-relaxed">
                  {t("public.about.mission_description")}
                </p>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-sm">
              <CardHeader className="text-center">
                <div className="h-16 w-16 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <Heart className="h-8 w-8 text-primary" />
                </div>
                <CardTitle className="font-serif text-2xl">{t("public.about.vision_title")}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-center leading-relaxed">
                  {t("public.about.vision_description")}
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <section className="py-20 px-4 bg-muted/30">
        <div className="container max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="font-serif font-bold text-3xl mb-4">{t("public.about.journey_title")}</h2>
            <p className="text-muted-foreground text-lg">{t("public.about.journey_subtitle")}</p>
          </div>

          <div className="space-y-12">
            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div>
                <h3 className="font-serif font-bold text-xl mb-4">{t("public.about.beginning_title")}</h3>
                <p className="text-muted-foreground leading-relaxed">{t("public.about.beginning_description")}</p>
              </div>
              <div className="relative">
                <img
                  src="/placeholder.svg?height=300&width=400&text=Company+Founding"
                  alt={t("public.about.beginning_alt")}
                  className="rounded-lg shadow-md"
                />
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div className="md:order-2">
                <h3 className="font-serif font-bold text-xl mb-4">{t("public.about.growth_title")}</h3>
                <p className="text-muted-foreground leading-relaxed">{t("public.about.growth_description")}</p>
              </div>
              <div className="md:order-1 relative">
                <img
                  src="/placeholder.svg?height=300&width=400&text=Platform+Growth"
                  alt={t("public.about.growth_alt")}
                  className="rounded-lg shadow-md"
                />
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div>
                <h3 className="font-serif font-bold text-xl mb-4">{t("public.about.future_title")}</h3>
                <p className="text-muted-foreground leading-relaxed">{t("public.about.future_description")}</p>
              </div>
              <div className="relative">
                <img
                  src="/placeholder.svg?height=300&width=400&text=Future+Innovation"
                  alt={t("public.about.future_alt")}
                  className="rounded-lg shadow-md"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-20 px-4">
        <div className="container max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="font-serif font-bold text-3xl mb-4">{t("public.about.values_title")}</h2>
            <p className="text-muted-foreground text-lg">{t("public.about.values_subtitle")}</p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            <Card className="border-0 shadow-sm text-center">
              <CardHeader>
                <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <Users className="h-6 w-6 text-primary" />
                </div>
                <CardTitle className="font-serif">{t("public.about.value_people_title")}</CardTitle>
                <CardDescription>{t("public.about.value_people_description")}</CardDescription>
              </CardHeader>
            </Card>

            <Card className="border-0 shadow-sm text-center">
              <CardHeader>
                <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <Target className="h-6 w-6 text-primary" />
                </div>
                <CardTitle className="font-serif">{t("public.about.value_innovation_title")}</CardTitle>
                <CardDescription>{t("public.about.value_innovation_description")}</CardDescription>
              </CardHeader>
            </Card>

            <Card className="border-0 shadow-sm text-center">
              <CardHeader>
                <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <Heart className="h-6 w-6 text-primary" />
                </div>
                <CardTitle className="font-serif">{t("public.about.value_integrity_title")}</CardTitle>
                <CardDescription>{t("public.about.value_integrity_description")}</CardDescription>
              </CardHeader>
            </Card>

            <Card className="border-0 shadow-sm text-center">
              <CardHeader>
                <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <Award className="h-6 w-6 text-primary" />
                </div>
                <CardTitle className="font-serif">{t("public.about.value_excellence_title")}</CardTitle>
                <CardDescription>{t("public.about.value_excellence_description")}</CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </section>

      <section className="py-20 px-4 bg-primary text-primary-foreground">
        <div className="container max-w-4xl mx-auto text-center">
          <h2 className="font-serif font-bold text-3xl md:text-4xl mb-6">{t("public.about.cta_title")}</h2>
          <p className="text-xl mb-8 opacity-90">{t("public.about.cta_description")}</p>
          <Button size="lg" variant="secondary" className="text-lg px-8" asChild>
            <Link href="/signup">{t("public.about.cta_button")}</Link>
          </Button>
        </div>
      </section>
    </div>
  )
}
