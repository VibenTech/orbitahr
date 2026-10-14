"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowRight, Check, CheckCircle, Globe, Loader2, Lock, Shield, Star } from "lucide-react"

const TEAM_SIZES = ["1–10", "11–50", "51–200", "201–500", "500+"]
const INTERESTS = ["Employee Management", "Payroll & Benefits", "Attendance Tracking", "Leave Management", "Project Management", "Recruitment & Hiring"]
const BENEFITS = [
  "30-minute live walkthrough of the platform",
  "Tailored to your industry and team size",
  "Q&A with a product specialist",
  "Pricing and implementation discussion",
]
export default function DemoPage() {
  const [teamSize, setTeamSize] = useState("")
  const [interests, setInterests] = useState<string[]>([])
  const [form, setForm] = useState({ name: "", email: "", company: "", role: "", message: "" })
  const [status, setStatus] = useState<"idle" | "loading" | "success">("idle")
  const [error, setError] = useState("")

  const toggleInterest = (interest: string) => setInterests((previous) =>
    previous.includes(interest) ? previous.filter((item) => item !== interest) : [...previous, interest],
  )

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setStatus("loading")
    setError("")
    try {
      const response = await fetch("/api/public/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactName: form.name,
          email: form.email,
          companyName: form.company,
          companySize: teamSize || undefined,
          message: [
            form.role ? `Role: ${form.role}` : "",
            interests.length ? `Interests: ${interests.join(", ")}` : "",
            form.message,
          ].filter(Boolean).join("\n") || undefined,
        }),
      })
      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error((data as { error?: string }).error || "Something went wrong. Please try again.")
      }
      setStatus("success")
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Something went wrong. Please try again.")
      setStatus("idle")
    }
  }

  return (
    <main className="demo-page">
      <div className="demo-layout">
        <section className="demo-intro" aria-labelledby="demo-title">
          <span className="demo-eyebrow"><span className="demo-status-dot" /> Book a demo</span>
          <h1 id="demo-title">See OrbitaHR in action <span>live.</span></h1>
          <p className="demo-intro-copy">Meet with a product specialist to see how OrbitaHR can simplify your people operations.</p>

          <ul className="demo-benefits">
            {BENEFITS.map((benefit) => (
              <li key={benefit}><span className="demo-check"><Check size={13} strokeWidth={3} /></span>{benefit}</li>
            ))}
          </ul>

          <div className="demo-quote">
            <div className="demo-stars" aria-label="5 out of 5 stars">
              {Array.from({ length: 5 }, (_, index) => <Star key={index} size={14} fill="currentColor" aria-hidden="true" />)}
            </div>
            <blockquote>“Best demo experience I've had with any HR software. They knew our industry cold.”</blockquote>
            <p>Priya S. <span>· HR Director, Nexus Fintech</span></p>
          </div>

          <div className="demo-trust-list" aria-label="Security and compliance">
            {[
              { Icon: Shield, label: "SOC 2 Type II" },
              { Icon: Lock, label: "AES-256 Encrypted" },
              { Icon: Globe, label: "GDPR Compliant" },
            ].map(({ Icon, label }) => (
              <span key={label}><Icon size={15} aria-hidden="true" />{label}</span>
            ))}
          </div>
        </section>

        <section className="demo-form-card" aria-labelledby="demo-form-title">
          {status === "success" ? (
            <div className="demo-success">
              <span className="demo-success-icon"><CheckCircle size={34} /></span>
              <h2>You're booked!</h2>
              <p>Check your inbox for a calendar invite. Our team will reach out within 2 hours to confirm the details and learn more about your needs.</p>
              <Link href="/" className="btn-primary">Back to home <ArrowRight size={16} /></Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="demo-form">
              <div className="demo-form-heading">
                <span className="demo-form-step">1 <span>of</span> 1</span>
                <h2 id="demo-form-title">Tell us about yourself</h2>
                <p>We’ll tailor the walkthrough to your team.</p>
              </div>

              <div className="demo-fields-grid">
                <label className="demo-field">Full name <span>*</span>
                  <input type="text" autoComplete="name" required value={form.name} onChange={(event) => setForm((previous) => ({ ...previous, name: event.target.value }))} />
                </label>
                <label className="demo-field">Work email <span>*</span>
                  <input type="email" autoComplete="email" required value={form.email} onChange={(event) => setForm((previous) => ({ ...previous, email: event.target.value }))} />
                </label>
                <label className="demo-field">Company name <span>*</span>
                  <input type="text" autoComplete="organization" required value={form.company} onChange={(event) => setForm((previous) => ({ ...previous, company: event.target.value }))} />
                </label>
                <label className="demo-field">Your role
                  <input type="text" autoComplete="organization-title" value={form.role} onChange={(event) => setForm((previous) => ({ ...previous, role: event.target.value }))} />
                </label>
              </div>

              <fieldset className="demo-choice-group">
                <legend>Team size</legend>
                <div className="demo-choice-list">
                  {TEAM_SIZES.map((size) => (
                    <button key={size} type="button" aria-pressed={teamSize === size} className={`demo-choice${teamSize === size ? " is-selected" : ""}`} onClick={() => setTeamSize(size)}>{size}</button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="demo-choice-group">
                <legend>What are you most interested in? <span>(select all that apply)</span></legend>
                <div className="demo-choice-list demo-interest-list">
                  {INTERESTS.map((interest) => {
                    const selected = interests.includes(interest)
                    return <button key={interest} type="button" aria-pressed={selected} className={`demo-choice${selected ? " is-selected" : ""}`} onClick={() => toggleInterest(interest)}>{selected && <Check size={13} aria-hidden="true" />}{interest}</button>
                  })}
                </div>
              </fieldset>

              <label className="demo-field">Anything specific you'd like to cover?
                <textarea rows={3} value={form.message} onChange={(event) => setForm((previous) => ({ ...previous, message: event.target.value }))} />
              </label>

              {error && <p className="demo-form-error" role="alert">{error}</p>}
              <button type="submit" disabled={status === "loading"} className="btn-primary demo-submit">
                {status === "loading" ? <><Loader2 size={17} className="demo-spinner" /> Booking your demo…</> : <>Book My Demo <ArrowRight size={17} /></>}
              </button>
              <p className="demo-privacy">No spam, ever. We’ll only use this to reach you about your demo.</p>
            </form>
          )}
        </section>
      </div>

    </main>
  )
}
