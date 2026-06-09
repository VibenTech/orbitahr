export interface Plan {
  name: string
  tag: string
  perMo: number | null
  perAnnualMo: number | null
  maxSeats: number
  features: string[]
  cta: string
  href: string
  featured: boolean
}

export const plans: Plan[] = [
  {
    name: "Starter",
    tag: "For small teams",
    perMo: 9,
    perAnnualMo: 7,
    maxSeats: 50,
    features: ["Core HR & employee profiles", "Basic attendance tracking", "Standard payroll (1 country)", "Email support", "50GB document storage"],
    cta: "Book a demo",
    href: "/demo",
    featured: false,
  },
  {
    name: "Professional",
    tag: "Most popular",
    perMo: 25,
    perAnnualMo: 20,
    maxSeats: 500,
    features: ["Everything in Starter", "Advanced payroll (10 countries)", "GPS & biometric attendance", "AI-powered insights", "Priority support & 99.9% SLA", "Slack & Teams integrations"],
    cta: "Book a demo",
    href: "/demo",
    featured: true,
  },
  {
    name: "Enterprise",
    tag: "For large orgs",
    perMo: null,
    perAnnualMo: null,
    maxSeats: Infinity,
    features: ["Everything in Professional", "Unlimited employees", "Multi-currency payroll (50+)", "SSO (SAML/OIDC) + audit logs", "Dedicated CSM & onboarding", "Custom integrations & SLAs"],
    cta: "Contact sales",
    href: "/contact",
    featured: false,
  },
]
