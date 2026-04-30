"use client"

import { useState, useEffect } from "react"

const sections = [
  { id:"introduction",      title:"Introduction" },
  { id:"data-collected",    title:"Data We Collect" },
  { id:"how-we-use",        title:"How We Use Data" },
  { id:"sharing",           title:"Data Sharing" },
  { id:"retention",         title:"Data Retention" },
  { id:"security",          title:"Security" },
  { id:"your-rights",       title:"Your Rights" },
  { id:"cookies",           title:"Cookies" },
  { id:"contact",           title:"Contact Us" },
]

export default function PrivacyPage() {
  const [active, setActive] = useState("introduction")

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
            <span className="shimmer-text">Privacy</span> Policy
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
            { id:"introduction", title:"Introduction", body:"WorkSyncPro, Inc. ('WorkSyncPro', 'we', 'us', or 'our') operates the WorkSyncPro HRMS platform (the 'Service'). This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our Service. Please read this policy carefully. If you disagree with its terms, please discontinue use of the Service. We reserve the right to make changes to this policy at any time. We will alert you about any changes by updating the 'Last updated' date." },
            { id:"data-collected", title:"Data We Collect", body:"We collect information you provide directly to us, such as when you create an account, import employee data, or contact support. This includes: personal identifiers (name, email, employee ID); employment data (department, role, salary, attendance records); device and usage data (IP address, browser type, pages visited); and communication data (support tickets, chat messages). We do not sell personal data to third parties under any circumstances." },
            { id:"how-we-use", title:"How We Use Data", body:"We use the information we collect to: provide, maintain, and improve the Service; process payroll and HR transactions on your behalf; send transactional and service communications; enforce our terms and policies; comply with legal obligations; and generate aggregated, anonymized analytics that cannot identify individual users. We process tenant employee data solely as a data processor acting on your instructions as data controller." },
            { id:"sharing", title:"Data Sharing", body:"We may share your information with: service providers who assist in our operations (AWS, Stripe, SendGrid) under strict data processing agreements; professional advisors (lawyers, accountants) under confidentiality obligations; law enforcement or government bodies when required by valid legal process; and successors in a merger or acquisition, with advance notice to you. We never share personally identifiable employee data for advertising or marketing purposes." },
            { id:"retention", title:"Data Retention", body:"We retain account data for the duration of your subscription plus 90 days after cancellation, during which you may export your data. After this period, we permanently delete all workspace data from our systems within 30 days. Backup copies may persist for up to an additional 60 days in encrypted form. You may request earlier deletion by contacting privacy@worksyncpro.com." },
            { id:"security", title:"Security", body:"WorkSyncPro is SOC 2 Type II certified. We implement AES-256 encryption at rest, TLS 1.3 in transit, role-based access controls, multi-factor authentication options, continuous intrusion monitoring, and annual third-party penetration tests. Our security status page is publicly available. In the event of a data breach affecting your workspace, we will notify you within 72 hours as required by GDPR and applicable laws." },
            { id:"your-rights", title:"Your Rights", body:"Depending on your jurisdiction, you may have the right to: access the personal data we hold about you; correct inaccurate data; request deletion ('right to be forgotten'); restrict or object to processing; data portability (receive your data in a machine-readable format); and withdraw consent at any time. To exercise these rights, contact privacy@worksyncpro.com. We will respond within 30 days. EU residents may also lodge a complaint with their local supervisory authority." },
            { id:"cookies", title:"Cookies", body:"We use essential cookies to authenticate sessions and remember preferences. We use analytics cookies (with your consent) to understand how the Service is used. We do not use advertising cookies. You can control cookie preferences in your browser settings or through our cookie consent banner. Disabling essential cookies may affect Service functionality." },
            { id:"contact", title:"Contact Us", body:"If you have questions about this Privacy Policy or our data practices, please contact our Data Protection Officer at: privacy@worksyncpro.com. WorkSyncPro, Inc., 340 Pine Street, San Francisco, CA 94104, United States. For EU/EEA inquiries, you may also contact our EU Representative at eu-privacy@worksyncpro.com." },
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
