"use client"

import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Users, Clock, DollarSign, FolderKanban, BarChart3, FileText, Calendar, Settings, Zap } from "lucide-react"
import Link from "next/link"
import { useTranslation } from "react-i18next"

export default function FeaturesPage() {
  const { t } = useTranslation()

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center">
            <img src="/logo.png" alt="WorkSyncPro" className="h-8 w-auto" />
          </div>

          <nav className="hidden md:flex items-center space-x-6">
            <Link href="/" className="text-muted-foreground hover:text-primary transition-colors">
              {t("features.nav.home")}
            </Link>
            <Link href="/features" className="text-foreground hover:text-primary transition-colors">
              {t("features.nav.features")}
            </Link>
            <Link href="/pricing" className="text-muted-foreground hover:text-primary transition-colors">
              {t("features.nav.pricing")}
            </Link>
            <Link href="/about" className="text-muted-foreground hover:text-primary transition-colors">
              {t("features.nav.about")}
            </Link>
            <Link href="/contact" className="text-muted-foreground hover:text-primary transition-colors">
              {t("features.nav.contact")}
            </Link>
          </nav>

          <div className="flex items-center space-x-3">
            <Button variant="ghost" asChild>
              <Link href="/login">{t("features.nav.login")}</Link>
            </Button>
            <Button asChild>
              <Link href="/signup">{t("features.nav.getStarted")}</Link>
            </Button>
          </div>
        </div>
      </header>

      <section className="py-20 px-4">
        <div className="container max-w-4xl mx-auto text-center">
          <Badge variant="secondary" className="mb-6">
            {t("features.badge")}
          </Badge>
          <h1 className="font-serif font-bold text-4xl md:text-5xl mb-6">{t("features.heroTitle")}</h1>
          <p className="text-xl text-muted-foreground mb-8 leading-relaxed">
            {t("features.heroSubtitle")}
          </p>
        </div>
      </section>

      <section className="py-12 px-4">
        <div className="container max-w-6xl mx-auto">
          <div className="mb-20">
            <div className="text-center mb-12">
              <div className="h-16 w-16 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Users className="h-8 w-8 text-primary" />
              </div>
              <h2 className="font-serif font-bold text-3xl mb-4">{t("features.employeeMgmt.title")}</h2>
              <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
                {t("features.employeeMgmt.subtitle")}
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-primary" />
                    {t("features.employeeMgmt.profiles")}
                  </CardTitle>
                  <CardDescription>{t("features.employeeMgmt.profilesDesc")}</CardDescription>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-primary" />
                    {t("features.employeeMgmt.orgChart")}
                  </CardTitle>
                  <CardDescription>{t("features.employeeMgmt.orgChartDesc")}</CardDescription>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Settings className="h-5 w-5 text-primary" />
                    {t("features.employeeMgmt.roles")}
                  </CardTitle>
                  <CardDescription>{t("features.employeeMgmt.rolesDesc")}</CardDescription>
                </CardHeader>
              </Card>
            </div>
          </div>

          <div className="mb-20">
            <div className="text-center mb-12">
              <div className="h-16 w-16 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Clock className="h-8 w-8 text-primary" />
              </div>
              <h2 className="font-serif font-bold text-3xl mb-4">{t("features.attendance.title")}</h2>
              <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
                {t("features.attendance.subtitle")}
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Zap className="h-5 w-5 text-primary" />
                    {t("features.attendance.checkin")}
                  </CardTitle>
                  <CardDescription>{t("features.attendance.checkinDesc")}</CardDescription>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Calendar className="h-5 w-5 text-primary" />
                    {t("features.attendance.calendar")}
                  </CardTitle>
                  <CardDescription>{t("features.attendance.calendarDesc")}</CardDescription>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-primary" />
                    {t("features.attendance.export")}
                  </CardTitle>
                  <CardDescription>{t("features.attendance.exportDesc")}</CardDescription>
                </CardHeader>
              </Card>
            </div>
          </div>

          <div className="mb-20">
            <div className="text-center mb-12">
              <div className="h-16 w-16 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <DollarSign className="h-8 w-8 text-primary" />
              </div>
              <h2 className="font-serif font-bold text-3xl mb-4">{t("features.payroll.title")}</h2>
              <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
                {t("features.payroll.subtitle")}
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Settings className="h-5 w-5 text-primary" />
                    {t("features.payroll.salary")}
                  </CardTitle>
                  <CardDescription>{t("features.payroll.salaryDesc")}</CardDescription>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Zap className="h-5 w-5 text-primary" />
                    {t("features.payroll.automated")}
                  </CardTitle>
                  <CardDescription>{t("features.payroll.automatedDesc")}</CardDescription>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-primary" />
                    {t("features.payroll.payslip")}
                  </CardTitle>
                  <CardDescription>{t("features.payroll.payslipDesc")}</CardDescription>
                </CardHeader>
              </Card>
            </div>
          </div>

          <div className="mb-20">
            <div className="text-center mb-12">
              <div className="h-16 w-16 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <FolderKanban className="h-8 w-8 text-primary" />
              </div>
              <h2 className="font-serif font-bold text-3xl mb-4">{t("features.projects.title")}</h2>
              <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
                {t("features.projects.subtitle")}
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FolderKanban className="h-5 w-5 text-primary" />
                    {t("features.projects.kanban")}
                  </CardTitle>
                  <CardDescription>{t("features.projects.kanbanDesc")}</CardDescription>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Calendar className="h-5 w-5 text-primary" />
                    {t("features.projects.timeline")}
                  </CardTitle>
                  <CardDescription>{t("features.projects.timelineDesc")}</CardDescription>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5 text-primary" />
                    {t("features.projects.collaboration")}
                  </CardTitle>
                  <CardDescription>{t("features.projects.collaborationDesc")}</CardDescription>
                </CardHeader>
              </Card>
            </div>
          </div>
        </div>
      </section>

      <section className="py-20 px-4 bg-primary text-primary-foreground">
        <div className="container max-w-4xl mx-auto text-center">
          <h2 className="font-serif font-bold text-3xl md:text-4xl mb-6">{t("features.ctaTitle")}</h2>
          <p className="text-xl mb-8 opacity-90">{t("features.ctaSubtitle")}</p>
          <Button size="lg" variant="secondary" className="text-lg px-8" asChild>
            <Link href="/signup">{t("features.startTrial")}</Link>
          </Button>
        </div>
      </section>
    </div>
  )
}
