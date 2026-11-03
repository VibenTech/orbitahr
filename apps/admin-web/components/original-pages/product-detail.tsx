import Link from "next/link"
import type { MockupType, FeatureDetails } from "@/lib/features-data"
import { FEATURES_DATA } from "@/lib/features-data"
import {
  Activity, ArrowLeft, ArrowRight, Award, BarChart3, Briefcase, Calendar,
  CheckCircle2, Clock, CreditCard, FileText, Globe, LayoutDashboard,
  LogOut, Megaphone, MessageSquare, Scan, Settings, Shield,
  Target, TrendingUp, UserPlus, Users, Zap, Heart, Layers,
  Network, Lock, ShieldAlert, Cpu, Search,
} from "lucide-react"
import { originalFeature } from '@/lib/cms-original-content'
import type { PublishedCmsPage } from '@/lib/cms-public'
import { originalText } from '@/lib/cms-original-content'

/** Original pre-CMS markup; only content values are CMS-backed. */
export default function OriginalPage({ page }: { page: PublishedCmsPage }) {
  const text = (key: string) => originalText(page, "product-detail", key)


/* Icon map */
const ICON_MAP: Record<string, React.ElementType> = {
  Users, Clock, FileText, Target, Briefcase, BarChart3,
  LayoutDashboard, Globe, Zap, Settings, Shield, Award,
  CreditCard, Activity, Calendar, LogOut, MessageSquare, Megaphone,
  TrendingUp, Layers, Scan, UserPlus, Heart, Network, Lock, ShieldAlert, Cpu,
}



function ConsoleShell({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      background: "var(--surface)",
      border: "1px solid var(--border)",
      borderRadius: "1rem",
      overflow: "hidden",
    }}>
      {/* Window chrome */}
      <div style={{
        background: "var(--surface-raised, var(--surface))",
        borderBottom: "1px solid var(--border)",
        padding: "0.625rem 1rem",
        display: "flex",
        alignItems: "center",
        gap: "0.5rem",
      }}>
        <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#ff5f57", display: "inline-block" }} />
        <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#febc2e", display: "inline-block" }} />
        <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#28c840", display: "inline-block" }} />
        <span style={{ fontSize: "0.6875rem", color: "var(--text-muted)", fontFamily: "'JetBrains Mono', monospace", marginLeft: "0.5rem", letterSpacing: "0.05em" }}>
          {text("copy-89a9a1dc6397")}</span>
      </div>
      <div style={{ padding: "1.5rem" }}>
        {children}
      </div>
      <div style={{ padding: "0.5rem 1rem", borderTop: "1px solid var(--border)", textAlign: "right" }}>
        <span style={{ fontSize: "0.625rem", color: "var(--text-muted)", fontFamily: "'JetBrains Mono', monospace" }}>
          {text("copy-8302076aa97c")}</span>
      </div>
    </div>
  )
}


function DirectoryMockup() {
  const employees = [
    { initials: text("copy-de148153b07d"), name: text("copy-8ae10dfc9a69"), role: text("copy-2eb599402d7a"), dept: text("copy-729bb48d0f86"), color: "var(--primary)" },
    { initials: text("copy-235246ced61d"), name: text("copy-c85b580b2316"), role: text("copy-ffbe4aeb401a"), dept: text("copy-de6b62201f67"), color: "var(--primary-dark, var(--primary))" },
    { initials: text("copy-a5713dc015b2"), name: text("copy-ec7dafcd351f"), role: text("copy-2c0c8cfb39ad"), dept: text("copy-0072e6b93494"), color: "var(--primary-hover)" },
  ]
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
      <div style={{
        display: "flex", alignItems: "center", gap: "0.5rem",
        padding: "0.5rem 0.75rem", borderRadius: "0.5rem",
        background: "var(--primary-glow)", border: "1px solid color-mix(in srgb, var(--primary) 20%, transparent)",
        marginBottom: "0.25rem",
      }}>
        <Search size={12} style={{ color: "var(--text-muted)" }} aria-hidden="true" />
        <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{text("copy-2409705e1af8")}</span>
      </div>
      {employees.map(({ initials, name, role, dept, color }) => (
        <div key={name} style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "0.625rem 0.75rem", borderRadius: "0.625rem",
          border: "1px solid var(--border)",
          background: "var(--background)",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.625rem" }}>
            <span style={{
              width: 32, height: 32, borderRadius: "50%", background: color,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "0.6875rem", fontWeight: 700, color: "var(--background)",
              flexShrink: 0,
            }}>{initials}</span>
            <div>
              <p style={{ fontSize: "0.8125rem", fontWeight: 600, color: "var(--text-primary)", margin: 0 }}>{name}</p>
              <p style={{ fontSize: "0.6875rem", color: "var(--text-muted)", margin: 0 }}>{role}</p>
            </div>
          </div>
          <span style={{
            fontSize: "0.625rem", fontWeight: 700, padding: "2px 8px", borderRadius: 999,
            background: "var(--primary-glow)",
            color: "var(--primary)",
            border: "1px solid color-mix(in srgb, var(--primary) 25%, transparent)",
          }}>{dept}</span>
        </div>
      ))}
    </div>
  )
}


