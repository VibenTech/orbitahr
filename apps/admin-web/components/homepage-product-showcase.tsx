"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowUpRight, CalendarDays, Check, Clock3, FileText, Search, Users } from "lucide-react"
import { OrbitaMark } from "@/components/orbita-mark"

const VIEWS = [
  {
    id: "people",
    label: "Employee records",
    title: "People at a glance",
    description: "Keep employee details and team information together.",
    href: "/products/employee-directory",
    icon: Users,
    stats: [["Team members", "128"], ["Departments", "8"], ["Profiles to review", "3"]],
    columns: ["Employee", "Role", "Team", "Status"],
    rows: [["Alex Morgan", "People partner", "People", "Active"], ["Jamie Lee", "Product designer", "Product", "Active"], ["Sam Rivera", "Payroll specialist", "Finance", "On leave"]],
  },
  {
    id: "attendance",
    label: "Attendance",
    title: "Review today’s attendance",
    description: "Spot exceptions and see who is on site, remote, or away.",
    href: "/products/attendance",
    icon: Clock3,
    stats: [["Present", "86"], ["Needs review", "3"], ["On leave", "4"]],
    columns: ["Employee", "Check-in", "Work location", "Status"],
    rows: [["Alex Morgan", "08:54", "Office", "On time"], ["Jamie Lee", "09:18", "Remote", "Late"], ["Sam Rivera", "—", "—", "Missing"]],
  },
  {
    id: "leave",
    label: "Leave",
    title: "Leave requests for review",
    description: "Give managers a clear place to review and decide on requests.",
    href: "/products/leave-management",
    icon: CalendarDays,
    stats: [["Waiting for review", "3"], ["People away", "4"], ["Types of leave", "6"]],
    columns: ["Employee", "Request", "Dates", "Status"],
    rows: [["Sam Rivera", "Annual leave", "18–20 Mar", "Pending"], ["Taylor Chen", "Personal leave", "21 Mar", "Pending"], ["Morgan Ellis", "Sick leave", "17 Mar", "Reviewed"]],
  },
  {
    id: "payroll",
    label: "Payroll",
    title: "Prepare the next payroll run",
    description: "Bring reviewed time and employee changes into payroll preparation.",
    href: "/products/payroll",
    icon: FileText,
    stats: [["Run status", "Draft"], ["Items to review", "3"], ["Pay period", "Monthly"]],
    columns: ["Review item", "Source", "Updated", "Status"],
    rows: [["Overtime hours", "Attendance", "Today", "Review"], ["Leave adjustment", "Leave", "Today", "Ready"], ["New employee", "People", "Yesterday", "Ready"]],
  },
  {
    id: "recruitment",
    label: "Recruitment",
    title: "Keep hiring work organized",
    description: "Track job openings and candidate progress in one place.",
    href: "/products/job-postings",
    icon: ArrowUpRight,
    stats: [["Open roles", "4"], ["In review", "6"], ["Interviews", "2"]],
    columns: ["Candidate", "Role", "Stage", "Status"],
    rows: [["Jordan Blake", "Accountant", "Screening", "In review"], ["Casey Patel", "HR associate", "Interview", "Scheduled"], ["Riley Park", "Designer", "Shortlisted", "In review"]],
  },
]

export function HomepageProductShowcase() {
  const [activeId, setActiveId] = useState("attendance")
  const active = VIEWS.find(view => view.id === activeId) ?? VIEWS[1]
  const ActiveIcon = active.icon

  return (
    <div className="home-product-showcase" role="region" aria-label="Illustrative OrbitaHR product preview">
      <div className="home-product-window-bar">
        <div className="home-product-window-dots" aria-hidden="true"><i /><i /><i /></div>
        <span>OrbitaHR workspace</span>
        <span className="home-product-sample-label">Sample data</span>
      </div>

      <div className="home-product-app">
        <aside className="home-product-sidebar" aria-label="Preview sections">
          <div className="home-product-sidebar-brand"><OrbitaMark /> OrbitaHR</div>
          <p>WORKSPACE</p>
          {VIEWS.slice(0, 4).map(view => {
            const Icon = view.icon
            return (
              <button key={view.id} type="button" className={active.id === view.id ? "is-active" : ""} onClick={() => setActiveId(view.id)} aria-pressed={active.id === view.id}>
                <Icon size={15} /> {view.label}
              </button>
            )
          })}
        </aside>

        <div className="home-product-screen">
          <div className="home-product-screen-head">
            <div>
              <p className="home-product-breadcrumb">Workspace <span>/</span> {active.label}</p>
              <h2>{active.title}</h2>
              <p>{active.description}</p>
            </div>
            <span className="home-product-date">This month</span>
          </div>

          <div className="home-product-stats">
            {active.stats.map(([label, value]) => (
              <div key={label}><span>{label}</span><strong>{value}</strong></div>
            ))}
          </div>

          <div className="home-product-table-wrap">
            <div className="home-product-table-title">
              <strong>{active.id === "attendance" ? "Attendance overview" : active.label}</strong>
              <span><Search size={13} /> Search</span>
            </div>
            <table className="home-product-table">
              <thead><tr>{active.columns.map(column => <th key={column}>{column}</th>)}</tr></thead>
              <tbody>
                {active.rows.map(row => (
                  <tr key={row.join("-")}>
                    {row.map((value, index) => {
                      const isStatus = index === row.length - 1
                      const isPositive = /active|on time|ready|reviewed|shortlisted/i.test(value)
                      const isAttention = /late|pending|missing|review|scheduled/i.test(value)
                      return (
                      <td key={`${index}-${value}`}>
                        {index === 0 ? <span className="home-product-person"><i>{value.split(" ").map(part => part[0]).join("")}</i>{value}</span> :
                          isStatus ? <span className={`home-product-status ${isPositive ? "is-positive" : isAttention ? "is-attention" : "is-neutral"}`}>{isPositive && <Check size={11} />}{value}</span> : value}
                      </td>
                    )})}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="home-product-panel-link">
            <span><ActiveIcon size={15} /> Previewing {active.label}</span>
            <Link href={active.href}>Explore this module <ArrowUpRight size={14} /></Link>
          </div>
        </div>
      </div>

      <div className="home-product-tabs" role="group" aria-label="Choose a product preview">
        {VIEWS.map(view => (
          <button key={view.id} type="button" aria-pressed={active.id === view.id} className={active.id === view.id ? "is-active" : ""} onClick={() => setActiveId(view.id)}>
            {view.label}
          </button>
        ))}
      </div>
    </div>
  )
}
