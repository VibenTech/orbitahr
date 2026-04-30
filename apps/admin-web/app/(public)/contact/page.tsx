"use client"

import { useState, useEffect } from "react"
import { Mail, Phone, MapPin, Clock, ArrowRight, CheckCircle, Loader2 } from "lucide-react"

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

export default function ContactPage() {
  useScrollReveal()
  const [status, setStatus] = useState<"idle"|"loading"|"success">("idle")
  const [form, setForm] = useState({ name:"",email:"",company:"",message:"" })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatus("loading")
    await new Promise(r => setTimeout(r, 1800))
    setStatus("success")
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
                Get in touch
              </span>
            </div>
            <h1 className="hero-title font-serif" style={{ fontSize:"clamp(2.5rem,5vw,4rem)",color:"var(--text-primary)",lineHeight:1.1,marginBottom:"1rem" }}>
              Let's <span className="shimmer-text">talk.</span>
            </h1>
            <p className="hero-sub" style={{ fontSize:"1.0625rem",color:"var(--text-muted)",lineHeight:1.75 }}>
              Questions about pricing, implementation, or security? Our team responds to every message within one business day.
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
              <h2 className="font-serif" style={{ fontSize:"1.5rem",color:"var(--text-primary)",marginBottom:"2rem" }}>Contact information</h2>
              <div style={{ display:"flex",flexDirection:"column",gap:"1.5rem",marginBottom:"2.5rem" }}>
                {[
                  {icon:Mail,label:"Email",value:"hello@worksyncpro.com",href:"mailto:hello@worksyncpro.com"},
                  {icon:Phone,label:"Phone",value:"+1 (415) 500-2048",href:"tel:+14155002048"},
                  {icon:MapPin,label:"HQ",value:"340 Pine Street, San Francisco, CA 94104",href:"#"},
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
                  <p style={{ fontSize:"0.875rem",fontWeight:600,color:"var(--text-primary)" }}>Support hours</p>
                </div>
                <div style={{ display:"flex",flexDirection:"column",gap:"0.375rem" }}>
                  {[["Mon – Fri","9am – 6pm PST"],["Saturday","10am – 2pm PST"],["Sunday","Closed"]].map(([d,h],i)=>(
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
                <span style={{ fontSize:"0.8125rem",color:"var(--primary)",fontWeight:500 }}>We reply within 24 hours</span>
              </div>
            </div>

            {/* Right: form */}
            <div className="reveal reveal-scale">
              <div className="sheen accent-top" style={{ background:"var(--background)",border:"1px solid var(--border)",borderRadius:"1.25rem",padding:"2.5rem" }}>
                {status==="success"?(
                  <div style={{ textAlign:"center",padding:"3rem 0" }}>
                    <CheckCircle size={48} color="var(--primary)" style={{ margin:"0 auto 1.25rem" }}/>
                    <h3 className="font-serif" style={{ fontSize:"1.5rem",color:"var(--text-primary)",marginBottom:"0.5rem" }}>Message sent!</h3>
                    <p style={{ color:"var(--text-muted)",lineHeight:1.7 }}>Thanks for reaching out. Our team will get back to you within one business day.</p>
                  </div>
                ):(
                  <form onSubmit={handleSubmit} style={{ display:"flex",flexDirection:"column",gap:"1.25rem" }}>
                    <div className="grid-form-2col" style={{ gap:"1rem" }}>
                      <div className="field-wrap">
                        <input className="form-input" type="text" placeholder=" " required value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))}/>
                        <label>Full name</label>
                      </div>
                      <div className="field-wrap">
                        <input className="form-input" type="email" placeholder=" " required value={form.email} onChange={e=>setForm(f=>({...f,email:e.target.value}))}/>
                        <label>Work email</label>
                      </div>
                    </div>
                    <div className="field-wrap">
                      <input className="form-input" type="text" placeholder=" " value={form.company} onChange={e=>setForm(f=>({...f,company:e.target.value}))}/>
                      <label>Company name</label>
                    </div>
                    <div className="field-wrap">
                      <textarea className="form-input" placeholder=" " rows={5} required value={form.message} onChange={e=>setForm(f=>({...f,message:e.target.value}))} style={{ resize:"vertical" }}/>
                      <label>How can we help?</label>
                    </div>
                    <button type="submit" disabled={status==="loading"} className="btn-primary" style={{ width:"100%",justifyContent:"center",display:"flex",gap:"0.5rem",opacity:status==="loading"?0.7:1 }}>
                      {status==="loading"?<><Loader2 size={16} style={{ animation:"spin 1s linear infinite" }}/> Sending…</>:<>Send message <ArrowRight size={16}/></>}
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
