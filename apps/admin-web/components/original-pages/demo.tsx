"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowRight, Check, CheckCircle, Globe, Loader2, Lock, Shield } from "lucide-react"
import type { PublishedCmsPage } from '@/lib/cms-public'
import { originalText } from '@/lib/cms-original-content'

/** Original pre-CMS markup; only content values are CMS-backed. */
export default function OriginalPage({ page }: { page: PublishedCmsPage }) {
  const text = (key: string) => originalText(page, "demo", key)


const TEAM_SIZES = [text("copy-3aec9cdaa1b7"), text("copy-8eb421345d71"), text("copy-8acec79a3704"), text("copy-84f974740204"), text("copy-3d5e9acf0f56")]

const INTERESTS = [text("copy-32bce1fa5d08"), text("copy-7552a4a5f510"), text("copy-774b25944540"), text("copy-5cff70f0505b"), text("copy-58a34ff5ee9e"), text("copy-347810f79910")]

const BENEFITS = [
  text("copy-143e1015e028"),
  text("copy-c32da64260c9"),
  text("copy-19004eba723e"),
  text("copy-2e247afed389"),
]

function OriginalView() {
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
        throw new Error((data as { error?: string }).error || text("demo-error"))
      }
      setStatus("success")
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : text("demo-error"))
      setStatus("idle")
    }
  }

  return (
    <main className="demo-page">
      <div className="demo-layout">
        <section className="demo-intro" aria-labelledby="demo-title">
          <span className="demo-eyebrow"><span className="demo-status-dot" /> {text("copy-f149d8534427")}</span>
          <h1 id="demo-title">{text("copy-2bdd851b8a8a")}<span>{text("copy-0d9785188b68")}</span></h1>
          <p className="demo-intro-copy">{text("copy-0b7f0cb30132")}</p>

          <ul className="demo-benefits">
            {BENEFITS.map((benefit) => (
              <li key={benefit}><span className="demo-check"><Check size={13} strokeWidth={3} /></span>{benefit}</li>
            ))}
          </ul>

          <div className="demo-quote">
            <h2>{text("copy-053f28692234")}</h2>
            <ul>
              <li>{text("copy-5085dc8fb388")}</li>
              <li>{text("copy-267811f7d873")}</li>
              <li>{text("copy-4f9b3c6f1626")}</li>
            </ul>
          </div>

          <div className="demo-trust-list" aria-label={text("copy-89b053166317")}>
            {[
              { Icon: Lock, label: text("copy-199767bcf69f") },
              { Icon: Globe, label: text("copy-38e15dae18fa") },
            ].map(({ Icon, label }) => (
              <span key={label}><Icon size={15} aria-hidden="true" />{label}</span>
            ))}
          </div>
        </section>

        <section className="demo-form-card" aria-labelledby="demo-form-title">
          {status === "success" ? (
            <div className="demo-success">
              <span className="demo-success-icon"><CheckCircle size={34} /></span>
              <h2>{text("copy-50c751be20a5")}</h2>
              <p>{text("copy-e3fd509687fb")}</p>
              <Link href={text("url-8a5edab28263")} className="btn-primary">{text("copy-01f639e62caa")}<ArrowRight size={16} /></Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="demo-form">
              <div className="demo-form-heading">
                <span className="demo-form-step">{text("copy-0fc516568619")}<span>{text("copy-28391d3bc64e")}</span> {text("copy-6b86b273ff34")}</span>
                <h2 id="demo-form-title">{text("copy-eb06cdfb64b0")}</h2>
                <p>{text("copy-f3d88f4b309a")}</p>
              </div>

              <div className="demo-fields-grid">
                <label className="demo-field">{text("copy-e52e32bd2ddb")}<span>{text("copy-684888c0ebb1")}</span>
                  <input type="text" autoComplete="name" required value={form.name} onChange={(event) => setForm((previous) => ({ ...previous, name: event.target.value }))} />
                </label>
                <label className="demo-field">{text("copy-d87b7aa2b758")}<span>{text("copy-684888c0ebb1")}</span>
                  <input type="email" autoComplete="email" required value={form.email} onChange={(event) => setForm((previous) => ({ ...previous, email: event.target.value }))} />
                </label>
                <label className="demo-field">{text("copy-ea01de935b5a")}<span>{text("copy-684888c0ebb1")}</span>
                  <input type="text" autoComplete="organization" required value={form.company} onChange={(event) => setForm((previous) => ({ ...previous, company: event.target.value }))} />
                </label>
                <label className="demo-field">{text("copy-736c237f8cad")}<input type="text" autoComplete="organization-title" value={form.role} onChange={(event) => setForm((previous) => ({ ...previous, role: event.target.value }))} />
                </label>
              </div>

              <fieldset className="demo-choice-group">
                <legend>{text("copy-62bc7da1d31a")}</legend>
                <div className="demo-choice-list">
                  {TEAM_SIZES.map((size) => (
                    <button key={size} type="button" aria-pressed={teamSize === size} className={`demo-choice${teamSize === size ? " is-selected" : ""}`} onClick={() => setTeamSize(size)}>{size}</button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="demo-choice-group">
                <legend>{text("copy-cb9db1d7576e")}<span>{text("copy-ed7edc433995")}</span></legend>
                <div className="demo-choice-list demo-interest-list">
                  {INTERESTS.map((interest) => {
                    const selected = interests.includes(interest)
                    return <button key={interest} type="button" aria-pressed={selected} className={`demo-choice${selected ? " is-selected" : ""}`} onClick={() => toggleInterest(interest)}>{selected && <Check size={13} aria-hidden="true" />}{interest}</button>
                  })}
                </div>
              </fieldset>

              <label className="demo-field">{text("copy-222383962302")}<textarea rows={3} value={form.message} onChange={(event) => setForm((previous) => ({ ...previous, message: event.target.value }))} />
              </label>

              {error && <p className="demo-form-error" role="alert">{error}</p>}
              <button type="submit" disabled={status === "loading"} className="btn-primary demo-submit">
                {status === "loading" ? <><Loader2 size={17} className="demo-spinner" /> {text("copy-8880063037e6")}</> : <>{text("copy-b3a4d25dd8e1")}<ArrowRight size={17} /></>}
              </button>
              <p className="demo-privacy">{text("copy-67c2791920c1")}</p>
            </form>
          )}
        </section>
      </div>

    </main>
  )
}
  return <OriginalView />
}
