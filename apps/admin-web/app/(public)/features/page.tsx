"use client"

import { useEffect } from "react"
import Link from "next/link"
import {
  Users, Clock, BarChart3, FolderKanban,
  CalendarDays, Briefcase, Check, ArrowRight, ChevronRight,
} from "lucide-react"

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

const features = [
  {
    id: "employee-management",
    icon: Users, label: "Core HR", title: "Employee Management",
    subtitle: "Your entire workforce in one unified system.",
    desc: "Build rich employee profiles with custom fields, track role history, store compliance documents, and give every person a self-service portal — all tied to a blazing-fast search.",
    bullets: ["Custom fields & attribute groups per department","Document vault with e-signature workflows","Multi-level org chart with drag-and-drop","Automated onboarding checklists","Role history, promotions & salary bands"],
    mockup: "employees", flip: false,
  },
  {
    id: "attendance",
    icon: Clock, label: "Attendance", title: "Attendance Tracking",
    subtitle: "Real-time visibility, zero spreadsheets.",
    desc: "From GPS geofencing to biometric sync, WorkSyncPro captures attendance accurately and automatically flags exceptions before they become problems.",
    bullets: ["GPS geofencing with radius enforcement","Biometric & QR code clock-in/out","Automated shift scheduling & swap requests","Overtime calculation by jurisdiction","Real-time absence alerts to managers"],
    mockup: "attendance", flip: true,
  },
  {
    id: "payroll",
    icon: BarChart3, label: "Payroll", title: "Payroll & Benefits",
    subtitle: "Close payroll in minutes, not days.",
    desc: "Automated tax tables, multi-currency support, statutory deductions, and one-click payslip delivery. WorkSyncPro's payroll engine handles complexity so your team can focus on people.",
    bullets: ["Auto-calculated statutory deductions & taxes","Multi-currency payroll for remote teams","Direct bank transfer integration","Custom benefit plans & allowance tracking","Compliance with 50+ country regulations"],
    mockup: "payroll", flip: false,
  },
  {
    id: "projects",
    icon: FolderKanban, label: "Projects", title: "Project & Task Management",
    subtitle: "Connect work to the people doing it.",
    desc: "A lightweight kanban board built directly into your HRMS. Assign tasks, track progress, and link deliverables to employees — no third-party integrations required.",
    bullets: ["Kanban & list views with custom columns","Employee workload heatmap","Milestone tracking & deadline alerts","Time logging against project codes","Productivity reports by team & period"],
    mockup: "kanban", flip: true,
  },
  {
    id: "leave",
    icon: CalendarDays, label: "Leave", title: "Leave Management",
    subtitle: "Every leave request, handled gracefully.",
    desc: "Configurable leave policies, multi-level approval chains, and live balance dashboards. Employees apply in seconds; managers approve in one click.",
    bullets: ["Configurable leave types & accrual rules","Multi-level approval with delegation","Leave calendar visible across teams","Google & Outlook calendar sync","Encashment & carry-forward policies"],
    mockup: "leave", flip: false,
  },
  {
    id: "recruitment",
    icon: Briefcase, label: "Recruitment", title: "Job Listing & Hiring",
    subtitle: "From job post to first day, in one flow.",
    desc: "Publish job listings, collect applications, score candidates, run structured interviews, and generate offer letters — all without leaving WorkSyncPro.",
    bullets: ["One-click job publishing to 10+ boards","Structured application forms & scoring","Interview scheduling with calendar invite","Offer letter generation & e-sign","Automatic onboarding trigger on hire"],
    mockup: "recruitment", flip: true,
  },
]

