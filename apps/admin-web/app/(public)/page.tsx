import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, ArrowUpRight, CalendarDays, Check, Clock3, FileText, ShieldCheck, Smartphone, Users, WalletCards } from "lucide-react"
import { FaqItem } from "@/components/faq-accordion"
import { HomepageProductShowcase } from "@/components/homepage-product-showcase"

export const metadata: Metadata = {
  title: "OrbitaHR | HR, Attendance & Payroll",
  description: "Manage employee records, attendance, leave and payroll preparation in one connected HR workspace.",
}

const WORKFLOW = [
  {
    number: "01",
    icon: Clock3,
    title: "Capture attendance",
    body: "Employees record their working time, while HR gets a clear view of the day’s attendance.",
    points: ["Daily attendance overview", "Exceptions to review"],
  },
  {
    number: "02",
    icon: CalendarDays,
    title: "Review changes",
    body: "Managers and HR can review leave, missing entries and overtime before they move forward.",
    points: ["Leave requests", "Attendance adjustments"],
  },
  {
    number: "03",
    icon: WalletCards,
    title: "Prepare payroll",
    body: "Use reviewed employee and time information as a clearer starting point for payroll.",
    points: ["Review payroll inputs", "Prepare the next run"],
  },
]

const FAQS = [
  {
    q: "Can we import our existing employee data?",
    a: "Bring your current employee records to a demo. The team can review your format and talk through the available import approach for your workspace.",
  },
  {
    q: "How does pricing work?",
    a: "The pricing page shows the current plans and options. If you have a larger or more specific setup, the team can discuss it with you.",
  },
  {
    q: "Which attendance devices or methods are supported?",
    a: "Available attendance methods depend on your setup. Tell us which devices or workflows you use and we’ll confirm what OrbitaHR supports today.",
  },
  {
    q: "Which countries’ payroll requirements are supported?",
    a: "Payroll support depends on your country and configuration. We’ll confirm the current coverage for the locations where your team operates.",
  },
  {
    q: "Can managers review employee requests?",
    a: "Managers can take part in configurable approval workflows for requests such as leave. The exact steps can be tailored to your team’s process.",
  },
  {
    q: "What onboarding support is included?",
    a: "In a product walkthrough, the team can discuss workspace setup, policies, employee data and the rollout steps that fit your needs.",
  },
  {
    q: "Can we export our data?",
    a: "OrbitaHR includes data export options. Talk with the team about the information you need and the available export formats for your workspace.",
  },
]

function EmployeeSelfServicePreview() {
  return (
    <div className="home-self-service-visual" aria-label="Illustrative employee self-service preview">
      <div className="home-phone-frame">
        <div className="home-phone-camera" />
        <div className="home-phone-content">
          <div className="home-phone-top"><span>OrbitaHR</span><span className="home-phone-avatar">AM</span></div>
          <p className="home-phone-greeting">Good morning, Alex</p>
          <p className="home-phone-date">Your workday at a glance</p>

          <div className="home-phone-attendance">
            <span><Clock3 size={14} /> Today’s attendance</span>
            <strong><i /> Checked in</strong>
            <small>08:54 AM · Sample workspace</small>
          </div>

          <div className="home-phone-section-head"><strong>Quick actions</strong><span>View all</span></div>
          <div className="home-phone-actions">
            <span><CalendarDays size={15} /> Request leave <ArrowUpRight size={13} /></span>
            <span><FileText size={15} /> View payslip <ArrowUpRight size={13} /></span>
          </div>

          <div className="home-phone-request">
            <span className="home-phone-request-icon"><CalendarDays size={15} /></span>
            <span><small>Leave request</small><strong>Awaiting review</strong></span>
            <ArrowUpRight size={14} />
          </div>
          <div className="home-phone-nav"><span>Home</span><span>Attendance</span><span>Profile</span></div>
        </div>
      </div>
      <p className="home-visual-caption"><Smartphone size={14} /> A clear view of everyday employee tasks</p>
    </div>
  )
}

