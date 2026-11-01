"use client"

import { useState, useEffect } from "react"
import { Mail, Phone, MapPin, ArrowRight, CheckCircle, Loader2 } from "lucide-react"
import type { PublishedCmsPage } from "@/lib/cms-public"
import { applyCmsFormValidation, clearCmsFormValidation } from '@/lib/cms-form-validation'

function useScrollReveal() {
  useEffect(() => {
    const els = document.querySelectorAll(".reveal,.reveal-scale")
    const io = new IntersectionObserver(
      entries => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target) } }),
      { threshold: 0.1 }
    )
    els.forEach(el => io.observe(el))
    return () => io.disconnect()
  })
}

export default function ContactPage({ page: cms }: { page: PublishedCmsPage }) {
  useScrollReveal()
  const contactInfo = cms?.content.sections.find((section) => section.id === 'contact-info')
  const formCopy = cms.content.sections.find((section) => section.id === 'contact-form-copy')
  const copy = (key: string) => formCopy?.items?.find((item) => item.id === key)?.body ?? ''
  const details = (contactInfo?.body ?? '').split('\n').filter(Boolean).map((line) => {
    const [label, ...rest] = line.split(': ')
    const value = rest.join(': ') || label
    const kind = rest.length ? label.toLowerCase() : 'location'
    return { label: kind === 'location' ? copy('addressLabel') : label, value, icon: kind === 'email' ? Mail : kind === 'phone' ? Phone : MapPin, href: kind === 'email' ? `mailto:${value}` : kind === 'phone' ? `tel:${value.replace(/[^+\d]/g, '')}` : undefined }
  })
  const [status, setStatus] = useState<"idle"|"loading"|"success">("idle")
  const [form, setForm] = useState({ name:"",email:"",company:"",subject:"",message:"" })
  const [error, setError] = useState("")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatus("loading")
    setError("")
    const [firstName, ...lastParts] = form.name.trim().split(/\s+/)
    try {
      const response = await fetch('/api/public/contact', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName, lastName: lastParts.join(' ') || firstName, email: form.email, company: form.company || undefined, subject: form.subject, message: form.message }),
      })
      const result = await response.json().catch(() => ({})) as { message?: string }
      if (!response.ok) throw new Error(result.message || copy('errorMessage'))
      setStatus('success')
    } catch {
      setError(copy('errorMessage'))
      setStatus('idle')
    }
  }

  return (
    <>
      {/* Hero */}
      <section className="noise" style={{ background:"var(--background)",paddingTop:"6rem",paddingBottom:"3rem",textAlign:"center",position:"relative",overflow:"hidden" }}>
        <div className="spotlight"/>
        <div className="dot-grid"/>
        <div className="beam" style={{ top:"60%" }}/>
        <div className="orb" style={{ width:340,height:340,top:"10%",left:"-80px",background:"var(--primary-glow)" }}/>
        <div className="orb" style={{ width:260,height:260,bottom:"-10%",right:"-60px",background:"var(--primary-glow)",animationDelay:"2s" }}/>
        <div style={{ position:"absolute",top:"30%",left:"50%",transform:"translateX(-50%)",width:"500px",height:"250px",background:"radial-gradient(ellipse, var(--primary-glow) 0%, transparent 70%)",filter:"blur(40px)",pointerEvents:"none" }}/>
        <div className="container" style={{ position:"relative",zIndex:5,maxWidth:"36rem",margin:"0 auto" }}>
          <div>
            <div className="hero-eyebrow" style={{ marginBottom:"1.25rem" }}>
              <span className="section-badge shimmer-badge">
                <span className="pulse-dot"/>
                {cms?.title || ''}
              </span>
            </div>
            <h1 className="hero-title font-serif" style={{ fontSize:"clamp(2.5rem,5vw,4rem)",color:"var(--text-primary)",lineHeight:1.1,marginBottom:"1rem" }}>
              {cms?.content.hero.heading || ''}
            </h1>
            <p className="hero-sub" style={{ fontSize:"1.0625rem",color:"var(--text-muted)",lineHeight:1.75 }}>
              {cms?.content.hero.description || ''}
            </p>
          </div>
        </div>
      </section>

      {/* Two-column layout */}
      <section style={{ background:"var(--surface)",padding:"4rem 0 6rem",borderTop:"1px solid var(--border)" }}>
        <div className="container">
          <div className="grid-contact" style={{ gap:"4rem" }}>
            {/* Left: contact info */}
            <div className="reveal">
              <h2 className="font-serif" style={{ fontSize:"1.5rem",color:"var(--text-primary)",marginBottom:"2rem" }}>{contactInfo?.title || ''}</h2>
              <div style={{ display:"flex",flexDirection:"column",gap:"1.5rem",marginBottom:"2.5rem" }}>
                {details.map(({icon:Icon,label,value},i)=>(
                  <div key={i} style={{ display:"flex",alignItems:"flex-start",gap:"1rem",textDecoration:"none",transition:"transform 0.2s" }}
                    onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.transform="translateX(4px)"}}
                    onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.transform=""}}
                  >
                    <div style={{ width:"2.5rem",height:"2.5rem",borderRadius:"0.75rem",background:"var(--primary-glow)",border:"1px solid color-mix(in srgb, var(--primary) 25%, transparent)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 }}>
                      <Icon size={16} color="var(--primary)"/>
                    </div>
                    <div>
                      <p style={{ fontSize:"0.75rem",color:"var(--text-muted)",marginBottom:"0.125rem",textTransform:"uppercase",letterSpacing:"0.06em",fontFamily:"monospace" }}>{label}</p>
                      <p style={{ fontSize:"0.9375rem",color:"var(--text-primary)",lineHeight:1.5 }}>{value}</p>
                    </div>
                  </div>
                ))}
              </div>

              {contactInfo?.ctaLabel && contactInfo.ctaHref && <a href={contactInfo.ctaHref} className="btn-primary">{contactInfo.ctaLabel}</a>}

              {/* Reply badge */}
              <div style={{ display:"inline-flex",alignItems:"center",gap:"0.5rem",padding:"0.5rem 1rem",background:"var(--primary-glow)",border:"1px solid color-mix(in srgb, var(--primary) 20%, transparent)",borderRadius:"999px" }}>
                <span className="pulse-dot"/>
                <span style={{ fontSize:"0.8125rem",color:"var(--primary)",fontWeight:500 }}>{copy('replyBadge')}</span>
              </div>
            </div>

            {/* Right: form */}
            <div className="reveal reveal-scale">
              <div className="sheen accent-top" style={{ background:"var(--background)",border:"1px solid var(--border)",borderRadius:"1.25rem",padding:"2.5rem" }}>
                {status==="success"?(
                  <div style={{ textAlign:"center",padding:"3rem 0" }}>
                    <CheckCircle size={48} color="var(--primary)" style={{ margin:"0 auto 1.25rem" }}/>
                    <h3 className="font-serif" style={{ fontSize:"1.5rem",color:"var(--text-primary)",marginBottom:"0.5rem" }}>{copy('successTitle')}</h3>
                    <p style={{ color:"var(--text-muted)",lineHeight:1.7 }}>{copy('successBody')}</p>
                  </div>
                ):(
                  <form onSubmit={handleSubmit} onInvalidCapture={(event) => applyCmsFormValidation(event.target, copy('requiredFieldMessage'), copy('invalidEmailMessage'))} onInputCapture={(event) => clearCmsFormValidation(event.target)} style={{ display:"flex",flexDirection:"column",gap:"1.25rem" }}>
                    <h2 className="font-serif" style={{ fontSize:"1.5rem",color:"var(--text-primary)" }}>{copy('formHeading')}</h2>
                    <div className="grid-form-2col" style={{ gap:"1rem" }}>
                      <div className="field-wrap">
                        <input className="form-input" type="text" placeholder=" " required value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))}/>
                        <label>{copy('nameLabel')}</label>
                      </div>
                      <div className="field-wrap">
                        <input className="form-input" type="email" placeholder=" " required value={form.email} onChange={e=>setForm(f=>({...f,email:e.target.value}))}/>
                        <label>{copy('emailLabel')}</label>
                      </div>
                    </div>
                    <div className="field-wrap">
                      <input className="form-input" type="text" placeholder=" " value={form.company} onChange={e=>setForm(f=>({...f,company:e.target.value}))}/>
                      <label>{copy('companyLabel')}</label>
                    </div>
                    <div className="field-wrap">
                      <input className="form-input" type="text" placeholder=" " required value={form.subject} onChange={e=>setForm(f=>({...f,subject:e.target.value}))}/>
                      <label>{copy('subjectLabel')}</label>
                    </div>
                    <div className="field-wrap">
                      <textarea className="form-input" placeholder=" " rows={5} required value={form.message} onChange={e=>setForm(f=>({...f,message:e.target.value}))} style={{ resize:"vertical" }}/>
                      <label>{copy('messageLabel')}</label>
                    </div>
                    {error && <p role="alert" style={{ color: 'var(--danger, #b42318)' }}>{error}</p>}
                    <button type="submit" disabled={status==="loading"} className="btn-primary" style={{ width:"100%",justifyContent:"center",display:"flex",gap:"0.5rem",opacity:status==="loading"?0.7:1 }}>
                      {status==="loading"?<><Loader2 size={16} style={{ animation:"spin 1s linear infinite" }}/>{copy('submittingLabel')}</>:<>{copy('submitLabel')} <ArrowRight size={16}/></>}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
