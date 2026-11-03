import { AnimatedCounter } from "@/components/animated-counter"
import Link from "next/link"
import { ArrowRight, Heart, Zap, Shield, Globe } from "lucide-react"
import type { PublishedCmsPage } from '@/lib/cms-public'
import { originalText } from '@/lib/cms-original-content'

/** Original pre-CMS markup; only content values are CMS-backed. */
export default function OriginalPage({ page }: { page: PublishedCmsPage }) {
  const text = (key: string) => originalText(page, "about", key)


function OriginalView() {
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
                {text("copy-4ddf871d1f40")}</span>
            </div>
            <h1 className="hero-title font-serif" style={{ fontSize:"clamp(2.5rem,5vw,4rem)",color:"var(--text-primary)",lineHeight:1.1,marginBottom:"1.5rem" }}>
              {text("copy-9e3878dd54f4")}<br/><span className="shimmer-text">{text("copy-5761f02f6cf9")}</span>
            </h1>
            <p className="hero-sub" style={{ fontSize:"1.125rem",color:"var(--text-muted)",lineHeight:1.8,marginBottom:"1rem" }}>
              {text("copy-122da9c62c49")}</p>
            <p className="hero-cta" style={{ fontSize:"1.125rem",color:"var(--text-muted)",lineHeight:1.8 }}>
              {text("copy-1334882babcc")}</p>
          </div>
        </div>
      </section>

      {/* Mission + values */}
      <section style={{ background:"var(--surface)",padding:"5rem 0",borderTop:"1px solid var(--border)" }}>
        <div className="container grid-2col" style={{ gap:"4rem",alignItems:"start" }}>
          <div className="reveal">
            <span className="section-badge" style={{ marginBottom:"1.25rem" }}>{text("copy-43166268ac9a")}</span>
            <h2 className="font-serif" style={{ fontSize:"clamp(1.75rem,3vw,2.5rem)",color:"var(--text-primary)",lineHeight:1.2,marginBottom:"1.25rem" }}>
              {text("copy-2ad05fd997cb")}</h2>
            <p style={{ color:"var(--text-muted)",lineHeight:1.8,marginBottom:"1.25rem" }}>
              {text("copy-771d62075b1f")}</p>
            <p style={{ color:"var(--text-muted)",lineHeight:1.8,marginBottom:"1.25rem" }}>
              {text("copy-58959374b702")}</p>
            <p style={{ color:"var(--text-muted)",lineHeight:1.8 }}>
              {text("copy-1160bf59545f")}</p>
          </div>
          <div>
            <div className="grid-2col-sm" style={{ gap:"1rem" }}>
              {[
                {icon:Heart,title:text("copy-0e0c1bdc0911"),desc:text("copy-90c78bcb3194")},
                {icon:Zap,title:text("copy-908489083540"),desc:text("copy-eeb4caebe46c")},
                {icon:Shield,title:text("copy-60849f6f2413"),desc:text("copy-a685afb3cacd")},
                {icon:Globe,title:text("copy-76fecc6bb8c7"),desc:text("copy-f6e81846d611")},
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
              {label:text("copy-5484987d1141"),to:10000,suffix:"+"},
              {label:text("copy-d47bf1dfb88a"),to:500,suffix:"K+"},
              {label:text("copy-47b88d39db49"),to:6,suffix:""},
              {label:text("copy-69315c72ddd6"),to:98,suffix:"%"},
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
            <span className="section-badge" style={{ marginBottom:"1rem" }}>{text("copy-012a283b46ca")}</span>
            <h2 className="font-serif" style={{ fontSize:"clamp(1.75rem,3vw,2.5rem)",color:"var(--text-primary)" }}>
              {text("copy-5c581f39b5b1")}<span className="shimmer-text">{text("copy-c9022680f888")}</span> {text("copy-6766055de8cd")}</h2>
          </div>
          <div className="grid-4col" style={{ gap:"1.25rem" }}>
            {[
              {init:"AP",name:text("copy-d7c67da370b0"),title:text("copy-e57602fb0cd8"),bio:"Former VP People at Stripe. 15 years building HR systems at scale. Believes the best HR tech is the kind employees forget is there."},
              {init:"LP",name:text("copy-3e73b04e5ddc"),title:text("copy-56d40cca35ed"),bio:"Ex-Palantir engineer. Led infrastructure teams at 3 unicorns. Obsessed with distributed systems that never go down."},
              {init:"DO",name:text("copy-34f2012e057f"),title:text("copy-158722e16620"),bio:"Product lead at Workday and Rippling. Has shipped HR software used by 2M+ employees worldwide."},
              {init:"MS",name:text("copy-e0c862f7b73c"),title:text("copy-7c865eb6ba23"),bio:"Former Head of HR at a 10,000-person retail chain. Joined OrbitaHR to build the support experience she always wanted."},
            ].map(({init,name,title,bio},i)=>(
              <div key={i} className={`reveal card-glow sheen team-card-tilt delay-${i+1}`} style={{ background:"var(--background)",border:"1px solid var(--border)",borderRadius:"1rem",padding:"1.5rem",cursor:"default" }}>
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
            <span className="section-badge" style={{ marginBottom:"1.5rem" }}>{text("copy-c29f8caf40e8")}</span>
            <p style={{ fontSize:"clamp(1.125rem,2vw,1.375rem)",color:"var(--text-muted)",lineHeight:1.8,marginBottom:"2rem" }}>
              {text("copy-e9f8fe521c81")}</p>
            <h2 style={{ fontSize:"clamp(1.5rem,3vw,2rem)",color:"var(--primary)",fontFamily:"'DM Serif Display', serif",lineHeight:1.4,marginBottom:"2rem",padding:"0 2rem",position:"relative" }}>
              {text("copy-6e35ea5cad73")}</h2>
            <p style={{ fontSize:"clamp(1.125rem,2vw,1.375rem)",color:"var(--text-muted)",lineHeight:1.8,marginBottom:"2.5rem" }}>
              {text("copy-8269d749b733")}</p>
            <Link href={text("url-c918c7721b18")} className="btn-primary">
              {text("copy-112a34629ee2")}<ArrowRight size={16}/>
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
  return <OriginalView />
}
