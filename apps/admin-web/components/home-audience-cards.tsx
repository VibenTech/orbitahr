import Link from "next/link"
import { ArrowUpRight, CalendarDays, Check, Clock3, Users, WalletCards } from "lucide-react"

const audiences = [
  { id: "hr", label: "For HR teams", title: "A clearer view of your people work.", description: "Keep employee information, requests and day-to-day operations together.", href: "/products/employee-directory" },
  { id: "managers", label: "For managers", title: "Keep team decisions moving.", description: "Review attendance and leave requests in the flow of your work.", href: "/products/leave-management" },
  { id: "employees", label: "For employees", title: "Everyday tasks, in reach.", description: "Find your information and handle common requests through self-service.", href: "/products/attendance" },
]

export function HomeAudienceCards() {
  return (
    <section className="home-audience-section" aria-labelledby="home-audience-heading">
      <div className="container">
        <header className="home-reference-heading home-section-intro reveal">
          <p className="home-eyebrow">A workspace for real work</p>
          <h2 id="home-audience-heading">Built for everyone.</h2>
          <p>Give every person a useful view of the same connected workplace.</p>
        </header>
        <div className="home-audience-grid">
          {audiences.map((audience, index) => (
            <article className={`home-audience-card home-audience-card-${audience.id} reveal delay-${index + 1}`} key={audience.id}>
              <div className="home-audience-visual" aria-hidden="true">
                {audience.id === "hr" && <div className="audience-team-visual"><div className="audience-visual-head"><span>People overview</span><span>Workspace</span></div><div className="audience-stat-row"><div><Users /><strong>People</strong><small>Employee records</small></div><div><CalendarDays /><strong>Requests</strong><small>Leave & attendance</small></div></div><div className="audience-list-line"><i /><span /><b /></div><div className="audience-list-line"><i /><span /><b /></div><div className="audience-list-line"><i /><span /><b /></div></div>}
                {audience.id === "managers" && <div className="audience-manager-visual"><div className="audience-request-mark"><CalendarDays /></div><div className="audience-request-content"><small>LEAVE REQUEST</small><strong>Review a team request</strong><span>Ready for your decision</span></div><div className="audience-request-actions"><span>Review request</span><Check /></div><div className="audience-side-note"><Clock3 /><span>Attendance view</span></div></div>}
                {audience.id === "employees" && <div className="audience-self-visual"><div className="audience-self-top"><span>My workspace</span><i /></div><div className="audience-self-profile"><span className="audience-self-avatar"><Users /></span><span><b>Employee self-service</b><small>Your work, in one place</small></span></div><div className="audience-self-actions"><span><Clock3 />Attendance</span><span><CalendarDays />Request leave</span><span><WalletCards />Payslips</span></div></div>}
              </div>
              <div className="home-audience-copy"><span>{audience.label}</span><h3>{audience.title}</h3><p>{audience.description}</p><Link href={audience.href} aria-label={`${audience.label}: explore OrbitaHR`}>Explore <ArrowUpRight size={15} /></Link></div>
            </article>
          ))}
        </div>
        <p className="home-preview-note">Interface illustrations are sample layouts, not live customer data.</p>
      </div>
    </section>
  )
}
