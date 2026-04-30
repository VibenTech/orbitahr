"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowRight, Check, Star, Loader2, CheckCircle, Shield, Lock, Globe } from "lucide-react"

const TEAM_SIZES = ["1–10","11–50","51–200","201–500","500+"]
const INTERESTS = ["Employee Management","Payroll & Benefits","Attendance Tracking","Leave Management","Project Management","Recruitment & Hiring"]

export default function DemoPage() {
  const [teamSize, setTeamSize] = useState("")
  const [interests, setInterests] = useState<string[]>([])
  const [form, setForm] = useState({ name:"",email:"",company:"",role:"",message:"" })
  const [status, setStatus] = useState<"idle"|"loading"|"success">("idle")

  const toggleInterest = (i:string) => setInterests(prev => prev.includes(i)?prev.filter(x=>x!==i):[...prev,i])

  const handleSubmit = async (e:React.FormEvent) => {
    e.preventDefault()
    setStatus("loading")
    try {
      const res = await fetch(`/api/public/demo`, {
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
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error((data as any).error || "Something went wrong")
      }
      setStatus("success")
    } catch (err) {
      alert(err instanceof Error ? err.message : "Something went wrong. Please try again.")
      setStatus("idle")
    }
  }

  return (
    <div className="demo-layout" style={{ display:"flex",minHeight:"100vh",paddingTop:"4.5rem" }}>
      {/* Left panel */}
      <div className="demo-left aurora aurora-soft noise" style={{ width:"45%",background:"var(--background)",borderRight:"1px solid var(--border)",padding:"4rem 3rem",display:"flex",flexDirection:"column",position:"sticky",top:"4.5rem",height:"calc(100vh - 4.5rem)",overflowY:"auto",flexShrink:0 }}>
        <div className="dot-grid"/>
        <div style={{ position:"absolute",top:"20%",right:"0",width:"300px",height:"250px",background:"radial-gradient(ellipse, var(--primary-glow) 0%, transparent 70%)",filter:"blur(40px)",pointerEvents:"none" }}/>
        <div style={{ position:"relative",zIndex:2 }}>
          <Link href="/" style={{ display:"inline-flex",alignItems:"center",gap:"0.5rem",marginBottom:"2.5rem",textDecoration:"none" }}>
            <div style={{ width:"1.75rem",height:"1.75rem",borderRadius:"0.5rem",background:"linear-gradient(135deg, var(--primary), var(--accent-secondary, var(--primary-hover)))",display:"flex",alignItems:"center",justifyContent:"center",fontSize:"0.75rem",fontWeight:700,color:"var(--background)",boxShadow:"0 0 16px var(--primary-glow)" }}>W</div>
            <span className="font-serif gradient-text" style={{ fontSize:"1rem",fontWeight:700 }}>WorkSyncPro</span>
          </Link>

          <span className="section-badge shimmer-badge" style={{ marginBottom:"1.25rem" }}>
            <span className="pulse-dot"/>
            Book a demo
          </span>
          <h2 className="font-serif" style={{ fontSize:"clamp(1.75rem,3vw,2.5rem)",color:"var(--text-primary)",lineHeight:1.2,marginBottom:"1.25rem" }}>
            See WorkSyncPro in action — <span className="shimmer-text">live</span>
          </h2>

          <div style={{ display:"flex",flexDirection:"column",gap:"0.875rem",marginBottom:"2.5rem" }}>
            {[
              "30-minute live walkthrough of the platform",
              "Tailored to your industry and team size",
              "Q&A with a product specialist",
              "Pricing and implementation discussion",
            ].map((item,i)=>(
              <div key={i} style={{ display:"flex",alignItems:"flex-start",gap:"0.75rem" }}>
                <div style={{ width:"1.25rem",height:"1.25rem",borderRadius:"50%",background:"var(--primary-glow)",border:"1px solid color-mix(in srgb, var(--primary) 30%, transparent)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:"1px" }}>
                  <Check size={9} color="var(--primary)" strokeWidth={3}/>
                </div>
                <span style={{ fontSize:"0.9375rem",color:"var(--text-muted)",lineHeight:1.6 }}>{item}</span>
              </div>
            ))}
          </div>

          {/* Testimonials */}
          <div style={{ display:"flex",flexDirection:"column",gap:"1rem",marginBottom:"2.5rem" }}>
            {[
              { quote:"Best demo experience I've had with any HR software. They knew our industry cold.", name:"Priya S.", role:"HR Director, Nexus Fintech" },
              { quote:"Booked a demo on a Wednesday, went live the following Monday. Unreal.", name:"Marcus W.", role:"CPO, Petal Health" },
              { quote:"The 30-minute call turned into 90. We just kept asking questions.", name:"Rachel K.", role:"Head of People, Axiom Labs" },
            ].map(({quote,name,role},i)=>(
              <div key={i} className="sheen lift" style={{ background:"var(--surface)",border:"1px solid var(--border)",borderRadius:"0.875rem",padding:"1rem" }}>
                <div style={{ display:"flex",gap:"2px",marginBottom:"0.5rem" }}>
                  {Array.from({length:5}).map((_,si)=><Star key={si} size={11} fill="var(--primary)" stroke="none"/>)}
                </div>
                <p style={{ fontSize:"0.8125rem",color:"var(--text-primary)",lineHeight:1.6,marginBottom:"0.625rem" }}>"{quote}"</p>
                <p style={{ fontSize:"0.75rem",color:"var(--text-muted)" }}>{name} · {role}</p>
              </div>
            ))}
          </div>

          {/* Security badges */}
          <div style={{ display:"flex",gap:"1rem",flexWrap:"wrap" }}>
            {[{icon:Shield,label:"SOC 2 Type II"},{icon:Lock,label:"AES-256 Encrypted"},{icon:Globe,label:"GDPR Compliant"}].map(({icon:Icon,label},i)=>(
              <div key={i} style={{ display:"flex",alignItems:"center",gap:"0.375rem" }}>
                <Icon size={13} color="var(--text-muted)"/>
                <span style={{ fontSize:"0.75rem",color:"var(--text-muted)" }}>{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right panel: form */}
      <div className="demo-right" style={{ flex:1,background:"var(--surface)",padding:"4rem 3rem",overflowY:"auto" }}>
        {status==="success"?(
          <div style={{ display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",height:"100%",textAlign:"center",paddingTop:"4rem" }}>
            <div style={{ width:"5rem",height:"5rem",borderRadius:"50%",background:"var(--primary-glow)",border:"1px solid color-mix(in srgb, var(--primary) 30%, transparent)",display:"flex",alignItems:"center",justifyContent:"center",marginBottom:"1.5rem" }}>
              <CheckCircle size={32} color="var(--primary)"/>
            </div>
            <h3 className="font-serif" style={{ fontSize:"2rem",color:"var(--text-primary)",marginBottom:"0.75rem" }}>You're booked!</h3>
            <p style={{ color:"var(--text-muted)",maxWidth:"28rem",lineHeight:1.75,marginBottom:"2rem" }}>
              Check your inbox for a calendar invite. Our team will reach out within 2 hours to confirm the details and learn more about your needs.
            </p>
            <Link href="/" className="btn-primary">Back to home <ArrowRight size={16}/></Link>
          </div>
        ):(
          <form onSubmit={handleSubmit} style={{ maxWidth:"36rem",margin:"0 auto",display:"flex",flexDirection:"column",gap:"1.5rem" }}>
            <h3 className="font-serif" style={{ fontSize:"1.5rem",color:"var(--text-primary)",marginBottom:"0.5rem" }}>Tell us about yourself</h3>

            <div className="grid-form-2col" style={{ gap:"1rem" }}>
              <div className="field-wrap">
                <input className="form-input" type="text" placeholder=" " required value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))}/>
                <label>Full name *</label>
              </div>
              <div className="field-wrap">
                <input className="form-input" type="email" placeholder=" " required value={form.email} onChange={e=>setForm(f=>({...f,email:e.target.value}))}/>
                <label>Work email *</label>
              </div>
            </div>

            <div className="grid-form-2col" style={{ gap:"1rem" }}>
              <div className="field-wrap">
                <input className="form-input" type="text" placeholder=" " required value={form.company} onChange={e=>setForm(f=>({...f,company:e.target.value}))}/>
                <label>Company name *</label>
              </div>
              <div className="field-wrap">
                <input className="form-input" type="text" placeholder=" " value={form.role} onChange={e=>setForm(f=>({...f,role:e.target.value}))}/>
                <label>Your role</label>
              </div>
            </div>

            {/* Team size */}
            <div>
              <p style={{ fontSize:"0.875rem",fontWeight:500,color:"var(--text-primary)",marginBottom:"0.75rem" }}>Team size</p>
              <div style={{ display:"flex",gap:"0.5rem",flexWrap:"wrap" }}>
                {TEAM_SIZES.map(s=>(
                  <button key={s} type="button" onClick={()=>setTeamSize(s)}
                    style={{ padding:"0.5rem 1rem",borderRadius:"0.5rem",fontSize:"0.875rem",border:`1.5px solid ${teamSize===s?"var(--primary)":"var(--border)"}`,background:teamSize===s?"var(--primary-glow)":"transparent",color:teamSize===s?"var(--primary)":"var(--text-muted)",cursor:"pointer",transition:"all 0.2s",fontWeight:teamSize===s?600:400 }}
                  >{s}</button>
                ))}
              </div>
            </div>

            {/* Interests */}
            <div>
              <p style={{ fontSize:"0.875rem",fontWeight:500,color:"var(--text-primary)",marginBottom:"0.75rem" }}>What are you most interested in? <span style={{ color:"var(--text-muted)",fontWeight:400 }}>(select all that apply)</span></p>
              <div style={{ display:"flex",gap:"0.5rem",flexWrap:"wrap" }}>
                {INTERESTS.map(interest=>{
                  const active=interests.includes(interest)
                  return (
                    <button key={interest} type="button" onClick={()=>toggleInterest(interest)}
                      style={{ display:"inline-flex",alignItems:"center",gap:"0.375rem",padding:"0.4375rem 0.875rem",borderRadius:"999px",fontSize:"0.8125rem",border:`1.5px solid ${active?"var(--primary)":"var(--border)"}`,background:active?"var(--primary-glow)":"transparent",color:active?"var(--primary)":"var(--text-muted)",cursor:"pointer",transition:"all 0.2s",fontWeight:active?600:400 }}
                    >
                      {active&&<Check size={11} strokeWidth={3}/>}{interest}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Message */}
            <div className="field-wrap">
              <textarea className="form-input" placeholder=" " rows={4} value={form.message} onChange={e=>setForm(f=>({...f,message:e.target.value}))} style={{ resize:"vertical" }}/>
              <label>Anything specific you'd like to cover?</label>
            </div>

            <button type="submit" disabled={status==="loading"} className="btn-primary" style={{ width:"100%",justifyContent:"center",display:"flex",gap:"0.5rem",padding:"1rem 2rem",fontSize:"1rem",opacity:status==="loading"?0.7:1 }}>
              {status==="loading"?<><Loader2 size={18} style={{ animation:"spin 1s linear infinite" }}/> Booking your demo…</>:<>Book My Demo <ArrowRight size={18}/></>}
            </button>

            <p style={{ textAlign:"center",fontSize:"0.8125rem",color:"var(--text-muted)" }}>No spam, ever. We'll only use this to reach you about your demo.</p>
          </form>
        )}
      </div>
    </div>
  )
}