function OrgChartMockup() {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 0, fontSize: "0.75rem" }}>
      <div style={{
        background: "var(--primary-glow)", border: "1px solid color-mix(in srgb, var(--primary) 30%, transparent)",
        borderRadius: "0.625rem", padding: "0.5rem 1rem", textAlign: "center",
      }}>
        <p style={{ fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>{text("copy-9fa05b947b66")}</p>
        <p style={{ color: "var(--primary)", margin: 0, fontSize: "0.625rem" }}>{text("copy-59b8d8efdd8f")}</p>
      </div>
      <div style={{ width: 1, height: 20, background: "var(--border)" }} />
      <div style={{ width: 160, height: 1, background: "var(--border)" }} />
      <div style={{ display: "flex", gap: "1rem", marginTop: 0 }}>
        {[[text("copy-9029d2785b95"), text("copy-3930dc610b07")], [text("copy-42c36d1b4210"), text("copy-e7f67dded93a")]].map(([name, title]) => (
          <div key={name} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div style={{ width: 1, height: 20, background: "var(--border)" }} />
            <div style={{
              background: "var(--surface)", border: "1px solid var(--border)",
              borderRadius: "0.5rem", padding: "0.5rem 0.75rem", textAlign: "center",
            }}>
              <p style={{ fontWeight: 600, color: "var(--text-primary)", margin: 0, fontSize: "0.6875rem" }}>{name}</p>
              <p style={{ color: "var(--text-muted)", margin: 0, fontSize: "0.5625rem" }}>{title}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}


function VaultMockup() {
  const docs = [
    { name: text("copy-6929bfd5c3e3"), status: "Signed", statusColor: "#22c55e" },
    { name: text("copy-2d6c0502fddd"), status: "Signed", statusColor: "#22c55e" },
    { name: text("copy-738941cd7a4e"), status: "Pending", statusColor: "var(--primary)" },
  ]
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
      {docs.map(({ name, status, statusColor }) => (
        <div key={name} style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "0.5rem 0.75rem", borderRadius: "0.5rem",
          border: "1px solid var(--border)", background: "var(--background)",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <FileText size={14} style={{ color: "var(--primary)", flexShrink: 0 }} />
            <span style={{ fontSize: "0.6875rem", color: "var(--text-primary)", fontFamily: "'JetBrains Mono', monospace" }}>{name}</span>
          </div>
          <span style={{
            fontSize: "0.5625rem", fontWeight: 700, padding: "2px 7px", borderRadius: 999,
            color: statusColor,
            background: `${statusColor}18`,
            border: `1px solid ${statusColor}40`,
          }}>{status}</span>
        </div>
      ))}
    </div>
  )
}


function DevicesMockup() {
  const devices = [
    { name: text("copy-732332e38179"), tag: text("copy-f03da536bd9b"), serial: "C02F87...", status: "ASSIGNED", ok: false },
    { name: text("copy-0a1e2dbfc4f5"), tag: text("copy-b32dde683d74"), serial: "DM4D91...", status: "AVAILABLE", ok: true },
  ]
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
      {devices.map(({ name, tag, serial, status, ok }) => (
        <div key={tag} style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "0.625rem 0.75rem", borderRadius: "0.625rem",
          border: "1px solid var(--border)", background: "var(--background)",
        }}>
          <div>
            <p style={{ fontWeight: 600, color: "var(--text-primary)", margin: 0, fontSize: "0.8125rem" }}>{name}</p>
            <p style={{ color: "var(--text-muted)", margin: 0, fontSize: "0.625rem", fontFamily: "'JetBrains Mono', monospace" }}>
              {text("copy-7f496b3b16fa")}{tag} {text("copy-6ce74cf04356")}{serial}
            </p>
          </div>
          <span style={{
            fontSize: "0.5625rem", fontWeight: 700, padding: "3px 8px", borderRadius: 999,
            color: ok ? "#22c55e" : "var(--primary)",
            background: ok ? "#22c55e18" : "var(--primary-glow)",
            border: `1px solid ${ok ? "#22c55e40" : "color-mix(in srgb, var(--primary) 30%, transparent)"}`,
          }}>{status}</span>
        </div>
      ))}
    </div>
  )
}


