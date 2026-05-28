"use client"

import { Suspense, useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { CheckCircle2, Loader2, Mail, Phone, Clock } from "lucide-react"
import Link from "next/link"
import { useTranslation } from "react-i18next"

function ContactPageContent() {
  const { t } = useTranslation()
  const searchParams = useSearchParams()
  const prefilledFromPlan = useRef(false)
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", company: "", subject: "", message: "" })
  const [errors, setErrors] = useState<Partial<typeof form>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    if (prefilledFromPlan.current) return
    const raw = searchParams.get("plan")?.toLowerCase().trim()
    if (!raw) return
    prefilledFromPlan.current = true
    const planLabels: Record<string, string> = {
      starter: t("public.contact.plans.starter"),
      professional: t("public.contact.plans.professional"),
      enterprise: t("public.contact.plans.enterprise"),
    }
    const label = planLabels[raw] ?? raw
    setForm((f) => ({
      ...f,
      subject: t("public.contact.prefill_subject", { plan: label }),
      message: t("public.contact.prefill_message", { plan: label }),
    }))
  }, [searchParams, t])

  function validate() {
    const e: Partial<typeof form> = {}
    if (!form.firstName.trim()) e.firstName = t("public.contact.validation.first_name_required")
    if (!form.lastName.trim()) e.lastName = t("public.contact.validation.last_name_required")
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      e.email = t("public.contact.validation.email_required")
    if (!form.subject.trim()) e.subject = t("public.contact.validation.subject_required")
    if (!form.message.trim() || form.message.length < 10) e.message = t("public.contact.validation.message_min")
    return e
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) {
      setErrors(errs)
      return
    }
    setSubmitting(true)
    setErrors({})
    setSubmitError(null)
    try {
      const resp = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      })
      const data = await resp.json().catch(() => ({}))
      if (!resp.ok) {
        setSubmitError(data.message || t("public.contact.validation.send_failed"))
        return
      }
      setSubmitted(true)
    } catch {
      setSubmitError(t("public.contact.validation.network_error"))
    } finally {
      setSubmitting(false)
    }
  }

  function field(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }))
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const required = <span className="text-destructive">{t("public.contact.required_marker")}</span>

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
            <Link href="/about" className="text-muted-foreground hover:text-primary transition-colors">
              {t("public.nav.about")}
            </Link>
            <Link href="/contact" className="text-foreground hover:text-primary transition-colors">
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
            {t("public.contact.badge")}
          </Badge>
          <h1 className="font-serif font-bold text-4xl md:text-5xl mb-6">{t("public.contact.hero_title")}</h1>
          <p className="text-xl text-muted-foreground mb-8 leading-relaxed">{t("public.contact.hero_description")}</p>
        </div>
      </section>

      <section className="py-12 px-4">
        <div className="container max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12">
            <Card>
              <CardHeader>
                <CardTitle className="font-serif text-2xl">{t("public.contact.form_title")}</CardTitle>
                <CardDescription>{t("public.contact.form_description")}</CardDescription>
              </CardHeader>
              <CardContent>
                {submitted ? (
                  <div className="flex flex-col items-center gap-3 py-10 text-center">
                    <CheckCircle2 className="h-12 w-12 text-primary" />
                    <p className="font-semibold text-lg">{t("public.contact.success_title")}</p>
                    <p className="text-sm text-muted-foreground">{t("public.contact.success_description")}</p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSubmitted(false)
                        setForm({ firstName: "", lastName: "", email: "", company: "", subject: "", message: "" })
                      }}
                    >
                      {t("public.contact.send_another")}
                    </Button>
                  </div>
                ) : (
                  <form className="space-y-6" onSubmit={handleSubmit} noValidate>
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="firstName">
                          {t("public.contact.first_name")} {required}
                        </Label>
                        <Input
                          id="firstName"
                          placeholder={t("public.contact.first_name_placeholder")}
                          value={form.firstName}
                          onChange={(e) => field("firstName", e.target.value)}
                          aria-invalid={!!errors.firstName}
                        />
                        {errors.firstName && <p className="text-xs text-destructive">{errors.firstName}</p>}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="lastName">
                          {t("public.contact.last_name")} {required}
                        </Label>
                        <Input
                          id="lastName"
                          placeholder={t("public.contact.last_name_placeholder")}
                          value={form.lastName}
                          onChange={(e) => field("lastName", e.target.value)}
                          aria-invalid={!!errors.lastName}
                        />
                        {errors.lastName && <p className="text-xs text-destructive">{errors.lastName}</p>}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="email">
                        {t("public.contact.email")} {required}
                      </Label>
                      <Input
                        id="email"
                        type="email"
                        placeholder={t("public.contact.email_placeholder")}
                        value={form.email}
                        onChange={(e) => field("email", e.target.value)}
                        aria-invalid={!!errors.email}
                      />
                      {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="company">{t("public.contact.company_optional")}</Label>
                      <Input
                        id="company"
                        placeholder={t("public.contact.company_placeholder")}
                        value={form.company}
                        onChange={(e) => field("company", e.target.value)}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="subject">
                        {t("public.contact.subject")} {required}
                      </Label>
                      <Input
                        id="subject"
                        placeholder={t("public.contact.subject_placeholder")}
                        value={form.subject}
                        onChange={(e) => field("subject", e.target.value)}
                        aria-invalid={!!errors.subject}
                      />
                      {errors.subject && <p className="text-xs text-destructive">{errors.subject}</p>}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="message">
                        {t("public.contact.message")} {required}
                      </Label>
                      <Textarea
                        id="message"
                        placeholder={t("public.contact.message_placeholder")}
                        className="min-h-[120px]"
                        value={form.message}
                        onChange={(e) => field("message", e.target.value)}
                        aria-invalid={!!errors.message}
                      />
                      {errors.message && <p className="text-xs text-destructive">{errors.message}</p>}
                    </div>

                    {submitError && <p className="text-xs text-destructive">{submitError}</p>}

                    <Button type="submit" className="w-full" disabled={submitting}>
                      {submitting ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          {t("public.contact.sending")}
                        </>
                      ) : (
                        t("public.contact.send_message")
                      )}
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>

            <div className="space-y-8">
              <div>
                <h2 className="font-serif font-bold text-2xl mb-6">{t("public.contact.info_title")}</h2>
                <p className="text-muted-foreground leading-relaxed mb-8">{t("public.contact.info_description")}</p>
              </div>

              <div className="space-y-6">
                <Card className="border-0 shadow-sm">
                  <CardContent className="flex items-center space-x-4 p-6">
                    <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Mail className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-serif font-semibold">{t("public.contact.email_label")}</h3>
                      <p className="text-muted-foreground">
                        {process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@worksyncpro.com"}
                      </p>
                    </div>
                  </CardContent>
                </Card>

                {process.env.NEXT_PUBLIC_SUPPORT_PHONE && (
                  <Card className="border-0 shadow-sm">
                    <CardContent className="flex items-center space-x-4 p-6">
                      <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                        <Phone className="h-6 w-6 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-serif font-semibold">{t("public.contact.phone_label")}</h3>
                        <p className="text-muted-foreground">{process.env.NEXT_PUBLIC_SUPPORT_PHONE}</p>
                      </div>
                    </CardContent>
                  </Card>
                )}

                <Card className="border-0 shadow-sm">
                  <CardContent className="flex items-center space-x-4 p-6">
                    <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Clock className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-serif font-semibold">{t("public.contact.hours_label")}</h3>
                      <p className="text-muted-foreground">
                        {t("public.contact.hours_weekday")}
                        <br />
                        {t("public.contact.hours_weekend")}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="bg-muted/50 rounded-lg p-6">
                <h3 className="font-serif font-semibold mb-2">{t("public.contact.enterprise_title")}</h3>
                <p className="text-muted-foreground text-sm mb-4">{t("public.contact.enterprise_description")}</p>
                <Button variant="outline" className="bg-transparent" asChild>
                  <Link href="/contact?plan=enterprise">{t("public.contact.enterprise_button")}</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-20 px-4 bg-muted/30">
        <div className="container max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="font-serif font-bold text-3xl mb-4">{t("public.contact.faq_title")}</h2>
            <p className="text-muted-foreground text-lg">{t("public.contact.faq_subtitle")}</p>
          </div>

          <div className="space-y-6">
            {[1, 2, 3, 4].map((n) => (
              <Card key={n}>
                <CardHeader>
                  <CardTitle className="text-lg">{t(`public.contact.faq_${n}_q`)}</CardTitle>
                  <CardDescription>{t(`public.contact.faq_${n}_a`)}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}

export default function ContactPage() {
  const { t } = useTranslation()

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background">
          <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
        </div>
      }
    >
      <ContactPageContent />
    </Suspense>
  )
}
