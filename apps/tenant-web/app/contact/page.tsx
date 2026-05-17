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

const CONTACT_PLAN_LABELS: Record<string, string> = {
  starter: "Starter",
  professional: "Professional",
  enterprise: "Enterprise",
}

function ContactPageContent() {
  const searchParams = useSearchParams()
  const prefilledFromPlan = useRef(false)
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", company: "", subject: "", message: "" })
  const [errors, setErrors] = useState<Partial<typeof form>>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    if (prefilledFromPlan.current) return
    const raw = searchParams.get("plan")?.toLowerCase().trim()
    if (!raw) return
    prefilledFromPlan.current = true
    const label = CONTACT_PLAN_LABELS[raw] ?? raw
    setForm((f) => ({
      ...f,
      subject: `WorkSyncPro inquiry — ${label} plan`,
      message: `I'm interested in the ${label} plan for WorkSyncPro.\n\n`,
    }))
  }, [searchParams])

  function validate() {
    const e: Partial<typeof form> = {}
    if (!form.firstName.trim()) e.firstName = "First name is required"
    if (!form.lastName.trim()) e.lastName = "Last name is required"
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = "Valid email is required"
    if (!form.subject.trim()) e.subject = "Subject is required"
    if (!form.message.trim() || form.message.length < 10) e.message = "Message must be at least 10 characters"
    return e
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setErrors(errs); return }
    setSubmitting(true)
    setErrors({})
    try {
      const resp = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await resp.json().catch(() => ({}))
      if (!resp.ok) {
        setErrors({ message: data.message || 'Failed to send message. Please try again.' })
        return
      }
      setSubmitted(true)
    } catch {
      setErrors({ message: 'Network error. Please try again.' })
    } finally {
      setSubmitting(false)
    }
  }

  function field(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }))
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }))
  }
  return (
    <div className="min-h-screen bg-background">
      {/* Navigation Header */}
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center">
            <img 
              src="/logo.png" 
              alt="WorkSyncPro" 
              className="h-8 w-auto"
            />
          </div>

          <nav className="hidden md:flex items-center space-x-6">
            <Link href="/" className="text-muted-foreground hover:text-primary transition-colors">
              Home
            </Link>
            <Link href="/features" className="text-muted-foreground hover:text-primary transition-colors">
              Features
            </Link>
            <Link href="/pricing" className="text-muted-foreground hover:text-primary transition-colors">
              Pricing
            </Link>
            <Link href="/about" className="text-muted-foreground hover:text-primary transition-colors">
              About
            </Link>
            <Link href="/contact" className="text-foreground hover:text-primary transition-colors">
              Contact
            </Link>
          </nav>

          <div className="flex items-center space-x-3">
            <Button variant="ghost" asChild>
              <Link href="/login">Login</Link>
            </Button>
            <Button asChild>
              <Link href="/signup">Get Started</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20 px-4">
        <div className="container max-w-4xl mx-auto text-center">
          <Badge variant="secondary" className="mb-6">
            Get In Touch
          </Badge>
          <h1 className="font-serif font-bold text-4xl md:text-5xl mb-6">Contact Our Team</h1>
          <p className="text-xl text-muted-foreground mb-8 leading-relaxed">
            Have questions about WorkSyncPro? We're here to help. Reach out to our team and we'll get back to you within
            24 hours.
          </p>
        </div>
      </section>

      {/* Contact Form & Info */}
      <section className="py-12 px-4">
        <div className="container max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12">
            {/* Contact Form */}
            <Card>
              <CardHeader>
                <CardTitle className="font-serif text-2xl">Send us a message</CardTitle>
                <CardDescription>Fill out the form below and we'll get back to you soon.</CardDescription>
              </CardHeader>
              <CardContent>
                {submitted ? (
                  <div className="flex flex-col items-center gap-3 py-10 text-center">
                    <CheckCircle2 className="h-12 w-12 text-primary" />
                    <p className="font-semibold text-lg">Message sent!</p>
                    <p className="text-sm text-muted-foreground">We'll get back to you within 1–2 business days.</p>
                    <Button variant="outline" size="sm" onClick={() => { setSubmitted(false); setForm({ firstName: "", lastName: "", email: "", company: "", subject: "", message: "" }) }}>
                      Send another
                    </Button>
                  </div>
                ) : (
                  <form className="space-y-6" onSubmit={handleSubmit} noValidate>
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="firstName">First Name <span className="text-destructive">*</span></Label>
                        <Input id="firstName" placeholder="John" value={form.firstName} onChange={(e) => field("firstName", e.target.value)} aria-invalid={!!errors.firstName} />
                        {errors.firstName && <p className="text-xs text-destructive">{errors.firstName}</p>}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="lastName">Last Name <span className="text-destructive">*</span></Label>
                        <Input id="lastName" placeholder="Doe" value={form.lastName} onChange={(e) => field("lastName", e.target.value)} aria-invalid={!!errors.lastName} />
                        {errors.lastName && <p className="text-xs text-destructive">{errors.lastName}</p>}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="email">Email <span className="text-destructive">*</span></Label>
                      <Input id="email" type="email" placeholder="john@company.com" value={form.email} onChange={(e) => field("email", e.target.value)} aria-invalid={!!errors.email} />
                      {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="company">Company (Optional)</Label>
                      <Input id="company" placeholder="Your Company Name" value={form.company} onChange={(e) => field("company", e.target.value)} />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="subject">Subject <span className="text-destructive">*</span></Label>
                      <Input id="subject" placeholder="How can we help you?" value={form.subject} onChange={(e) => field("subject", e.target.value)} aria-invalid={!!errors.subject} />
                      {errors.subject && <p className="text-xs text-destructive">{errors.subject}</p>}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="message">Message <span className="text-destructive">*</span></Label>
                      <Textarea id="message" placeholder="Tell us more about your inquiry..." className="min-h-[120px]" value={form.message} onChange={(e) => field("message", e.target.value)} aria-invalid={!!errors.message} />
                      {errors.message && <p className="text-xs text-destructive">{errors.message}</p>}
                    </div>

                    <Button type="submit" className="w-full" disabled={submitting}>
                      {submitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Sending…</> : "Send Message"}
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>

            {/* Contact Information */}
            <div className="space-y-8">
              <div>
                <h2 className="font-serif font-bold text-2xl mb-6">Get in touch</h2>
                <p className="text-muted-foreground leading-relaxed mb-8">
                  We're here to help you succeed with WorkSyncPro. Whether you have questions about features, need
                  technical support, or want to discuss enterprise solutions, our team is ready to assist.
                </p>
              </div>

              <div className="space-y-6">
                <Card className="border-0 shadow-sm">
                  <CardContent className="flex items-center space-x-4 p-6">
                    <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Mail className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-serif font-semibold">Email</h3>
                      <p className="text-muted-foreground">{process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'support@worksyncpro.com'}</p>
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
                        <h3 className="font-serif font-semibold">Phone</h3>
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
                      <h3 className="font-serif font-semibold">Business Hours</h3>
                      <p className="text-muted-foreground">
                        Monday - Friday: 9:00 AM - 6:00 PM PST
                        <br />
                        Weekend: Emergency support only
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="bg-muted/50 rounded-lg p-6">
                <h3 className="font-serif font-semibold mb-2">Enterprise Sales</h3>
                <p className="text-muted-foreground text-sm mb-4">
                  Looking for a custom solution for your large organization? Our enterprise team can help.
                </p>
                <Button variant="outline" className="bg-transparent" asChild>
                  <Link href="/contact?plan=enterprise">Contact Enterprise Sales</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-20 px-4 bg-muted/30">
        <div className="container max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="font-serif font-bold text-3xl mb-4">Frequently Asked Questions</h2>
            <p className="text-muted-foreground text-lg">Quick answers to common questions</p>
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">How quickly can I get started?</CardTitle>
                <CardDescription>
                  You can sign up and start using WorkSyncPro immediately. Our setup wizard will guide you through the
                  initial configuration in under 10 minutes.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Do you offer training and onboarding?</CardTitle>
                <CardDescription>
                  Yes! We provide comprehensive onboarding for all new customers, including training sessions, resource
                  materials, and ongoing support to ensure your success.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Can I migrate data from my current HR system?</CardTitle>
                <CardDescription>
                  Absolutely. Our team can help you migrate data from most popular HR systems. We provide migration
                  tools and dedicated support to ensure a smooth transition.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">What kind of support do you provide?</CardTitle>
                <CardDescription>
                  We offer multiple support channels including email, phone, and live chat. Enterprise customers get
                  priority support with dedicated account managers and 24/7 availability.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </section>
    </div>
  )
}

export default function ContactPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background">
          <p className="text-sm text-muted-foreground">Loading…</p>
        </div>
      }
    >
      <ContactPageContent />
    </Suspense>
  )
}
