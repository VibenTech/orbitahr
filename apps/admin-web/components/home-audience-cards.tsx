import Link from "next/link"
import { ArrowUpRight, CalendarDays, Check, Clock3, Users, WalletCards } from "lucide-react"

export function HomeAudienceCards({ audiences: cmsAudiences, eyebrow, heading, description, exploreLabel, exploreSuffix, illustrationNote, copy = {} }: { audiences?: { id: string; label: string; title: string; description: string; href?: string; imageUrl?: string; imageAlt?: string }[]; eyebrow?: string; heading?: string; description?: string; exploreLabel?: string; exploreSuffix?: string; illustrationNote?: string; copy?: Record<string, string> }) {
  const audiences = cmsAudiences ?? []
  return (
    <section className="home-audience-section" aria-labelledby="home-audience-heading">
      <div className="container">
        <header className="home-reference-heading home-section-intro reveal">
          <p className="home-eyebrow">{eyebrow}</p>
          <h2 id="home-audience-heading">{heading}</h2>
          <p>{description}</p>
        </header>
        <div className="home-audience-grid">
          {audiences.map((audience, index) => (
            <article className={`home-audience-card home-audience-card-${audience.id} reveal delay-${index + 1}`} key={audience.id}>
              <div className="home-audience-visual" aria-hidden={!audience.imageUrl}>
                {audience.imageUrl ? <img className="home-audience-cms-image" src={audience.imageUrl} alt={audience.imageAlt ?? ''} /> : <>
                  {audience.id === "hr" && <div className="audience-team-visual"><div className="audience-visual-head"><span>{copy.peopleOverviewLabel}</span><span>{copy.workspaceLabel}</span></div><div className="audience-stat-row"><div><Users /><strong>{copy.peopleLabel}</strong><small>{copy.employeeRecordsLabel}</small></div><div><CalendarDays /><strong>{copy.requestsLabel}</strong><small>{copy.leaveAttendanceLabel}</small></div></div><div className="audience-list-line"><i /><span /><b /></div><div className="audience-list-line"><i /><span /><b /></div><div className="audience-list-line"><i /><span /><b /></div></div>}
                  {audience.id === "managers" && <div className="audience-manager-visual"><div className="audience-request-mark"><CalendarDays /></div><div className="audience-request-content"><small>{copy.leaveRequestLabel}</small><strong>{copy.reviewTeamRequestLabel}</strong><span>{copy.readyForDecisionLabel}</span></div><div className="audience-request-actions"><span>{copy.reviewRequestLabel}</span><Check /></div><div className="audience-side-note"><Clock3 /><span>{copy.attendanceViewLabel}</span></div></div>}
                  {audience.id === "employees" && <div className="audience-self-visual"><div className="audience-self-top"><span>{copy.myWorkspaceLabel}</span><i /></div><div className="audience-self-profile"><span className="audience-self-avatar"><Users /></span><span><b>{copy.employeeSelfServiceLabel}</b><small>{copy.workInOnePlaceLabel}</small></span></div><div className="audience-self-actions"><span><Clock3 />{copy.audienceAttendanceLabel}</span><span><CalendarDays />{copy.requestLeaveLabel}</span><span><WalletCards />{copy.payslipsLabel}</span></div></div>}
                </>}
              </div>
              <div className="home-audience-copy"><span>{audience.label}</span><h3>{audience.title}</h3><p>{audience.description}</p>{audience.href && <Link href={audience.href} aria-label={`${audience.label}: ${exploreSuffix ?? ''}`}>{exploreLabel} <ArrowUpRight size={15} /></Link>}</div>
            </article>
          ))}
        </div>
        <p className="home-preview-note">{illustrationNote}</p>
      </div>
    </section>
  )
}
