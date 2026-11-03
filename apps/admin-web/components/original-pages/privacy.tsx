"use client"

import { useState, useEffect } from "react"
import type { PublishedCmsPage } from '@/lib/cms-public'
import { originalText } from '@/lib/cms-original-content'

/** Original pre-CMS markup; only content values are CMS-backed. */
export default function OriginalPage({ page }: { page: PublishedCmsPage }) {
  const text = (key: string) => originalText(page, "privacy", key)


const sections = [
  { id:"introduction",      title:text("copy-b605350bc002") },
  { id:"data-collected",    title:text("copy-7f459fb29173") },
  { id:"how-we-use",        title:text("copy-9efa2cc9af4c") },
  { id:"sharing",           title:text("copy-79cc9575cb10") },
  { id:"retention",         title:text("copy-6c5a4be839b4") },
  { id:"security",          title:text("copy-8f6fb4eb7f42") },
  { id:"your-rights",       title:text("copy-845345cedf1c") },
  { id:"cookies",           title:text("copy-141395eb3556") },
  { id:"contact",           title:text("copy-98b67063cf8e") },
]


function OriginalView() {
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
            {text("copy-b040ae7d2cf3")}</span>
          <h1 className="font-serif" style={{ fontSize:"clamp(2rem,4vw,3rem)",color:"var(--text-primary)",marginBottom:"0.375rem" }}>
            <span className="shimmer-text">{text("copy-54a57c3147c4")}</span> {text("copy-11346beeec2d")}</h1>
          <p style={{ fontSize:"0.875rem",color:"var(--text-muted)",fontFamily:"monospace" }}>{text("copy-9793c6c3047b")}</p>
        </div>
      </section>

      <div className="container grid-legal" style={{ gap:"4rem",paddingTop:"3rem",paddingBottom:"5rem" }}>
        {/* Sticky TOC */}
        <nav className="legal-toc" style={{ position:"sticky",top:"6rem" }}>
          <p style={{ fontSize:"0.6875rem",fontWeight:700,textTransform:"uppercase",letterSpacing:"0.1em",color:"var(--text-muted)",fontFamily:"monospace",marginBottom:"1rem" }}>{text("copy-437aea62a5bd")}</p>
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
            { id:"introduction", title:text("copy-b605350bc002"), body:text("copy-359eed50ca07") },
            { id:"data-collected", title:text("copy-7f459fb29173"), body:text("copy-5d8fd78d5b3e") },
            { id:"how-we-use", title:text("copy-9efa2cc9af4c"), body:text("copy-2e85ff01420b") },
            { id:"sharing", title:text("copy-79cc9575cb10"), body:text("copy-465b1671845c") },
            { id:"retention", title:text("copy-6c5a4be839b4"), body:text("copy-bb419db3e7e0") },
            { id:"security", title:text("copy-8f6fb4eb7f42"), body:text("copy-7f9dbd3a7200") },
            { id:"your-rights", title:text("copy-845345cedf1c"), body:text("copy-37c478ed88a9") },
            { id:"cookies", title:text("copy-141395eb3556"), body:text("copy-7bb2ed5e21a4") },
            { id:"contact", title:text("copy-98b67063cf8e"), body:text("copy-2074b90adceb") },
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
  return <OriginalView />
}
