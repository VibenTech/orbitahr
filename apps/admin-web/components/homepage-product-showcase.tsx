"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowRight, ArrowUpRight, Check, CheckCircle2, Clock3, FileText, LayoutDashboard, Search, Users } from "lucide-react"
import { OrbitaMark } from "@/components/orbita-mark"

const VIEWS = [
  { id: "overview", label: "Start with the whole picture", short: "Overview", description: "See who’s here, what needs attention, and what’s next—all in one place.", href: "/products", icon: LayoutDashboard },
  { id: "people", label: "Keep your people connected", short: "People", description: "Find the right person and keep their role, team and employee details together.", href: "/products/employee-directory", icon: Users },
  { id: "attendance", label: "Make every workday clearer", short: "Attendance", description: "Review check-ins and leave alongside the people behind each record.", href: "/products/attendance", icon: Clock3 },
  { id: "payroll", label: "Get ready for payroll", short: "Payroll", description: "Review employee changes, attendance and leave before the next payroll run.", href: "/products/payroll", icon: FileText },
] as const
const PEOPLE = [
  { name: "Aisha Khan", initials: "AK", role: "Product designer", team: "Design", time: "09:02 AM", location: "Office", status: "On time" },
  { name: "Daniel Lee", initials: "DL", role: "Frontend engineer", team: "Engineering", time: "08:56 AM", location: "Remote", status: "On time" },
  { name: "Maya Patel", initials: "MP", role: "People partner", team: "People", time: "—", location: "On leave", status: "Approved leave" },
  { name: "Omar Ahmed", initials: "OA", role: "Account manager", team: "Sales", time: "09:18 AM", location: "Office", status: "Review" },
]
const CHECKS = ["Employee details reviewed", "Attendance exceptions resolved", "Leave records reviewed"]