function FeatureMockup({ type }: { type: string }) {
  if (type === "employees") return (
    <div className="card-glow sheen lift" style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "1rem", padding: "1.25rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
        <p style={{ fontSize: "0.8125rem", fontWeight: 600, color: "var(--text-primary)" }}>People directory</p>
        <span style={{ fontSize: "0.6875rem", fontFamily: "monospace", color: "var(--text-muted)" }}>1,284 total</span>
      </div>
      {[["Sarah Chen","Senior Engineer","Engineering","SC"],["James Okafor","Product Manager","Product","JO"],["Maria Santos","HR Director","Human Resources","MS"],["Alex Kim","UX Designer","Design","AK"],["Lin Wei","Data Analyst","Analytics","LW"]].map(([name,title,dept,init],i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.625rem 0", borderBottom: i < 4 ? "1px solid var(--border)" : "none" }}>
          <div style={{ width:"2.125rem",height:"2.125rem",borderRadius:"50%",background:"var(--primary-glow)",border:"1px solid color-mix(in srgb, var(--primary) 20%, transparent)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:"0.625rem",fontWeight:700,color:"var(--primary)",flexShrink:0 }}>{init}</div>
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: "0.8125rem", fontWeight: 500, color: "var(--text-primary)" }}>{name}</p>
            <p style={{ fontSize: "0.6875rem", color: "var(--text-muted)" }}>{title}</p>
          </div>
          <span style={{ fontSize: "0.625rem", padding: "2px 7px", borderRadius: "4px", background: "var(--primary-glow)", color: "var(--primary)" }}>{dept}</span>
        </div>
      ))}
    </div>
  )
  if (type === "attendance") return (
    <div className="card-glow sheen lift" style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "1rem", padding: "1.25rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1rem" }}>
        <p style={{ fontSize: "0.8125rem", fontWeight: 600, color: "var(--text-primary)" }}>Attendance — March</p>
        <span style={{ fontSize: "0.75rem", color: "var(--primary)" }}>96.4% avg</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: "4px", marginBottom: "1rem" }}>
        {["M","T","W","T","F","S","S"].map((d,i)=><div key={i} style={{ textAlign:"center",fontSize:"0.5625rem",color:"var(--text-muted)",paddingBottom:"3px" }}>{d}</div>)}
        {[0.2,0.85,0.9,1,0.75,0.3,0.1,0.9,1,0.95,0.8,0.7,0.25,0.15,1,1,0.9,0.85,0.6,0.25,0.2,0.8,0.9,1,0.85,0.7,0.3,0.2].map((v,i)=>(
          <div key={i} style={{ height:"1.5rem",borderRadius:"3px",background:`color-mix(in srgb, var(--primary) ${Math.round(v*80)}%, var(--border))` }} />
        ))}
      </div>
      <div style={{ display:"flex",gap:"0.75rem" }}>
        {[["On time","89%"],["Late","7%"],["Absent","4%"]].map(([l,p],i)=>(
          <div key={i} style={{ flex:1,padding:"0.625rem",background:"var(--background)",borderRadius:"0.5rem",border:"1px solid var(--border)",textAlign:"center" }}>
            <p style={{ fontSize:"0.9375rem",fontWeight:700,color:i===0?"var(--primary)":"var(--text-primary)" }}>{p}</p>
            <p style={{ fontSize:"0.625rem",color:"var(--text-muted)" }}>{l}</p>
          </div>
        ))}
      </div>
    </div>
  )
  if (type === "payroll") return (
    <div className="card-glow sheen lift" style={{ background:"var(--surface)",border:"1px solid var(--border)",borderRadius:"1rem",padding:"1.25rem" }}>
      <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:"1.25rem" }}>
        <div>
          <p style={{ fontSize:"0.6875rem",color:"var(--text-muted)",marginBottom:"0.25rem" }}>March 2025 Payroll</p>
          <p className="font-serif" style={{ fontSize:"2rem",color:"var(--text-primary)",lineHeight:1 }}>$284,320</p>
        </div>
        <span style={{ background:"color-mix(in srgb, var(--primary) 15%, transparent)",color:"var(--primary)",fontSize:"0.6875rem",fontWeight:600,padding:"4px 10px",borderRadius:"6px" }}>Processed ✓</span>
      </div>
      {[["Base salaries",85,"$241,200"],["Bonuses & commissions",10,"$28,400"],["Benefits & deductions",5,"$14,720"]].map(([l,p,v],i)=>(
        <div key={i} style={{ marginBottom:"0.875rem" }}>
          <div style={{ display:"flex",justifyContent:"space-between",marginBottom:"5px" }}>
            <span style={{ fontSize:"0.75rem",color:"var(--text-muted)" }}>{l}</span>
            <span style={{ fontSize:"0.75rem",fontWeight:500,color:"var(--text-primary)" }}>{v}</span>
          </div>
          <div style={{ height:"5px",background:"var(--border)",borderRadius:"3px" }}>
            <div style={{ height:"100%",width:`${p}%`,background:"var(--primary)",borderRadius:"3px",animation:"progress-fill 1.2s var(--ease-spring) both" }} />
          </div>
        </div>
      ))}
    </div>
  )
  if (type === "kanban") return (
    <div className="card-glow sheen lift" style={{ background:"var(--surface)",border:"1px solid var(--border)",borderRadius:"1rem",padding:"1.25rem" }}>
      <p style={{ fontSize:"0.8125rem",fontWeight:600,color:"var(--text-primary)",marginBottom:"1rem" }}>Q2 Hiring Sprint</p>
      <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:"0.625rem" }}>
        {[
          {col:"To Do",cards:["Write JDs for Engineering","Set up ATS pipeline"]},
          {col:"In Progress",cards:["Screen 24 applicants","Schedule L2 interviews"]},
          {col:"Done",cards:["Publish 5 job listings","Hire 2 senior devs"]},
        ].map(({col,cards},ci)=>(
          <div key={ci} style={{ background:"var(--background)",borderRadius:"0.625rem",padding:"0.625rem" }}>
            <p style={{ fontSize:"0.5625rem",fontWeight:600,color:"var(--text-muted)",textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:"0.5rem" }}>{col}</p>
            {cards.map((c,ti)=>(
              <div key={ti} style={{ background:"var(--surface)",border:"1px solid var(--border)",borderRadius:"0.375rem",padding:"0.5rem",marginBottom:"0.375rem",fontSize:"0.6875rem",color:"var(--text-primary)",lineHeight:1.4 }}>{c}</div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
  if (type === "leave") return (
    <div className="card-glow sheen lift" style={{ background:"var(--surface)",border:"1px solid var(--border)",borderRadius:"1rem",padding:"1.25rem" }}>
      <p style={{ fontSize:"0.8125rem",fontWeight:600,color:"var(--text-primary)",marginBottom:"1rem" }}>Leave balances — Sarah Chen</p>
      {[["Annual Leave",8,20],["Sick Leave",2,10],["Parental Leave",0,90],["Study Leave",3,5]].map(([lt,used,total],i)=>(
        <div key={i} style={{ marginBottom:"0.875rem" }}>
          <div style={{ display:"flex",justifyContent:"space-between",marginBottom:"5px" }}>
            <span style={{ fontSize:"0.75rem",color:"var(--text-muted)" }}>{lt}</span>
            <span style={{ fontSize:"0.75rem",color:"var(--text-primary)" }}>{used}/{total} days</span>
          </div>
          <div style={{ height:"5px",background:"var(--border)",borderRadius:"3px" }}>
            <div style={{ height:"100%",width:`${(Number(used)/Number(total))*100}%`,background:"var(--primary)",borderRadius:"3px",animation:"progress-fill 1s var(--ease-spring) both" }} />
          </div>
        </div>
      ))}
    </div>
  )
  return (
    <div className="card-glow sheen lift" style={{ background:"var(--surface)",border:"1px solid var(--border)",borderRadius:"1rem",padding:"1.25rem" }}>
      <div style={{ background:"var(--background)",border:"1px solid var(--border)",borderRadius:"0.75rem",padding:"1rem",marginBottom:"1rem" }}>
        <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start" }}>
          <div>
            <p style={{ fontSize:"0.875rem",fontWeight:600,color:"var(--text-primary)" }}>Senior Frontend Engineer</p>
            <p style={{ fontSize:"0.6875rem",color:"var(--text-muted)",marginTop:"2px" }}>Engineering · Remote · Full-time</p>
          </div>
          <span style={{ background:"color-mix(in srgb, var(--primary) 15%, transparent)",color:"var(--primary)",fontSize:"0.625rem",fontWeight:600,padding:"3px 8px",borderRadius:"4px" }}>Active</span>
        </div>
        <div style={{ display:"flex",gap:"1rem",marginTop:"0.75rem" }}>
          {[["Applicants","47"],["Screened","12"],["Interviewed","5"]].map(([l,v],i)=>(
            <div key={i} style={{ textAlign:"center" }}>
              <p style={{ fontSize:"1rem",fontWeight:700,color:"var(--text-primary)" }}>{v}</p>
              <p style={{ fontSize:"0.5625rem",color:"var(--text-muted)" }}>{l}</p>
            </div>
          ))}
        </div>
      </div>
      <p style={{ fontSize:"0.6875rem",fontWeight:600,color:"var(--text-muted)",marginBottom:"0.5rem",textTransform:"uppercase",letterSpacing:"0.06em" }}>Top candidates</p>
      {[["Alex Patel","92","L2 Interview"],["Robin Lee","87","L1 Interview"],["Jordan Park","81","Screening"]].map(([n,s,st],i)=>(
        <div key={i} style={{ display:"flex",alignItems:"center",gap:"0.625rem",padding:"0.5rem 0",borderBottom:i<2?"1px solid var(--border)":"none" }}>
          <div style={{ width:"1.75rem",height:"1.75rem",borderRadius:"50%",background:"var(--primary-glow)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:"0.5625rem",fontWeight:700,color:"var(--primary)",flexShrink:0 }}>{n[0]}</div>
          <p style={{ flex:1,fontSize:"0.75rem",color:"var(--text-primary)",fontWeight:500 }}>{n}</p>
          <span style={{ fontSize:"0.625rem",color:"var(--primary)",fontWeight:600 }}>{s}%</span>
          <span style={{ fontSize:"0.5625rem",color:"var(--text-muted)" }}>{st}</span>
        </div>
      ))}
    </div>
  )
}

export default function FeaturesPage() {
  useScrollReveal()
  return (
    <>
      {/* Hero */}
      <section className="noise" style={{ background:"var(--background)",minHeight:"60vh",display:"flex",alignItems:"center",paddingTop:"6rem",paddingBottom:"5rem",position:"relative",overflow:"hidden" }}>
        <div className="spotlight" />
        <div className="dot-grid" />
        <div className="beam" style={{ top:"50%" }} />
        <div className="orb" style={{ width:400,height:400,top:"15%",right:"-80px",background:"var(--primary-glow)" }} />
        <div className="orb" style={{ width:280,height:280,bottom:"5%",left:"-40px",background:"var(--primary-glow)",animationDelay:"2s" }} />
        <div style={{ position:"absolute",top:"20%",right:"10%",width:"400px",height:"300px",background:"radial-gradient(ellipse, var(--primary-glow) 0%, transparent 70%)",filter:"blur(40px)",pointerEvents:"none" }} />
        <div className="container" style={{ position:"relative",zIndex:5 }}>
          <div style={{ maxWidth:"48rem" }}>
            <div className="hero-eyebrow" style={{ marginBottom:"1.25rem" }}>
              <span className="section-badge shimmer-badge">
                <span className="pulse-dot" />
                Platform features
              </span>
            </div>
            <h1 className="hero-title font-serif" style={{ fontSize:"clamp(2.5rem, 5vw, 4rem)",color:"var(--text-primary)",lineHeight:1.1,marginBottom:"1.25rem" }}>
              Every HR workflow,<br /><span className="shimmer-text">built for scale</span>
            </h1>
            <p className="hero-sub" style={{ fontSize:"1.125rem",color:"var(--text-muted)",lineHeight:1.75,maxWidth:"38rem",marginBottom:"2rem" }}>
              Six purpose-built modules that work independently or as a unified platform. From day-one onboarding to final payslip — WorkSyncPro has you covered.
            </p>
            <div className="hero-cta" style={{ display:"flex",gap:"1rem",flexWrap:"wrap" }}>
              <Link href="/demo" className="btn-primary">Start free trial <ArrowRight size={16} /></Link>
              <Link href="/pricing" className="btn-ghost">View pricing</Link>
            </div>
          </div>
          <div style={{ display:"flex",gap:"0.625rem",flexWrap:"wrap",marginTop:"3rem" }}>
            {features.map(({id,label,icon:Icon})=>(
              <a key={id} href={`#${id}`} style={{ display:"inline-flex",alignItems:"center",gap:"0.375rem",padding:"0.375rem 0.875rem",background:"var(--surface)",border:"1px solid var(--border)",borderRadius:"999px",fontSize:"0.8125rem",color:"var(--text-muted)",textDecoration:"none",transition:"color 0.2s,border-color 0.2s" }}
                onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.color="var(--primary)";(e.currentTarget as HTMLElement).style.borderColor="color-mix(in srgb, var(--primary) 40%, transparent)"}}
                onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.color="var(--text-muted)";(e.currentTarget as HTMLElement).style.borderColor="var(--border)"}}
              ><Icon size={13}/>{label}</a>
            ))}
          </div>
        </div>
      </section>

      {/* Feature sections */}
      {features.map(({id,icon:Icon,label,title,subtitle,desc,bullets,mockup,flip},i)=>(
        <section key={id} id={id} style={{ background:i%2===0?"var(--background)":"var(--surface)",padding:"5rem 0",borderTop:"1px solid var(--border)" }}>
          <div className="container grid-feature-row" style={{ gap:"4rem",direction:flip?"rtl":"ltr" }}>
            <div className="reveal delay-1" style={{ direction:"ltr" }}>
              <div style={{ display:"flex",alignItems:"center",gap:"0.75rem",marginBottom:"1.25rem" }}>
                <div style={{ width:"3rem",height:"3rem",borderRadius:"1rem",background:"var(--primary-glow)",border:"1px solid color-mix(in srgb, var(--primary) 25%, transparent)",display:"flex",alignItems:"center",justifyContent:"center",transition:"transform 0.4s var(--ease-spring),box-shadow 0.3s" }}
                  onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.transform="scale(1.12) rotate(-6deg)";(e.currentTarget as HTMLElement).style.boxShadow="var(--glow-hover)"}}
                  onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.transform="";(e.currentTarget as HTMLElement).style.boxShadow=""}}
                ><Icon size={20} color="var(--primary)"/></div>
                <span className="section-badge">{label}</span>
              </div>
              <h2 className="font-serif" style={{ fontSize:"clamp(1.75rem, 3vw, 2.5rem)",color:"var(--text-primary)",lineHeight:1.2,marginBottom:"0.5rem" }}>{title}</h2>
              <p style={{ fontSize:"1rem",color:"var(--primary)",fontWeight:500,marginBottom:"1rem" }}>{subtitle}</p>
              <p style={{ color:"var(--text-muted)",lineHeight:1.75,marginBottom:"1.5rem" }}>{desc}</p>
              <ul style={{ listStyle:"none",padding:0,display:"flex",flexDirection:"column",gap:"0.625rem",marginBottom:"1.75rem" }}>
                {bullets.map((b,bi)=>(
                  <li key={bi} style={{ display:"flex",alignItems:"flex-start",gap:"0.625rem" }}>
                    <div style={{ width:"1.125rem",height:"1.125rem",borderRadius:"50%",background:"var(--primary-glow)",border:"1px solid color-mix(in srgb, var(--primary) 30%, transparent)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:"2px" }}>
                      <Check size={8} color="var(--primary)" strokeWidth={3}/>
                    </div>
                    <span style={{ fontSize:"0.9375rem",color:"var(--text-muted)",lineHeight:1.6 }}>{b}</span>
                  </li>
                ))}
              </ul>
              <Link href="/demo" style={{ display:"inline-flex",alignItems:"center",gap:"0.375rem",color:"var(--primary)",fontSize:"0.9375rem",fontWeight:500,textDecoration:"none",transition:"gap 0.2s" }}
                onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.gap="0.75rem"}}
                onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.gap="0.375rem"}}
              >See it in action <ChevronRight size={16}/></Link>
            </div>
            <div className="reveal reveal-scale delay-2" style={{ direction:"ltr" }}>
              <FeatureMockup type={mockup}/>
            </div>
          </div>
        </section>
      ))}

      {/* Bottom CTA */}
      <section style={{ background:"var(--primary-dark)",padding:"5rem 0",textAlign:"center",position:"relative",overflow:"hidden" }}>
        <div style={{ position:"absolute",inset:0,background:"radial-gradient(ellipse at center, color-mix(in srgb, var(--primary) 20%, transparent), transparent 70%)",pointerEvents:"none" }} />
        <div className="container" style={{ position:"relative",zIndex:2 }}>
          <div className="reveal">
            <h2 className="font-serif" style={{ fontSize:"clamp(2rem, 4vw, 3rem)",color:"#ffffff",marginBottom:"1rem" }}>Ready to see it in action?</h2>
            <p style={{ color:"rgba(255,255,255,0.75)",maxWidth:"36rem",margin:"0 auto 2rem",lineHeight:1.7 }}>
              Book a 30-minute live demo and we'll walk you through the features most relevant to your team's challenges.
            </p>
            <Link href="/demo" style={{ display:"inline-flex",alignItems:"center",gap:"0.5rem",padding:"0.875rem 2rem",background:"#ffffff",color:"var(--primary-dark)",fontWeight:700,borderRadius:"0.625rem",textDecoration:"none",transition:"transform 0.2s,box-shadow 0.2s" }}
              onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.transform="translateY(-2px)";(e.currentTarget as HTMLElement).style.boxShadow="0 8px 32px rgba(0,0,0,0.25)"}}
              onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.transform="";(e.currentTarget as HTMLElement).style.boxShadow=""}}
            >Book a demo <ArrowRight size={16}/></Link>
          </div>
        </div>
      </section>
    </>
  )
}
