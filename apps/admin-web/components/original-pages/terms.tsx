"use client"

import { useState, useEffect } from "react"
import type { PublishedCmsPage } from '@/lib/cms-public'
import { originalText } from '@/lib/cms-original-content'

/** Original pre-CMS markup; only content values are CMS-backed. */
export default function OriginalPage({ page }: { page: PublishedCmsPage }) {
  const text = (key: string) => originalText(page, "terms", key)


const sections = [
  { id:"acceptance",        title:text("copy-dce2e0c90a85") },
  { id:"description",       title:text("copy-cf6de34fed0a") },
  { id:"account",           title:text("copy-58b7ef572bae") },
  { id:"acceptable-use",    title:text("copy-997c65f3c315") },
  { id:"payment",           title:text("copy-5f2cfc6f7cad") },
  { id:"ip",                title:text("copy-0ceef38a020e") },
  { id:"data",              title:text("copy-f6d8a0c467a4") },
  { id:"limitation",        title:text("copy-4cda35a2351b") },
  { id:"termination",       title:text("copy-91c986e5ad11") },
  { id:"contact",           title:text("copy-2b5c3d26721a") },
]


function OriginalView() {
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
            {text("copy-b040ae7d2cf3")}</span>
          <h1 className="font-serif" style={{ fontSize:"clamp(2rem,4vw,3rem)",color:"var(--text-primary)",marginBottom:"0.375rem" }}>
            <span className="shimmer-text">{text("copy-ede548996483")}</span> {text("copy-ea421fe3d0d3")}</h1>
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
            { id:"acceptance", title:text("copy-dce2e0c90a85"), body:text("copy-73cbb2d6088c") },
            { id:"description", title:text("copy-cf6de34fed0a"), body:text("copy-3987678816a2") },
            { id:"account", title:text("copy-58b7ef572bae"), body:text("copy-69a99bfe63cd") },
            { id:"acceptable-use", title:text("copy-997c65f3c315"), body:text("copy-93545ed1e836") },
            { id:"payment", title:text("copy-5f2cfc6f7cad"), body:text("copy-07f3adeaa9de") },
            { id:"ip", title:text("copy-0ceef38a020e"), body:text("copy-8ce938cf60d4") },
            { id:"data", title:text("copy-f6d8a0c467a4"), body:text("copy-faf4fe810186") },
            { id:"limitation", title:text("copy-4cda35a2351b"), body:text("copy-118a8071a6a1") },
            { id:"termination", title:text("copy-91c986e5ad11"), body:text("copy-2bf8c34c2191") },
            { id:"contact", title:text("copy-2b5c3d26721a"), body:text("copy-dae94d7b0ae5") },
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