export function HomepageProductShowcase() {
  const [activeId, setActiveId] = useState<string>("overview")
  const [query, setQuery] = useState("")
  const [approved, setApproved] = useState(false)
  const [checks, setChecks] = useState([true, false, true])
  const active = VIEWS.find(view => view.id === activeId) ?? VIEWS[0]
  const rows = PEOPLE.filter(person => `${person.name} ${person.team}`.toLowerCase().includes(query.toLowerCase()))
  const completed = checks.filter(Boolean).length
  const select = (id: string) => { setActiveId(id); setQuery("") }
  const metrics = activeId === "payroll" ? [["Employees in this run", "128", "October payroll"], ["Review checklist", `${completed}/3`, "Preparation steps"], ["Next payroll date", "Oct 31", "Monthly schedule"]] : [["Total employees", "128", "Across 8 teams"], ["Checked in today", "116", "Office + remote"], ["Pending requests", approved ? "3" : "4", "Ready for review"]]

  return (
    <div className="workflow-tour">
      <div className="workflow-choices" role="group" aria-label="Choose a workflow to preview">
        <p className="workflow-kicker">EXPLORE A WORKDAY</p>
        {VIEWS.map((view, index) => { const Icon = view.icon; return (
          <button type="button" key={view.id} className={activeId === view.id ? "is-active" : ""} aria-pressed={activeId === view.id} aria-controls="workflow-preview" onClick={() => select(view.id)}>
            <span className="workflow-choice-icon"><Icon size={19} /></span>
            <span><small>0{index + 1} / {view.short}</small><strong>{view.label}</strong>{activeId === view.id && <span className="workflow-choice-description">{view.description}</span>}</span>
            <ArrowRight size={17} className="workflow-choice-arrow" />
          </button>
        ) })}
        <Link href={active.href} className="workflow-explore">Explore {active.short === "Overview" ? "the platform" : active.short.toLowerCase()} <ArrowUpRight size={16} /></Link>
      </div>

      <div className="workflow-preview" id="workflow-preview" role="region" aria-label={`${active.short} product preview with sample data`}>
        <div className="workflow-chrome"><span><OrbitaMark /> OrbitaHR <i>/</i> Acme workspace</span><small>Interactive preview · Sample data</small></div>
        <div className="workflow-app">
          <div className="workflow-app-nav" aria-hidden="true">{VIEWS.map(view => { const Icon = view.icon; return <Icon key={view.id} size={18} className={view.id === activeId ? "is-active" : ""} /> })}<span>AC</span></div>
          <div className="workflow-screen" key={activeId}>
            <header className="workflow-screen-header"><div><p>WORKSPACE / {active.short.toUpperCase()}</p><h3>{activeId === "overview" ? "A clearer start to your day." : activeId === "people" ? "Your people, in one place." : activeId === "attendance" ? "Today’s attendance." : "A confident start to payroll."}</h3></div><span className="workflow-date">October 2026</span></header>
            <div className="workflow-metrics">{metrics.map(([label, value, detail]) => <div key={label}><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>)}</div>

            {activeId === "overview" ? <div className="workflow-overview">
              <div className="workflow-panel"><div className="workflow-panel-title"><h4>Your team this week</h4><span>Attendance</span></div><div className="workflow-chart" role="img" aria-label="Sample attendance: Monday 112, Tuesday 119, Wednesday 116, Thursday 121, Friday 114 employees"><div className="workflow-chart-bars">{[112, 119, 116, 121, 114].map((count, i) => <div key={i}><span>{count}</span><i style={{ height: `${count / 128 * 100}%`, animationDelay: `${i * 70}ms` }} /><small>{["Mon", "Tue", "Wed", "Thu", "Fri"][i]}</small></div>)}</div></div><p className="workflow-chart-note"><span /> Checked-in employees <b>128 total</b></p></div>
              <div className="workflow-panel workflow-attention"><div className="workflow-panel-title"><h4>Needs your attention</h4><span>{approved ? "3" : "4"}</span></div><div className="workflow-request"><span className="workflow-avatar">AK</span><div><strong>Aisha Khan</strong><p>Annual leave · Oct 22–23</p></div></div><p className="workflow-request-note">2 days requested. The team calendar is ready for your review.</p><button type="button" onClick={() => setApproved(true)} disabled={approved} className="workflow-approve">{approved ? <><CheckCircle2 size={16} /> Leave approved</> : <>Approve sample request <ArrowRight size={15} /></>}</button><p className="workflow-feedback" role="status">{approved ? "Sample request updated. Pending count reduced." : "Try approving this sample request."}</p><div className="workflow-next"><Clock3 size={15} /><span>Next up<strong>Review attendance exceptions</strong></span></div></div>
            </div> : activeId === "payroll" ? <div className="workflow-panel workflow-payroll"><div className="workflow-panel-title"><h4>October preparation checklist</h4><span>{completed === 3 ? "Ready to review" : "In progress"}</span></div><div className="workflow-progress" role="progressbar" aria-label="Payroll preparation" aria-valuemin={0} aria-valuemax={3} aria-valuenow={completed}><span style={{ width: `${completed / 3 * 100}%` }} /></div>{CHECKS.map((label, index) => <label className="workflow-check" key={label}><input type="checkbox" checked={checks[index]} onChange={() => setChecks(values => values.map((value, i) => i === index ? !value : value))} /><span>{label}</span><small>{checks[index] ? "Reviewed" : "Needs review"}</small></label>)}<p className="workflow-payroll-note" role="status"><FileText size={16} />{completed === 3 ? "All sample inputs reviewed. Your preparation checklist is complete." : "Review the remaining inputs before preparing payroll."}</p></div> : <div className="workflow-panel workflow-directory"><div className="workflow-panel-title"><h4>{activeId === "people" ? "Employee directory" : "Daily attendance"}</h4><label className="workflow-search"><Search size={14} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Find a person…" aria-label="Search sample employees" /></label></div><div className="workflow-table-scroll"><table><thead><tr><th>Employee</th><th>{activeId === "people" ? "Department" : "Check-in"}</th><th>{activeId === "people" ? "Role" : "Location"}</th><th>Status</th></tr></thead><tbody>{rows.map(person => <tr key={person.name}><td><span className="workflow-person"><span className="workflow-avatar">{person.initials}</span>{person.name}</span></td><td>{activeId === "people" ? person.team : person.time}</td><td>{activeId === "people" ? person.role : person.location}</td><td><span className={`workflow-status ${activeId === "attendance" && person.status === "Review" ? "is-review" : ""}`}>{activeId === "people" ? <><Check size={11} /> Active</> : person.status}</span></td></tr>)}</tbody></table>{rows.length === 0 && <p className="workflow-empty">No sample employees match “{query}”.</p>}</div></div>}
            <div className="workflow-screen-foot"><span><CheckCircle2 size={14} /> People, time and payroll in one workspace</span><span>Illustrative product view</span></div>
          </div>
        </div>
      </div>
      <div className="workflow-outcomes"><span><Users size={18} /><strong>One employee record</strong>Keep the essentials together.</span><span><Clock3 size={18} /><strong>Clear daily decisions</strong>See what needs your attention.</span><span><FileText size={18} /><strong>Better payroll preparation</strong>Review the inputs in context.</span></div>
    </div>
  )
}