function AttendanceMockup() {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "1rem", padding: "0.5rem 0" }}>
      <div style={{
        width: 96, height: 96, borderRadius: "50%",
        border: "2px solid color-mix(in srgb, var(--primary) 30%, transparent)",
        background: "var(--primary-glow)",
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        animation: "soft-pulse 2s ease-in-out infinite",
      }}>
        <Clock size={22} style={{ color: "var(--primary)" }} />
        <span style={{ fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, color: "var(--primary)", fontSize: "0.75rem", marginTop: 4 }}>
          {text("copy-7af2061f9d6f")}</span>
      </div>
      <span className="section-badge">
        <span className="pulse-dot" /> {text("copy-189eff88a4c6")}</span>
    </div>
  )
}


function PayrollMockup() {
  return (
    <div style={{ borderRadius: "0.625rem", border: "1px solid var(--border)", overflow: "hidden", fontSize: "0.8125rem" }}>
      {[
        { label: text("copy-aa9e9e5d3b82"), value: text("copy-e05696f15372"), color: "var(--text-primary)", bold: true },
        { label: text("copy-b338a27fcd33"), value: text("copy-7ee76b151e75"), color: "#22c55e", bold: false },
        { label: text("copy-3901fa703fbf"), value: text("copy-046f57ba5c22"), color: "#f43f5e", bold: false },
      ].map(({ label, value, color, bold }) => (
        <div key={label} style={{
          display: "flex", justifyContent: "space-between",
          padding: "0.625rem 0.875rem",
          borderBottom: "1px solid var(--border)",
          background: "var(--background)",
          fontWeight: bold ? 700 : 400,
        }}>
          <span style={{ color: "var(--text-muted)" }}>{label}</span>
          <span style={{ color, fontFamily: "'JetBrains Mono', monospace" }}>{value}</span>
        </div>
      ))}
      <div style={{
        display: "flex", justifyContent: "space-between",
        padding: "0.75rem 0.875rem",
        background: "var(--surface)",
        fontWeight: 700,
      }}>
        <span style={{ color: "var(--text-primary)" }}>{text("copy-8966a8f31ee6")}</span>
        <span style={{ color: "var(--primary)", fontFamily: "'JetBrains Mono', monospace" }}>{text("copy-a86b7cde0df6")}</span>
      </div>
    </div>
  )
}


