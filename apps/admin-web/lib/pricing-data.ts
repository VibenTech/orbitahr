export interface Plan {
  name: string
  tag: string
  perMo: number | null
  perAnnualMo: number | null
  maxSeats: number | null
  currency?: string
  billingBasis?: "PER_EMPLOYEE" | "FLAT_FEE"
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
    cta: "Book a Demo",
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
    cta: "Book a Demo",
    href: "/demo",
    featured: true,
  },
  {
    name: "Enterprise",
    tag: "For large orgs",
    perMo: null,
    perAnnualMo: null,
    maxSeats: null,
    features: ["Everything in Professional", "Unlimited employees", "Multi-currency payroll (50+)", "SSO (SAML/OIDC) + audit logs", "Dedicated CSM & onboarding", "Custom integrations & SLAs"],
    cta: "Contact Sales",
    href: "/contact",
    featured: false,
  },
]

export const pricingFeatureRows = [
  { category: "Core HR", features: [
    { name: "Employee profiles",         s: true,  p: true,  e: true  },
    { name: "Org chart & hierarchy",     s: true,  p: true,  e: true  },
    { name: "Document vault",            s: "50GB", p: "500GB", e: "Unlimited" },
    { name: "Custom employee fields",    s: "5",   p: "Unlimited", e: "Unlimited" },
    { name: "Self-service portal",       s: true,  p: true,  e: true  },
    { name: "Onboarding checklists",     s: false, p: true,  e: true  },
    { name: "Offboarding workflows",     s: false, p: true,  e: true  },
    { name: "Custom workflows",          s: false, p: false, e: true  },
  ]},
  { category: "Attendance & Scheduling", features: [
    { name: "Clock-in / clock-out",      s: true,  p: true,  e: true  },
    { name: "GPS geofencing",            s: false, p: true,  e: true  },
    { name: "Biometric sync",            s: false, p: true,  e: true  },
    { name: "Shift scheduling",          s: true,  p: true,  e: true  },
    { name: "Overtime rules",            s: false, p: true,  e: true  },
    { name: "Multi-location support",    s: false, p: true,  e: true  },
    { name: "Kiosk mode",                s: false, p: false, e: true  },
  ]},
  { category: "Leave Management", features: [
    { name: "Leave requests & approvals", s: true,  p: true,  e: true  },
    { name: "Leave policy builder",       s: "3 policies", p: "Unlimited", e: "Unlimited" },
    { name: "Leave balance tracking",     s: true,  p: true,  e: true  },
    { name: "Holiday calendar",           s: "1 region",   p: "5 regions",  e: "Unlimited"  },
    { name: "FMLA / statutory compliance",s: false, p: true,  e: true  },
    { name: "Carry-forward rules",        s: false, p: true,  e: true  },
  ]},
  { category: "Payroll", features: [
    { name: "Payroll processing",        s: true,  p: true,  e: true  },
    { name: "Tax auto-calculation",      s: "1 country", p: "10 countries", e: "50+ countries" },
    { name: "Payslip generation",        s: true,  p: true,  e: true  },
    { name: "Direct bank transfer",      s: false, p: true,  e: true  },
    { name: "Benefits management",       s: false, p: true,  e: true  },
    { name: "Multi-currency payroll",    s: false, p: false, e: true  },
    { name: "EOR / contractor payments", s: false, p: false, e: true  },
  ]},
  { category: "Recruitment & Hiring", features: [
    { name: "Job listings (public portal)", s: true,  p: true,  e: true  },
    { name: "Applicant tracking",           s: "50 apps/mo", p: "Unlimited", e: "Unlimited" },
    { name: "Interview scheduling",         s: false, p: true,  e: true  },
    { name: "Offer letter generation",      s: false, p: true,  e: true  },
    { name: "Branded careers page",         s: false, p: true,  e: true  },
    { name: "AI candidate scoring",         s: false, p: false, e: true  },
    { name: "Bulk hiring / high-volume",    s: false, p: false, e: true  },
  ]},
  { category: "Reporting & Analytics", features: [
    { name: "Standard reports",          s: true,  p: true,  e: true  },
    { name: "Export (CSV / Excel)",      s: true,  p: true,  e: true  },
    { name: "Custom report builder",     s: false, p: true,  e: true  },
    { name: "AI-powered insights",       s: false, p: true,  e: true  },
    { name: "Scheduled email reports",   s: false, p: true,  e: true  },
    { name: "Advanced BI / data warehouse export", s: false, p: false, e: true  },
    { name: "Dedicated analytics dashboard", s: false, p: false, e: true  },
  ]},
  { category: "Integrations & Security", features: [
    { name: "Slack & Teams integration", s: false, p: true,  e: true  },
    { name: "SSO (SAML/OIDC)",          s: false, p: false, e: true  },
    { name: "Custom API access",         s: false, p: true,  e: true  },
    { name: "Audit logs",                s: false, p: true,  e: true  },
    { name: "IP allowlisting",           s: false, p: false, e: true  },
    { name: "Custom data retention",     s: false, p: false, e: true  },
  ]},
  { category: "Support & Services", features: [
    { name: "Documentation & help center", s: true, p: true, e: true  },
    { name: "Community forum",             s: true, p: true, e: true  },
    { name: "Email support",               s: true, p: true, e: true  },
    { name: "Priority support (SLA 4hr)", s: false, p: true, e: true  },
    { name: "Onboarding session",          s: false, p: "1 session", e: "Dedicated CSM" },
    { name: "Custom SLA (99.99% uptime)", s: false, p: false, e: true  },
    { name: "24/7 phone & Slack support", s: false, p: false, e: true  },
    { name: "Custom implementation plan", s: false, p: false, e: true  },
  ]},
]

export const pricingFaqs = [
  { q: "How do I get started?", a: "Book a demo with our team and we'll walk you through the platform, answer your questions, and set up your workspace — all in under an hour." },
  { q: "Can I switch plans later?", a: "Absolutely. You can upgrade or downgrade at any time from your workspace settings. Billing is prorated automatically." },
  { q: "What counts as an 'employee' for billing?", a: "Any active user in your workspace — employees, managers, and HR admins. Deactivated accounts don't count toward your seat limit." },
  { q: "Do you offer discounts for non-profits or startups?", a: "Yes — we have a 50% non-profit discount and a startup program for companies under Series A with fewer than 50 employees. Contact us to apply." },
  { q: "How does the annual billing discount work?", a: "Paying annually gives you 20% off compared to monthly billing. Your subscription is charged once per year at the discounted rate." },
  { q: "Is my data secure?", a: "We protect data with encryption at rest (AES-256) and in transit (TLS 1.3), role-based access controls, and regular security reviews." },
  { q: "Can I export my data if I cancel?", a: "Yes. You can export all your data in CSV or JSON format at any time, including after cancellation. We retain data for 90 days post-cancellation." },
  { q: "Do you offer implementation support?", a: "All plans include access to our onboarding docs and community. Professional includes a dedicated onboarding session, and Enterprise includes a dedicated CSM and custom implementation plan." },
]
