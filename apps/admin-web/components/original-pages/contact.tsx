"use client"

import { useState, useEffect } from "react"
import { Mail, Phone, MapPin, Clock, ArrowRight, CheckCircle, Loader2 } from "lucide-react"
import type { PublishedCmsPage } from '@/lib/cms-public'
import { originalText } from '@/lib/cms-original-content'

/** Original pre-CMS markup; only content values are CMS-backed. */
export default function OriginalPage({ page }: { page: PublishedCmsPage }) {
  const text = (key: string) => originalText(page, "contact", key)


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


function OriginalView() {
  useScrollReveal()
  const [status, setStatus] = useState<"idle"|"loading"|"success">("idle")
  const [error, setError] = useState("")
  const [form, setForm] = useState({ name:"",email:"",company:"",message:"" })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatus("loading")
    setError("")
    const [firstName, ...lastParts] = form.name.trim().split(/\s+/)
    const copy = page.content.sections.find(section => section.id === 'contact-form-copy')
    const errorMessage = copy?.items?.find(item => item.id === 'errorMessage')?.body ?? 'Please try again.'
    try {
      const response = await fetch('/api/public/contact', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName, lastName: lastParts.join(' ') || firstName, email: form.email, company: form.company || undefined, subject: 'Website enquiry', message: form.message }),
      })
      if (!response.ok) throw new Error(errorMessage)
      setStatus('success')
    } catch {
      setError(errorMessage)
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
                {text("copy-eac5a4267cd5")}</span>
            </div>
            <h1 className="hero-title font-serif" style={{ fontSize:"clamp(2.5rem,5vw,4rem)",color:"var(--text-primary)",lineHeight:1.1,marginBottom:"1rem" }}>
              {text("copy-5d5c9507036a")}<span className="shimmer-text">{text("copy-0923281a1066")}</span>
            </h1>
            <p className="hero-sub" style={{ fontSize:"1.0625rem",color:"var(--text-muted)",lineHeight:1.75 }}>
              {text("copy-b8de5aa00290")}</p>
          </div>
        </div>
      </section>

      {/* Two-column layout */}
      <section style={{ background:"var(--surface)",padding:"4rem 0 6rem",borderTop:"1px solid var(--border)" }}>
        <div className="container">
          <div className="grid-contact" style={{ gap:"4rem" }}>
            {/* Left: contact info */}
            <div className="reveal">
              <h2 className="font-serif" style={{ fontSize:"1.5rem",color:"var(--text-primary)",marginBottom:"2rem" }}>{text("copy-cbc7311e953e")}</h2>
              <div style={{ display:"flex",flexDirection:"column",gap:"1.5rem",marginBottom:"2.5rem" }}>
                {[
                  {icon:Mail,label:text("copy-969ccbd3cf63"),value:text("copy-f8d57bfb8f98"),href:text("url-a96a5867c4ae")},
                  {icon:Phone,label:text("copy-63dceb8800b2"),value:text("copy-755f8457b982"),href:text("url-86d5eb32ec55")},
                  {icon:MapPin,label:text("copy-a688d83ae858"),value:text("copy-0a896340dd8a"),href:text("url-334359b90efe")},
                ].map(({icon:Icon,label,value,href},i)=>(
                  <a key={i} href={href} style={{ display:"flex",alignItems:"flex-start",gap:"1rem",textDecoration:"none",transition:"transform 0.2s" }}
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
                  </a>
                ))}
              </div>

              {/* Office hours */}
              <div className="sheen lift" style={{ background:"var(--background)",border:"1px solid var(--border)",borderRadius:"1rem",padding:"1.25rem",marginBottom:"1.5rem" }}>
                <div style={{ display:"flex",alignItems:"center",gap:"0.625rem",marginBottom:"0.875rem" }}>
                  <Clock size={15} color="var(--primary)"/>
                  <p style={{ fontSize:"0.875rem",fontWeight:600,color:"var(--text-primary)" }}>{text("copy-db29c4e3050f")}</p>
                </div>
                <div style={{ display:"flex",flexDirection:"column",gap:"0.375rem" }}>
                  {[[text("copy-38cc8cf5e51b"),text("copy-3274278af053")],[text("copy-dbe35c7363c2"),text("copy-00e02322a7df")],[text("copy-873fef760e5d"),text("copy-c21ead0614e7")]].map(([d,h],i)=>(
                    <div key={i} style={{ display:"flex",justifyContent:"space-between" }}>
                      <span style={{ fontSize:"0.8125rem",color:"var(--text-muted)" }}>{d}</span>
                      <span style={{ fontSize:"0.8125rem",color:"var(--text-primary)",fontWeight:500 }}>{h}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Reply badge */}
              <div style={{ display:"inline-flex",alignItems:"center",gap:"0.5rem",padding:"0.5rem 1rem",background:"var(--primary-glow)",border:"1px solid color-mix(in srgb, var(--primary) 20%, transparent)",borderRadius:"999px" }}>
                <span className="pulse-dot"/>
                <span style={{ fontSize:"0.8125rem",color:"var(--primary)",fontWeight:500 }}>{text("copy-b9fd01459eb2")}</span>
              </div>
            </div>

            {/* Right: form */}
            <div className="reveal reveal-scale">
              <div className="sheen accent-top" style={{ background:"var(--background)",border:"1px solid var(--border)",borderRadius:"1.25rem",padding:"2.5rem" }}>
                {status==="success"?(
                  <div style={{ textAlign:"center",padding:"3rem 0" }}>
                    <CheckCircle size={48} color="var(--primary)" style={{ margin:"0 auto 1.25rem" }}/>
                    <h3 className="font-serif" style={{ fontSize:"1.5rem",color:"var(--text-primary)",marginBottom:"0.5rem" }}>{text("copy-44bf5cb3bae6")}</h3>
                    <p style={{ color:"var(--text-muted)",lineHeight:1.7 }}>{text("copy-15a564d5d189")}</p>
                  </div>
                ):(
                  <form onSubmit={handleSubmit} style={{ display:"flex",flexDirection:"column",gap:"1.25rem" }}>
                    <div className="grid-form-2col" style={{ gap:"1rem" }}>
                      <div className="field-wrap">
                        <input className="form-input" type="text" placeholder={text("copy-36a9e7f1c95b")} required value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))}/>
                        <label>{text("copy-f13a64ba2fea")}</label>
                      </div>
                      <div className="field-wrap">
                        <input className="form-input" type="email" placeholder={text("copy-36a9e7f1c95b")} required value={form.email} onChange={e=>setForm(f=>({...f,email:e.target.value}))}/>
                        <label>{text("copy-932f815786ae")}</label>
                      </div>
                    </div>
                    <div className="field-wrap">
                      <input className="form-input" type="text" placeholder={text("copy-36a9e7f1c95b")} value={form.company} onChange={e=>setForm(f=>({...f,company:e.target.value}))}/>
                      <label>{text("copy-6dfada13d2f4")}</label>
                    </div>
                    <div className="field-wrap">
                      <textarea className="form-input" placeholder={text("copy-36a9e7f1c95b")} rows={5} required value={form.message} onChange={e=>setForm(f=>({...f,message:e.target.value}))} style={{ resize:"vertical" }}/>
                      <label>{text("copy-7b56e0d0b308")}</label>
                    </div>
                    {error && <p role="alert">{error}</p>}
                  <button type="submit" disabled={status==="loading"} className="btn-primary" style={{ width:"100%",justifyContent:"center",display:"flex",gap:"0.5rem",opacity:status==="loading"?0.7:1 }}>
                      {status==="loading"?<><Loader2 size={16} style={{ animation:"spin 1s linear infinite" }}/> {text("copy-b8ed5279e897")}</>:<>{text("copy-572cbc7a4f32")}<ArrowRight size={16}/></>}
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
  return <OriginalView />
}