export default function HomePage() {
  return (
    <main className="public-home">
      <section className="home-hero">
        <div className="container home-hero-grid">
          <div className="home-hero-copy">
            <p className="home-eyebrow"><span /> HR · Attendance · Payroll</p>
            <h1>Less HR admin.<br /><em>More time for your people.</em></h1>
            <p className="home-hero-description">
              Manage employee records, attendance, leave and payroll preparation in one connected workspace—so your team spends less time chasing updates.
            </p>
            <div className="home-hero-actions">
              <Link className="home-primary-button" href="/demo">Book a demo <ArrowRight size={16} aria-hidden="true" /></Link>
              <Link className="home-secondary-link" href="#platform">Explore the platform <ArrowRight size={15} aria-hidden="true" /></Link>
            </div>
            <p className="home-hero-note"><Check size={14} aria-hidden="true" /> Employee records, time and leave, and payroll preparation</p>
          </div>
          <HomepageProductShowcase />
        </div>
      </section>

      <section className="home-capability-strip" aria-label="OrbitaHR capabilities">
        <div className="container home-capability-inner">
          <span className="home-capability-label">One workspace for everyday HR</span>
          <span><Users size={16} /> Employee records</span>
          <span><Clock3 size={16} /> Attendance and shifts</span>
          <span><CalendarDays size={16} /> Leave and approvals</span>
          <span><WalletCards size={16} /> Payroll preparation</span>
        </div>
      </section>

      <section className="home-workflow-section" id="platform">
        <div className="container">
          <div className="home-section-heading">
            <p className="home-eyebrow">A connected HR workflow</p>
            <h2>From the workday to payroll preparation.</h2>
            <p>See how everyday people operations can move through one clear process.</p>
          </div>
          <div className="home-workflow-grid">
            {WORKFLOW.map(({ number, icon: Icon, title, body, points }) => (
              <article className="home-workflow-card" key={number}>
                <div className="home-workflow-card-top"><span>{number}</span><Icon size={19} aria-hidden="true" /></div>
                <h3>{title}</h3>
                <p>{body}</p>
                <ul>{points.map(point => <li key={point}><Check size={13} aria-hidden="true" />{point}</li>)}</ul>
              </article>
            ))}
          </div>
          <p className="home-workflow-note">Available workflows depend on your workspace setup and payroll configuration.</p>
        </div>
      </section>

      <section className="home-self-service-section">
        <div className="container home-self-service-grid">
          <div className="home-self-service-copy">
            <p className="home-eyebrow">Employee self-service</p>
            <h2>Give employees answers without another HR message.</h2>
            <p>Make common tasks easier to find, from checking attendance to requesting leave and accessing payslips.</p>
            <ul className="home-check-list">
              <li><Check size={15} /> Request leave and follow its status</li>
              <li><Check size={15} /> Review attendance information</li>
              <li><Check size={15} /> Find payslips in the employee workspace</li>
            </ul>
            <p className="home-self-service-note">Managers can review requests through the configured approval process.</p>
            <Link href="/products/employee-directory" className="home-text-link">Explore employee tools <ArrowRight size={15} /></Link>
          </div>
          <EmployeeSelfServicePreview />
        </div>
      </section>

      <section className="home-setup-section">
        <div className="container home-setup-grid">
          <div className="home-setup-intro">
            <p className="home-eyebrow">A useful first conversation</p>
            <h2>Start with the way your team works today.</h2>
            <p>Walk through your current process with the OrbitaHR team and focus on the parts of the platform that matter to you.</p>
            <Link href="/demo" className="home-text-link">Talk through your workflow <ArrowRight size={15} /></Link>
          </div>
          <div className="home-setup-steps">
            <article><span>1</span><div><h3>Bring your questions</h3><p>Share the tools, policies and day-to-day tasks your team manages.</p></div></article>
            <article><span>2</span><div><h3>Explore relevant modules</h3><p>Review employee records, attendance, leave and payroll workflows.</p></div></article>
            <article><span>3</span><div><h3>Discuss your rollout</h3><p>Confirm setup needs, supported connections and next steps together.</p></div></article>
          </div>
        </div>
      </section>

      <section className="home-buying-section">
        <div className="container home-buying-grid">
          <article className="home-buying-card">
            <span className="home-buying-icon"><ShieldCheck size={19} /></span>
            <h2>Security information</h2>
            <p>Review the safeguards and privacy information available for OrbitaHR.</p>
            <Link href="/security">Read about security <ArrowRight size={14} /></Link>
          </article>
          <article className="home-buying-card">
            <span className="home-buying-icon"><ArrowUpRight size={19} /></span>
            <h2>Supported connections</h2>
            <p>See the current integration options and how to ask about a connection.</p>
            <Link href="/integrations">Explore integrations <ArrowRight size={14} /></Link>
          </article>
          <article className="home-buying-card home-pricing-card">
            <span className="home-buying-icon"><FileText size={19} /></span>
            <h2>Pricing that’s easy to compare</h2>
            <p>Review current plan options and bring any specific requirements to the team.</p>
            <Link href="/pricing">View pricing <ArrowRight size={14} /></Link>
          </article>
        </div>
      </section>

      <section className="home-faq-section" id="faq">
        <div className="container home-faq-container">
          <div className="home-section-heading">
            <p className="home-eyebrow">Questions before you choose?</p>
            <h2>Useful details for your next step.</h2>
          </div>
          <div className="home-faq-list">
            {FAQS.map(({ q, a }) => <FaqItem key={q} q={q} a={a} />)}
          </div>
          <p className="home-faq-contact">Still have questions? <Link href="/contact">Talk to our team <ArrowRight size={14} /></Link></p>
        </div>
      </section>

      <section className="home-final-cta">
        <div className="container home-final-cta-inner">
          <div>
            <p className="home-eyebrow">Have a workflow in mind?</p>
            <h2>Let’s talk through what your team needs.</h2>
            <p>Tell us what you’re looking to improve, and we’ll point you to the relevant parts of OrbitaHR.</p>
          </div>
          <Link className="home-primary-button" href="/contact">Talk to our team <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
      </section>
    </main>
  )
}
