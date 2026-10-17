import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { HomeHero } from "@/components/home-hero"
import { FaqItem } from "@/components/faq-accordion"
import { HomepageProductShowcase } from "@/components/homepage-product-showcase"
import { HomeAudienceCards } from "@/components/home-audience-cards"
import { HomeIntegrationsCarousel } from "@/components/home-integrations-carousel"
import { HomeTestimonialsCarousel } from "@/components/home-testimonials-carousel"

export const metadata: Metadata = {
  title: "OrbitaHR | HR, Attendance & Payroll",
  description: "Manage employees, attendance, leave and payroll in one connected workspace.",
}

const FAQS = [
  { q: "What does OrbitaHR include?", a: "OrbitaHR brings employee records, attendance, leave workflows, payroll preparation and talent tools into one workspace. Available features can depend on your plan and setup." },
  { q: "How does onboarding work?", a: "The team can walk through your employee data, policies, schedules and approval flows, then agree on setup steps for your workspace." },
  { q: "Can we import existing employee data?", a: "Bring your current data format to a product walkthrough. The team can review it with you and explain the import options available for your workspace." },
  { q: "How does employee self-service work?", a: "Employees can use their workspace to review information, check attendance, request leave and access payslips where those features are enabled." },
  { q: "What integrations are available?", a: "OrbitaHR supports calendar connections and attendance device workflows. The available options depend on your workspace; see Integrations or ask the team about a specific system." },
  { q: "How does pricing work?", a: "The Pricing page lists current plans and billing options. For a specific team setup, the team can help clarify which plan fits." },
]

export default function HomePage() {
  const showcaseUrl = process.env.TENANT_SHOWCASE_URL || (process.env.NODE_ENV === "production" ? `https://showcase.${process.env.BASE_DOMAIN || "orbitahr.app"}` : "http://localhost:3000")
  return (
    <main className="public-home home-reference-layout">
      <HomeHero />
      <HomeAudienceCards />

      <section className="home-tour-section" id="platform" aria-labelledby="home-tour-heading">
        <div className="container home-tour-grid">
          <div className="home-tour-copy home-section-intro reveal">
            <p className="home-eyebrow">One connected workspace</p>
            <h2 id="home-tour-heading">See how the work fits together.</h2>
            <p>From the first employee record to the next payroll run, give your team a clearer way to work. Choose a workflow and try it below.</p>
          </div>
          <HomepageProductShowcase showcaseUrl={showcaseUrl} />
        </div>
      </section>

      <HomeIntegrationsCarousel />
      <HomeTestimonialsCarousel />

      <section className="home-reference-faq" id="faq">
        <div className="container home-faq-container">
          <header className="home-section-heading home-section-intro reveal"><p className="home-eyebrow">A few useful details</p><h2>Questions before you choose?</h2><p>Find out how OrbitaHR can fit your team and its everyday workflows.</p></header>
          <div className="home-faq-list reveal">{FAQS.map(({ q, a }) => <FaqItem key={q} q={q} a={a} />)}</div>
          <p className="home-faq-contact">Still have questions? <Link href="/contact">Talk to our team <ArrowRight size={14} /></Link></p>
        </div>
      </section>

      <section className="home-reference-cta">
        <div className="container home-reference-cta-inner home-section-intro reveal">
          <p className="home-eyebrow">See OrbitaHR in context</p>
          <h2>Make more room for your people.</h2>
          <p>Walk through your team’s attendance, leave and payroll workflows with our team.</p>
          <div className="home-hero-actions"><Link className="home-primary-button" href="/demo">Book a Demo <ArrowRight size={16} /></Link><Link className="home-secondary-link" href="/pricing">View Pricing <ArrowRight size={15} /></Link></div>
        </div>
      </section>
    </main>
  )
}
