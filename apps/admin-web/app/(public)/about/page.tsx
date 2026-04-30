"use client"

import { useEffect, useRef } from "react"
import Link from "next/link"
import { ArrowRight, Heart, Zap, Shield, Globe } from "lucide-react"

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

function AnimatedCounter({ to, suffix="", prefix="" }: { to:number; suffix?:string; prefix?:string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current; if(!el) return
    let started = false
    const io = new IntersectionObserver(([e]) => {
      if(!e.isIntersecting||started) return
      started=true
      const start=performance.now(); const dur=1800
      const easeOut=(t:number)=>1-Math.pow(1-t,3)
      const tick=(now:number)=>{
        const p=Math.min((now-start)/dur,1)
        el.textContent=prefix+Math.round(easeOut(p)*to).toLocaleString()+suffix
        if(p<1) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    io.observe(el)
    return ()=>io.disconnect()
  },[to,suffix,prefix])
  return <span ref={ref}>{prefix}0{suffix}</span>
}

export default function AboutPage() {
  useScrollReveal()
  return (
    <>
      {/* Hero */}
      <section className="noise" style={{ background:"var(--background)",minHeight:"60vh",display:"flex",alignItems:"center",paddingTop:"6rem",paddingBottom:"5rem",position:"relative",overflow:"hidden" }}>
        <div className="spotlight"/>
        <div className="dot-grid"/>
        <div className="beam" style={{ top:"55%" }}/>
        <div className="orb" style={{ width:380,height:380,top:"10%",right:"-100px",background:"var(--primary-glow)" }}/>
        <div className="orb" style={{ width:260,height:260,bottom:"5%",left:"-40px",background:"var(--primary-glow)",animationDelay:"2s" }}/>
        <div style={{ position:"absolute",top:"20%",right:"15%",width:"350px",height:"300px",background:"radial-gradient(ellipse, var(--primary-glow) 0%, transparent 70%)",filter:"blur(40px)",pointerEvents:"none" }}/>
        <div className="container" style={{ position:"relative",zIndex:5,maxWidth:"52rem" }}>
          <div>
            <div className="hero-eyebrow" style={{ marginBottom:"1.25rem" }}>
              <span className="section-badge shimmer-badge">
                <span className="pulse-dot"/>
                Our story
              </span>
            </div>
            <h1 className="hero-title font-serif" style={{ fontSize:"clamp(2.5rem,5vw,4rem)",color:"var(--text-primary)",lineHeight:1.1,marginBottom:"1.5rem" }}>
              Built by HR people,<br/><span className="shimmer-text">for HR people.</span>
            </h1>
            <p className="hero-sub" style={{ fontSize:"1.125rem",color:"var(--text-muted)",lineHeight:1.8,marginBottom:"1rem" }}>
              WorkSyncPro was born out of frustration. After a decade running HR operations at fast-growing companies, our founders were tired of stitching together eight different tools, exporting CSVs, and explaining to leadership why "the system" didn't match reality.
            </p>
            <p className="hero-cta" style={{ fontSize:"1.125rem",color:"var(--text-muted)",lineHeight:1.8 }}>
              We built the platform we always wished existed: one that respected the complexity of people operations while being genuinely delightful to use.
            </p>
          </div>
        </div>
      </section>

      {/* Mission + values */}
      <section style={{ background:"var(--surface)",padding:"5rem 0",borderTop:"1px solid var(--border)" }}>
        <div className="container grid-2col" style={{ gap:"4rem",alignItems:"start" }}>
          <div className="reveal">
            <span className="section-badge" style={{ marginBottom:"1.25rem" }}>Mission & vision</span>
            <h2 className="font-serif" style={{ fontSize:"clamp(1.75rem,3vw,2.5rem)",color:"var(--text-primary)",lineHeight:1.2,marginBottom:"1.25rem" }}>
              Humanizing the infrastructure of work
            </h2>
            <p style={{ color:"var(--text-muted)",lineHeight:1.8,marginBottom:"1.25rem" }}>
              We believe the operational backbone of every company — payroll, attendance, compliance, hiring — shouldn't be a source of stress. It should be invisible. Automated. Trusted.
            </p>
            <p style={{ color:"var(--text-muted)",lineHeight:1.8,marginBottom:"1.25rem" }}>
              Our mission is to free HR teams from repetitive administration so they can do what they actually joined the profession to do: build great cultures, develop people, and make the workplace a place worth being.
            </p>
            <p style={{ color:"var(--text-muted)",lineHeight:1.8 }}>
              Our vision is a world where every company — from a ten-person startup to a 50,000-person enterprise — has access to the same quality of people infrastructure that was previously only available to the Fortune 500.
            </p>
          </div>
          <div>
            <div className="grid-2col-sm" style={{ gap:"1rem" }}>
              {[
                {icon:Heart,title:"People-first",desc:"Every design decision starts with the question: does this make life better for the employee?"},
                {icon:Zap,title:"Relentless craft",desc:"We obsess over details. If something feels clunky, we don't ship it until it sings."},
                {icon:Shield,title:"Trust by default",desc:"We treat security as a product feature, not a checklist. SOC 2 Type II, always."},
                {icon:Globe,title:"Built for scale",desc:"From 5 to 50,000 employees, WorkSyncPro grows with you without re-implementation."},
              ].map(({icon:Icon,title,desc},i)=>(
                <div key={i} className={`reveal card-glow sheen lift delay-${i+1}`} style={{ background:"var(--background)",border:"1px solid var(--border)",borderRadius:"1rem",padding:"1.25rem" }}>
                  <div style={{ width:"2.25rem",height:"2.25rem",borderRadius:"0.75rem",background:"var(--primary-glow)",border:"1px solid color-mix(in srgb, var(--primary) 25%, transparent)",display:"flex",alignItems:"center",justifyContent:"center",marginBottom:"0.75rem" }}>
                    <Icon size={16} color="var(--primary)"/>
                  </div>
                  <h3 style={{ fontSize:"0.9375rem",fontWeight:600,color:"var(--text-primary)",marginBottom:"0.375rem" }}>{title}</h3>
                  <p style={{ fontSize:"0.8125rem",color:"var(--text-muted)",lineHeight:1.65 }}>{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Stats — primary-dark bg */}
      <section style={{ background:"var(--primary-dark)",padding:"5rem 0" }}>
        <div className="container">
          <div className="grid-4col" style={{ gap:"2rem",textAlign:"center" }}>
            {[
              {label:"HR teams worldwide",to:10000,suffix:"+"},
              {label:"Employees managed",to:500,suffix:"K+"},
              {label:"Years in operation",to:6,suffix:""},
              {label:"Customer satisfaction",to:98,suffix:"%"},
            ].map(({label,to,suffix},i)=>(
              <div key={i} className={`reveal delay-${i+1}`}>
                <p className="font-serif" style={{ fontSize:"clamp(2rem,4vw,3.25rem)",color:"#ffffff",lineHeight:1,marginBottom:"0.5rem" }}>
                  <AnimatedCounter to={to} suffix={suffix}/>
                </p>
                <p style={{ fontSize:"0.875rem",color:"rgba(255,255,255,0.65)" }}>{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Team */}
      <section style={{ background:"var(--surface)",padding:"5rem 0",borderTop:"1px solid var(--border)" }}>
        <div className="container">
          <div className="reveal" style={{ textAlign:"center",marginBottom:"3rem" }}>
            <span className="section-badge" style={{ marginBottom:"1rem" }}>The team</span>
            <h2 className="font-serif" style={{ fontSize:"clamp(1.75rem,3vw,2.5rem)",color:"var(--text-primary)" }}>
              Meet the <span className="shimmer-text">people</span> behind WorkSyncPro
            </h2>
          </div>
          <div className="grid-4col" style={{ gap:"1.25rem" }}>
            {[
              {init:"AP",name:"Arjun Patel",title:"Co-founder & CEO",bio:"Former VP People at Stripe. 15 years building HR systems at scale. Believes the best HR tech is the kind employees forget is there."},
              {init:"LP",name:"Lauren Park",title:"Co-founder & CTO",bio:"Ex-Palantir engineer. Led infrastructure teams at 3 unicorns. Obsessed with distributed systems that never go down."},
              {init:"DO",name:"David Osei",title:"VP Product",bio:"Product lead at Workday and Rippling. Has shipped HR software used by 2M+ employees worldwide."},
              {init:"MS",name:"Maria Santos",title:"VP Customer Success",bio:"Former Head of HR at a 10,000-person retail chain. Joined WorkSyncPro to build the support experience she always wanted."},
            ].map(({init,name,title,bio},i)=>(
              <div key={i} className={`reveal card-glow sheen lift delay-${i+1}`} style={{ background:"var(--background)",border:"1px solid var(--border)",borderRadius:"1rem",padding:"1.5rem",transition:"transform 0.3s var(--ease-spring)",cursor:"default" }}
                onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.transform="perspective(800px) rotateY(3deg)"}}
                onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.transform=""}}
              >
                <div style={{ width:"3.5rem",height:"3.5rem",borderRadius:"1rem",background:"var(--primary-glow)",border:"1px solid color-mix(in srgb, var(--primary) 30%, transparent)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:"1.125rem",fontWeight:700,color:"var(--primary)",marginBottom:"1rem" }}>{init}</div>
                <p style={{ fontSize:"1rem",fontWeight:600,color:"var(--text-primary)",marginBottom:"0.25rem" }}>{name}</p>
                <p style={{ fontSize:"0.8125rem",color:"var(--primary)",marginBottom:"0.75rem" }}>{title}</p>
                <p style={{ fontSize:"0.8125rem",color:"var(--text-muted)",lineHeight:1.65 }}>{bio}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why we built this */}
      <section style={{ background:"var(--background)",padding:"6rem 0",borderTop:"1px solid var(--border)" }}>
        <div className="container" style={{ maxWidth:"48rem",margin:"0 auto",textAlign:"center" }}>
          <div className="reveal">
            <span className="section-badge" style={{ marginBottom:"1.5rem" }}>Why we built this</span>
            <p style={{ fontSize:"clamp(1.125rem,2vw,1.375rem)",color:"var(--text-muted)",lineHeight:1.8,marginBottom:"2rem" }}>
              We've sat in the HR manager's chair. We've reconciled attendance sheets at midnight before payday. We've onboarded 50 people in a month with nothing but a Google Sheet and sheer determination.
            </p>
            <blockquote style={{ fontSize:"clamp(1.5rem,3vw,2rem)",color:"var(--primary)",fontFamily:"'DM Serif Display', serif",lineHeight:1.4,marginBottom:"2rem",padding:"0 2rem",position:"relative" }}>
              "HR doesn't need another tool. It needs a platform that actually understands the work."
            </blockquote>
            <p style={{ fontSize:"clamp(1.125rem,2vw,1.375rem)",color:"var(--text-muted)",lineHeight:1.8,marginBottom:"2.5rem" }}>
              That conviction drives every product decision at WorkSyncPro. We are relentlessly focused on reducing the cognitive overhead of running a people function — so you can spend more time on what matters: your people.
            </p>
            <Link href="/demo" className="btn-primary">
              Experience it yourself <ArrowRight size={16}/>
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
