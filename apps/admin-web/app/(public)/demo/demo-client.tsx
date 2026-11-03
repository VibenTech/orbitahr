"use client"

import type { PublishedCmsPage } from "@/lib/cms-public"
import { applyCmsFormValidation, clearCmsFormValidation } from '@/lib/cms-form-validation'

import { useState } from "react"
import Link from "next/link"
import { ArrowRight, Check, CheckCircle, Globe, Loader2, Lock, Shield } from "lucide-react"

export default function DemoPage({ page: cms }: { page: PublishedCmsPage }) {
  const benefits = cms?.content.sections.find((section) => section.id === 'demo-benefits')
  const agenda = cms?.content.sections.find((section) => section.id === 'demo-agenda')
  const formCopy = cms.content.sections.find((section) => section.id === 'demo-form-copy')
  const copy = (key: string) => formCopy?.items?.find((item) => item.id === key)?.body ?? ''
  const listCopy = (key: string) => copy(key).split('\n').map((value) => value.trim()).filter(Boolean)
  const teamSizes = listCopy('teamSizeOptions')
  const interestsList = listCopy('interestOptions')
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
            form.role ? `${copy('roleSummaryPrefix')} ${form.role}` : "",
            interests.length ? `${copy('interestsSummaryPrefix')} ${interests.join(", ")}` : "",
            form.message,
          ].filter(Boolean).join("\n") || undefined,
        }),
      })
      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error((data as { error?: string }).error || copy('errorMessage'))
      }
      setStatus("success")
    } catch {
      setError(copy('errorMessage'))
      setStatus("idle")
    }
  }

  return (
    <main className="demo-page">
      <div className="demo-layout">
        <section className="demo-intro" aria-labelledby="demo-title">
          <span className="demo-eyebrow"><span className="demo-status-dot" /> {cms?.title || ''}</span>
          <h1 id="demo-title">{cms?.content.hero.heading || ''}</h1>
          <p className="demo-intro-copy">{cms?.content.hero.description || ''}</p>

          <ul className="demo-benefits">
            {(benefits?.body.split('\n').filter(Boolean) ?? []).map((benefit) => (
              <li key={benefit}><span className="demo-check"><Check size={13} strokeWidth={3} /></span>{benefit}</li>
            ))}
          </ul>

          <div className="demo-quote">
            <h2>{agenda?.title || ''}</h2>
            <ul>
              {(agenda?.body.split('\n').filter(Boolean) ?? []).map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>

          <div className="demo-trust-list" aria-label={copy('trustLabel')}>
            {[
              { Icon: Lock, label: copy('encryptionLabel') },
              { Icon: Globe, label: copy('complianceLabel') },
            ].map(({ Icon, label }) => (
              <span key={label}><Icon size={15} aria-hidden="true" />{label}</span>
            ))}
          </div>
        </section>

        <section className="demo-form-card" aria-labelledby="demo-form-title">
          {status === "success" ? (
            <div className="demo-success">
              <span className="demo-success-icon"><CheckCircle size={34} /></span>
              <h2>{copy('successTitle')}</h2>
              <p>{copy('successBody')}</p>
              <Link href="/" className="btn-primary">{copy('backHomeLabel')} <ArrowRight size={16} /></Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} onInvalidCapture={(event) => applyCmsFormValidation(event.target, copy('requiredFieldMessage'), copy('invalidEmailMessage'))} onInputCapture={(event) => clearCmsFormValidation(event.target)} className="demo-form">
              <div className="demo-form-heading">
                <span className="demo-form-step">{copy('stepLabel')}</span>
                <h2 id="demo-form-title">{copy('formHeading')}</h2>
                <p>{copy('formIntro')}</p>
              </div>

              <div className="demo-fields-grid">
                <label className="demo-field">{copy('nameLabel')} <span>*</span>
                  <input type="text" autoComplete="name" required value={form.name} onChange={(event) => setForm((previous) => ({ ...previous, name: event.target.value }))} />
                </label>
                <label className="demo-field">{copy('emailLabel')} <span>*</span>
                  <input type="email" autoComplete="email" required value={form.email} onChange={(event) => setForm((previous) => ({ ...previous, email: event.target.value }))} />
                </label>
                <label className="demo-field">{copy('companyLabel')} <span>*</span>
                  <input type="text" autoComplete="organization" required value={form.company} onChange={(event) => setForm((previous) => ({ ...previous, company: event.target.value }))} />
                </label>
                <label className="demo-field">{copy('roleLabel')}
                  <input type="text" autoComplete="organization-title" value={form.role} onChange={(event) => setForm((previous) => ({ ...previous, role: event.target.value }))} />
                </label>
              </div>

              <fieldset className="demo-choice-group">
                <legend>{copy('teamSizeLabel')}</legend>
                <div className="demo-choice-list">
                  {teamSizes.map((size) => (
                    <button key={size} type="button" aria-pressed={teamSize === size} className={`demo-choice${teamSize === size ? " is-selected" : ""}`} onClick={() => setTeamSize(size)}>{size}</button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="demo-choice-group">
                <legend>{copy('interestsLabel')} <span>{copy('interestsHint')}</span></legend>
                <div className="demo-choice-list demo-interest-list">
                  {interestsList.map((interest) => {
                    const selected = interests.includes(interest)
                    return <button key={interest} type="button" aria-pressed={selected} className={`demo-choice${selected ? " is-selected" : ""}`} onClick={() => toggleInterest(interest)}>{selected && <Check size={13} aria-hidden="true" />}{interest}</button>
                  })}
                </div>
              </fieldset>

              <label className="demo-field">{copy('messageLabel')}
                <textarea rows={3} value={form.message} onChange={(event) => setForm((previous) => ({ ...previous, message: event.target.value }))} />
              </label>

                {error && <p className="demo-form-error" role="alert">{error || copy('errorMessage')}</p>}
              <button type="submit" disabled={status === "loading"} className="btn-primary demo-submit">
                {status === "loading" ? <><Loader2 size={17} className="demo-spinner" /> {copy('submittingLabel')}</> : <>{copy('submitLabel')} <ArrowRight size={17} /></>}
              </button>
              <p className="demo-privacy">{copy('privacyText')}</p>
            </form>
          )}
        </section>
      </div>

    </main>
  )
}