function ReviewsMockup() {
  const bars = [
    { label: text("copy-30dbf58f67e6"), value: text("copy-c2675ac7ab0d"), pct: 96 },
    { label: text("copy-b8923b9d43ca"), value: text("copy-c3eac4bc0109"), pct: 85 },
    { label: text("copy-123329e91ad8"), value: text("copy-4d78f497fc57"), pct: 92 },
  ]
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
      {bars.map(({ label, value, pct }) => (
        <div key={label}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.375rem" }}>
            <span style={{ fontSize: "0.8125rem", color: "var(--text-primary)", fontWeight: 500 }}>{label}</span>
            <span style={{ fontSize: "0.8125rem", color: "var(--primary)", fontWeight: 600 }}>{value}</span>
          </div>
          <div style={{ height: 6, borderRadius: 999, background: "var(--border)", overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${pct}%`, background: "var(--primary)", borderRadius: 999, transition: "width 1s var(--ease-spring)" }} />
          </div>
        </div>
      ))}
    </div>
  )
}


function SandboxMockup() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "0.625rem 0.875rem", borderRadius: "0.625rem",
        background: "var(--primary-glow)",
        border: "1px solid color-mix(in srgb, var(--primary) 25%, transparent)",
      }}>
        <div>
          <span style={{ fontWeight: 700, color: "var(--text-primary)", fontSize: "0.8125rem" }}>
            {text("copy-9b8584a65cec")}</span>
          <p style={{ color: "var(--text-muted)", margin: 0, fontSize: "0.6875rem" }}>{text("copy-a2487c06c652")}</p>
        </div>
        <span className="section-badge">{text("copy-53dd5f4b25e5")}</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.625rem" }}>
        {[[text("copy-db7cd51ddffc"), text("copy-72ce443fe4c3")], [text("copy-dd457fbdc8cd"), text("copy-6c50a5ad645b")]].map(([label, val]) => (
          <div key={label} style={{
            padding: "0.625rem", borderRadius: "0.5rem",
            border: "1px solid var(--border)", background: "var(--background)", textAlign: "center",
          }}>
            <p style={{ fontSize: "0.625rem", color: "var(--text-muted)", margin: "0 0 2px" }}>{label}</p>
            <p style={{ fontWeight: 700, color: "var(--text-primary)", margin: 0, fontSize: "0.875rem", fontFamily: "'JetBrains Mono', monospace" }}>{val}</p>
          </div>
        ))}
      </div>
    </div>
  )
}


function MatrixMockup() {
  const cells = [
    "Enigma", "High Potential", "Star Performer",
    "Dilemma", "Key Contributor", "High Professional",
    "Underperformer", "Effective", "Solid Professional",
  ]
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.375rem" }}>
      {cells.map((cell, idx) => (
        <div key={idx} style={{
          padding: "0.5rem 0.25rem", borderRadius: "0.375rem",
          textAlign: "center", fontSize: "0.625rem",
          border: idx === 2
            ? "1px solid color-mix(in srgb, var(--primary) 40%, transparent)"
            : "1px solid var(--border)",
          background: idx === 2 ? "var(--primary-glow)" : "var(--background)",
          color: idx === 2 ? "var(--primary)" : "var(--text-muted)",
          fontWeight: idx === 2 ? 700 : 400,
          minHeight: 52,
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        }}>
          {cell}
          {idx === 2 && <span style={{ fontSize: "0.5rem", color: "var(--primary)", marginTop: 2 }}>{text("copy-a8b235d2927c")}</span>}
        </div>
      ))}
    </div>
  )
}


function DefaultMockup({ Icon, title }: { Icon: React.ElementType; title: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "1rem", padding: "2rem 0" }}>
      <div style={{
        width: 64, height: 64, borderRadius: "50%",
        background: "var(--primary-glow)",
        border: "1px solid color-mix(in srgb, var(--primary) 20%, transparent)",
        display: "flex", alignItems: "center", justifyContent: "center",
      }}>
        <Icon size={28} style={{ color: "var(--primary)" }} />
      </div>
      <p style={{ fontSize: "0.875rem", color: "var(--text-muted)", margin: 0, textAlign: "center" }}>
        {title} {text("copy-567d194f16e2")}</p>
      <div style={{ display: "flex", gap: "0.5rem" }}>
        {[text("copy-92340695899b"), text("copy-331551b0de41"), text("copy-bdb86505f806")].map(s => (
          <span key={s} className="section-badge" style={{ fontSize: "0.5625rem" }}>{s}</span>
        ))}
      </div>
    </div>
  )
}


function ComingSoonMockup() {
  return (
    <div className="product-coming-soon-panel">
      <span className="product-coming-soon-icon"><Zap size={26} /></span>
      <strong>{text("copy-5259ae656146")}</strong>
      <p>{text("copy-89021a02f30d")}</p>
      <span className="product-status-pill">{text("copy-4f7d64017689")}</span>
    </div>
  )
}


/* Product detail page */
interface PageProps {
  params: Promise<{ slug: string }>
}


function OriginalView() {
  const slug = page.route.split("/").at(-1)!
  const feature = originalFeature(page, FEATURES_DATA[slug])

  if (!feature) {
    return (
      <main style={{ background: "var(--background)", color: "var(--text-primary)", minHeight: "100vh" }}
        className="flex flex-col items-center justify-center px-6">
        <ShieldAlert size={56} style={{ color: "var(--primary)", marginBottom: "1rem" }} className="animate-bounce" />
        <h1 className="font-serif" style={{ fontSize: "1.75rem", fontWeight: 500, marginBottom: "0.5rem" }}>
          {text("copy-e8b45070dbee")}</h1>
        <p style={{ color: "var(--text-muted)", fontSize: "0.9375rem", textAlign: "center", maxWidth: 360, marginBottom: "1.5rem" }}>
          {text("copy-deb7c61e3ab1")}</p>
        <Link href={text("url-d66ca189b1e7")} className="btn-primary">
          {text("copy-64e4ddb3c2a7")}<ArrowRight size={15} />
        </Link>
      </main>
    )
  }

  const FeatureIcon = ICON_MAP[feature.iconName] || Globe
  const isComingSoon = feature.availability === "coming-soon"

  const MockupMap: Record<MockupType, React.ReactNode> = {
    directory: <DirectoryMockup />,
    chart: <OrgChartMockup />,
    vault: <VaultMockup />,
    devices: <DevicesMockup />,
    attendance: <AttendanceMockup />,
    payroll: <PayrollMockup />,
    reviews: <ReviewsMockup />,
    sandbox: <SandboxMockup />,
    matrix: <MatrixMockup />,
    default: <DefaultMockup Icon={FeatureIcon} title={feature.title} />,
  }

  return (
    <main className="product-page" style={{ background: "var(--background)", color: "var(--text-primary)", minHeight: "100vh", overflowX: "hidden" }}>

      {/* Hero */}
      <section style={{ paddingTop: "clamp(2rem, 4vw, 4rem)", paddingBottom: "5rem", position: "relative", overflow: "hidden" }}>
        <div className="dot-grid" />
        {/* Ambient glow */}
        <div style={{
          position: "absolute", top: 0, left: "50%", transform: "translateX(-50%)",
          width: "min(800px, 120vw)", height: 400,
          background: "radial-gradient(ellipse, var(--primary-glow) 0%, transparent 70%)",
          filter: "blur(60px)", opacity: 0.9, pointerEvents: "none",
        }} />

        <div className="container" style={{ position: "relative", zIndex: 10 }}>
          {/* Breadcrumb */}
          <nav className="hero-badge flex items-center gap-2" style={{ fontSize: "0.8125rem", marginBottom: "2rem" }}>
            <Link href={text("url-d66ca189b1e7")} style={{ color: "var(--text-muted)", textDecoration: "none", display: "flex", alignItems: "center", gap: "0.375rem" }}
              className="hover:text-primary transition-colors">
              <ArrowLeft size={13} /> {text("copy-64e4ddb3c2a7")}</Link>
            <ArrowRight size={12} style={{ color: "var(--border)" }} />
            <span style={{ color: "var(--primary)" }}>{feature.category}</span>
            <ArrowRight size={12} style={{ color: "var(--border)" }} />
            <span style={{ color: "var(--text-primary)", fontWeight: 600 }}>{feature.title}</span>
          </nav>

          <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "3rem", alignItems: "start", maxWidth: "72rem" }}
            className="grid-cols-1 lg:grid-cols-2">
            {/* Feature headline */}
            <div>
              <div className="hero-eyebrow product-availability-row mb-4">
                <span className="section-badge">
                  <FeatureIcon size={11} /> {feature.category}
                </span>
                {isComingSoon && <span className="product-status-pill">{text("copy-4f7d64017689")}</span>}
              </div>
              <h1 className="hero-title font-serif" style={{
                fontSize: "clamp(2rem, 5vw, 3.75rem)",
                fontWeight: 500, lineHeight: 1.08, letterSpacing: "-0.025em",
                marginBottom: "1.25rem",
              }}>
                {feature.headline}
              </h1>
              <p className="hero-sub" style={{
                fontSize: "clamp(1rem, 1.8vw, 1.125rem)",
                color: "var(--text-muted)", lineHeight: 1.75, maxWidth: "44rem",
                marginBottom: "2rem",
              }}>
                {feature.description}
              </p>

              <div className="hero-cta flex flex-wrap gap-3">
                <Link href={isComingSoon ? text("copy-4eb950636535") : text("copy-c918c7721b18")} className="btn-primary">
                  {isComingSoon ? text("copy-c83239f9f916") : text("copy-beae4de3a674")} <ArrowRight size={15} />
                </Link>
                <Link href={text("url-d66ca189b1e7")} className="btn-ghost">
                  <ArrowLeft size={15} /> {text("copy-64e4ddb3c2a7")}</Link>
              </div>
            </div>

            {/* ROI card */}
            <div className="hero-visual" style={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: "1.25rem",
              padding: "2rem",
              minWidth: 220,
              position: "relative",
              overflow: "hidden",
            }}>
              <div style={{
                position: "absolute", top: -30, right: -30, width: 120, height: 120,
                background: "var(--primary-glow)", borderRadius: "50%", filter: "blur(40px)",
              }} />
              <p style={{ fontSize: "0.625rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.12em", fontWeight: 700, marginBottom: "1rem" }}>
                {isComingSoon ? text("copy-4a77b49ae1a6") : text("copy-3861d1e94d1f")}
              </p>
              <div className={isComingSoon ? "product-availability-value" : "shimmer-text"} style={{ fontSize: isComingSoon ? "clamp(2.2rem, 5vw, 3rem)" : "clamp(3rem, 8vw, 4.5rem)", fontWeight: 800, lineHeight: 1, marginBottom: "0.5rem" }}>
                {feature.roi.value}
              </div>
              <p style={{ fontSize: "0.9375rem", color: "var(--text-muted)", fontWeight: 500 }}>
                {feature.roi.label}
              </p>
            </div>
          </div>

          {/* Stats strip */}
          <div className="hero-trust" style={{
            display: "flex", flexWrap: "wrap", gap: "0.75rem",
            marginTop: "3rem", paddingTop: "2rem",
            borderTop: "1px solid var(--border)",
          }}>
            {feature.stats.map(({ label, value }) => (
              <div key={label} style={{
                padding: "0.625rem 1rem",
                background: "var(--surface)",
                border: "1px solid var(--border)",
                borderRadius: "0.625rem",
                display: "flex", alignItems: "center", gap: "0.5rem",
              }}>
                <CheckCircle2 size={12} style={{ color: "var(--primary)", flexShrink: 0 }} />
                <span style={{ fontSize: "0.8125rem", fontWeight: 700, color: "var(--text-primary)" }}>{value}</span>
                <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Mockup and highlights */}
      <section style={{ background: "var(--surface)", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)", padding: "5rem 0" }}>
        <div className="container">
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2.5rem", alignItems: "start" }}
            className="grid-2col">

            {/* Interactive Console Mockup */}
            <div className="reveal">
              <p style={{ fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--primary)", marginBottom: "1rem" }}>
                {isComingSoon ? text("copy-463bf0366547") : text("copy-d61b13d11a68")}
              </p>
              <ConsoleShell>
                {isComingSoon ? <ComingSoonMockup /> : MockupMap[feature.mockupType]}
              </ConsoleShell>
            </div>

            {/* Key Capabilities */}
            <div className="reveal" style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
              <div>
                <p style={{ fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--primary)", marginBottom: "0.75rem" }}>
                  {isComingSoon ? text("copy-cacb6150d4a7") : text("copy-306bbefb8f52")}
                </p>
                <h2 className="font-serif" style={{ fontSize: "clamp(1.5rem, 3vw, 2.25rem)", fontWeight: 500, lineHeight: 1.15, letterSpacing: "-0.02em" }}>
                  {isComingSoon ? text("copy-12f4736725de") : text("copy-fb774bb14eba")}
                </h2>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                {feature.highlights.map(({ name, desc }, i) => (
                  <div key={name} className={`reveal delay-${i + 1}`} style={{
                    display: "flex", gap: "0.875rem", alignItems: "flex-start",
                    padding: "1rem", borderRadius: "0.75rem",
                    background: "var(--background)", border: "1px solid var(--border)",
                  }}>
                    <div style={{
                      width: 32, height: 32, borderRadius: "0.5rem", flexShrink: 0,
                      background: "var(--primary-glow)",
                      border: "1px solid color-mix(in srgb, var(--primary) 25%, transparent)",
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}>
                      <CheckCircle2 size={14} style={{ color: "var(--primary)" }} />
                    </div>
                    <div>
                      <p style={{ fontWeight: 600, color: "var(--text-primary)", margin: "0 0 0.25rem", fontSize: "0.9375rem" }}>{name}</p>
                      <p style={{ color: "var(--text-muted)", margin: 0, fontSize: "0.875rem", lineHeight: 1.65 }}>{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Product details */}
      <section style={{ padding: "3rem 0", background: "var(--background)", borderBottom: "1px solid var(--border)" }}>
        <div className="container">
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "1.5rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <span style={{ fontSize: "0.875rem", color: "var(--text-muted)", fontWeight: 500 }}>
                {text("copy-32d1bfd0c42e")}</span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
              {[text("copy-e452bd1bcf46")].map(badge => (
                <span key={badge} style={{
                  fontSize: "0.6875rem", padding: "4px 10px", borderRadius: "0.375rem",
                  background: "var(--surface)", border: "1px solid var(--border)",
                  color: "var(--text-muted)", fontFamily: "'JetBrains Mono', monospace",
                }}>{badge}</span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Call to action */}
      <section style={{ padding: "6rem 0", background: "var(--surface)" }}>
        <div className="container reveal" style={{ maxWidth: 640, textAlign: "center" }}>
          {isComingSoon ? (
            <span className="product-status-pill product-cta-status">{text("copy-4f7d64017689")}</span>
          ) : (
            <span className="section-badge mb-5 inline-flex">
              <span className="pulse-dot" /> {text("copy-775d1d8ec72b")}</span>
          )}
          <h2 className="font-serif" style={{
            fontSize: "clamp(1.75rem, 4vw, 3rem)", fontWeight: 500,
            lineHeight: 1.1, letterSpacing: "-0.02em", margin: "1rem 0 1.25rem",
          }}>
            {isComingSoon ? text("copy-5832be4a7350") : text("copy-7967747c0956")}
            {isComingSoon ? <span>{feature.title}{text("copy-8a8de823d5ed")}</span> : <span className="shimmer-text">{feature.title}</span>}
          </h2>
          <p style={{ fontSize: "1.0625rem", color: "var(--text-muted)", lineHeight: 1.75, marginBottom: "2.5rem" }}>
            {isComingSoon
              ? text("copy-cc5121949da2")
              : text("copy-073952d1c3c7")}
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.875rem", justifyContent: "center" }}>
            <Link href={isComingSoon ? text("copy-4eb950636535") : text("copy-c918c7721b18")} className="btn-primary">
              {isComingSoon ? text("copy-5fbc0ca89a61") : text("copy-beae4de3a674")} <ArrowRight size={15} />
            </Link>
            <Link href={isComingSoon ? text("copy-d66ca189b1e7") : text("copy-7394a2bb7666")} className="btn-ghost">
              {isComingSoon ? text("copy-0a187a75c740") : text("copy-c3aeb71e7ca8")}
            </Link>
          </div>
        </div>
      </section>

    </main>
  )
}
  return <OriginalView />
}
