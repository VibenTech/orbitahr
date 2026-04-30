"use client"

import { useState, useEffect } from "react"

const sections = [
  { id:"acceptance",        title:"Acceptance of Terms" },
  { id:"description",       title:"Service Description" },
  { id:"account",           title:"Account Responsibilities" },
  { id:"acceptable-use",    title:"Acceptable Use" },
  { id:"payment",           title:"Payment & Billing" },
  { id:"ip",                title:"Intellectual Property" },
  { id:"data",              title:"Data & Privacy" },
  { id:"limitation",        title:"Limitation of Liability" },
  { id:"termination",       title:"Termination" },
  { id:"contact",           title:"Contact" },
]

export default function TermsPage() {
  const [active, setActive] = useState("acceptance")

  useEffect(() => {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => { if(e.isIntersecting) setActive(e.target.id) })
    }, { rootMargin:"-40% 0px -55% 0px" })
    sections.forEach(({ id }) => {
      const el = document.getElementById(id)
      if(el) io.observe(el)
    })
    return () => io.disconnect()
  }, [])

  return (
    <div style={{ background:"var(--surface)",paddingTop:"5rem",minHeight:"100vh" }}>
      {/* Hero strip */}
      <section className="noise" style={{ background:"var(--background)",borderBottom:"1px solid var(--border)",padding:"3rem 0",position:"relative",overflow:"hidden",textAlign:"center" }}>
        <div className="dot-grid"/>
        <div className="beam" style={{ top:"60%" }}/>
        <div className="orb" style={{ width:280,height:280,top:"-40%",left:"50%",transform:"translateX(-50%)",background:"var(--primary-glow)" }}/>
        <div className="container" style={{ position:"relative",zIndex:5 }}>
          <span className="section-badge shimmer-badge" style={{ marginBottom:"1rem" }}>
            <span className="pulse-dot"/>
            Legal
          </span>
          <h1 className="font-serif" style={{ fontSize:"clamp(2rem,4vw,3rem)",color:"var(--text-primary)",marginBottom:"0.375rem" }}>
            <span className="shimmer-text">Terms</span> of Service
          </h1>
          <p style={{ fontSize:"0.875rem",color:"var(--text-muted)",fontFamily:"monospace" }}>Last updated: January 15, 2025</p>
        </div>
      </section>

      <div className="container grid-legal" style={{ gap:"4rem",paddingTop:"3rem",paddingBottom:"5rem" }}>
        {/* Sticky TOC */}
        <nav className="legal-toc" style={{ position:"sticky",top:"6rem" }}>
          <p style={{ fontSize:"0.6875rem",fontWeight:700,textTransform:"uppercase",letterSpacing:"0.1em",color:"var(--text-muted)",fontFamily:"monospace",marginBottom:"1rem" }}>Contents</p>
          <ul style={{ listStyle:"none",padding:0,display:"flex",flexDirection:"column",gap:"2px" }}>
            {sections.map(({id,title})=>(
              <li key={id}>
                <a href={`#${id}`} style={{ display:"block",padding:"0.4375rem 0.75rem",fontSize:"0.875rem",borderRadius:"0.375rem",textDecoration:"none",borderLeft:`2px solid ${active===id?"var(--primary)":"transparent"}`,color:active===id?"var(--primary)":"var(--text-muted)",fontWeight:active===id?600:400,transition:"all 0.2s",background:active===id?"var(--primary-glow)":"transparent" }}>{title}</a>
              </li>
            ))}
          </ul>
        </nav>

        {/* Content */}
        <article style={{ maxWidth:"48rem" }}>
          {[
            { id:"acceptance", title:"Acceptance of Terms", body:"By accessing or using the WorkSyncPro platform, you agree to be bound by these Terms of Service and our Privacy Policy. If you do not agree to these terms, you may not use the Service. These terms apply to all users, including Workspace Administrators, HR Managers, and Employees. If you are accepting these terms on behalf of a company, you represent that you have the authority to bind that company to these terms." },
            { id:"description", title:"Service Description", body:"WorkSyncPro provides a cloud-based Human Resource Management System (HRMS) that enables organizations to manage employee records, attendance, payroll, leave, projects, and recruitment. The Service is provided 'as-is' and 'as-available'. We reserve the right to modify, suspend, or discontinue any part of the Service with reasonable notice. We will use commercially reasonable efforts to maintain 99.9% uptime, as defined in our SLA." },
            { id:"account", title:"Account Responsibilities", body:"You are responsible for maintaining the security of your account credentials. You must immediately notify us of any unauthorized use of your account. You agree not to share login credentials across users — each user must have a unique account. Workspace Administrators are responsible for the actions of all users within their workspace. WorkSyncPro is not liable for any loss or damage arising from unauthorized access to your account." },
            { id:"acceptable-use", title:"Acceptable Use", body:"You agree not to use the Service to: violate any applicable law or regulation; infringe upon intellectual property rights; transmit malware or engage in denial-of-service attacks; scrape or harvest data from the Service; reverse-engineer or decompile the Service; impersonate any person or entity; or harass, threaten, or harm other users. We reserve the right to suspend or terminate accounts that violate these terms without prior notice." },
            { id:"payment", title:"Payment & Billing", body:"Paid plans are billed monthly or annually as selected. All fees are exclusive of taxes unless stated otherwise. You authorize WorkSyncPro to charge your payment method on file at the beginning of each billing cycle. If a payment fails, we will retry three times over five business days before suspending your account. Refunds are issued on a pro-rata basis for annual plans cancelled within 30 days of purchase. Monthly plans are non-refundable." },
            { id:"ip", title:"Intellectual Property", body:"WorkSyncPro and its licensors retain all intellectual property rights in the Service, including software, design, and documentation. You are granted a limited, non-exclusive, non-transferable license to use the Service for your internal business purposes. Your data remains yours — we claim no ownership over content you upload or create within the Service. You grant WorkSyncPro a limited license to process your data solely to provide the Service." },
            { id:"data", title:"Data & Privacy", body:"We process personal data in accordance with our Privacy Policy, which is incorporated into these Terms by reference. You agree that WorkSyncPro may use aggregated, anonymized usage data to improve the Service. For customers subject to GDPR, we act as a data processor and you act as the data controller. A Data Processing Agreement (DPA) is available upon request and is automatically in effect for EU customers. You are responsible for obtaining necessary consents from employees whose data you process using the Service." },
            { id:"limitation", title:"Limitation of Liability", body:"To the fullest extent permitted by law, WorkSyncPro shall not be liable for any indirect, incidental, special, consequential, or punitive damages. Our total liability to you for any claim arising from the use of the Service shall not exceed the total fees paid by you in the twelve months preceding the claim. These limitations apply regardless of the theory of liability (contract, tort, negligence, strict liability) and even if WorkSyncPro has been advised of the possibility of such damages." },
            { id:"termination", title:"Termination", body:"Either party may terminate the agreement with 30 days' written notice. We may terminate immediately for material breach, non-payment, or violation of the Acceptable Use Policy. Upon termination: your access is revoked; you may export your data within 90 days; after 90 days, all data is permanently deleted. Sections relating to intellectual property, payment of outstanding fees, limitation of liability, and governing law survive termination." },
            { id:"contact", title:"Contact", body:"For questions about these Terms, please contact our legal team at legal@worksyncpro.com. WorkSyncPro, Inc., 340 Pine Street, San Francisco, CA 94104. These Terms are governed by the laws of the State of California, without regard to conflict of law principles. Any disputes shall be resolved in the courts of San Francisco County, California." },
          ].map(({id,title,body})=>(
            <section key={id} id={id} style={{ marginBottom:"3rem",scrollMarginTop:"5rem" }}>
              <h2 style={{ fontSize:"1.375rem",fontWeight:600,color:"var(--text-primary)",marginBottom:"1rem",paddingBottom:"0.75rem",borderBottom:"1px solid var(--border)" }}>{title}</h2>
              <p style={{ fontSize:"0.9375rem",color:"var(--text-muted)",lineHeight:1.85 }}>{body}</p>
            </section>
          ))}
        </article>
      </div>
    </div>
  )
}
