"use client"

import { useTranslation } from "react-i18next"

// ── Types ──────────────────────────────────────────────────────────────────────

interface ApiTask {
  id: string
  status: string
  priority: string
  dueDate?: string
  title: string
  createdAt?: string
  assignee?: { id: string; firstName: string; lastName: string }
}

interface TeamMember {
  user: { id: string; firstName: string; lastName: string; email: string; role: string }
  role: string
}

interface OverviewTabProps {
  project: any
  tasks: ApiTask[]
  teamMembers: TeamMember[]
  progress: number
  totalTasks: number
  completedTasks: number
  overdueTasks: number
}

// ── Avatar helpers ─────────────────────────────────────────────────────────────

const AVATAR_PALETTE = [
  { bg: "#DBEAFE", fg: "#1D4ED8" },
  { bg: "#ECFDF5", fg: "#047857" },
  { bg: "#FEF3C7", fg: "#B45309" },
  { bg: "#F3E8FF", fg: "#7C3AED" },
  { bg: "#FDF2F8", fg: "#BE185D" },
]

function avatarColor(seed: string) {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0
  return AVATAR_PALETTE[h % AVATAR_PALETTE.length]
}

function initials(firstName: string, lastName: string) {
  return `${(firstName?.[0] || "").toUpperCase()}${(lastName?.[0] || "").toUpperCase()}`
}

// ── Circular progress SVG ──────────────────────────────────────────────────────

function CircleProgress({ value }: { value: number }) {
  const r = 27
  const circumference = 2 * Math.PI * r
  const offset = circumference - (value / 100) * circumference
  return (
    <svg width="68" height="68" viewBox="0 0 64 64" className="flex-none">
      <circle cx="32" cy="32" r={r} fill="none" stroke="#F1F5F9" strokeWidth="6" />
      <circle
        cx="32" cy="32" r={r}
        fill="none"
        stroke="#2563EB"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={`${circumference} ${circumference}`}
        strokeDashoffset={offset}
        transform="rotate(-90 32 32)"
      />
      <text x="32" y="37" textAnchor="middle" fontSize="14" fontWeight="700" fill="currentColor" className="text-foreground">
        {value}%
      </text>
    </svg>
  )
}

// ── Component ─────────────────────────────────────────────────────────────────

export function OverviewTab({
  project,
  tasks,
  teamMembers,
  progress,
  totalTasks,
  completedTasks,
  overdueTasks,
}: OverviewTabProps) {
  const { t } = useTranslation()

  const inProgress = tasks.filter((t) => t.status === "IN_PROGRESS").length
  const inReview = tasks.filter((t) => t.status === "REVIEW").length
  const todo = tasks.filter((t) => t.status === "TODO").length

  // "Recent activity" — last 4 tasks sorted by createdAt desc
  const recentTasks = [...tasks]
    .sort((a, b) => {
      if (!a.createdAt || !b.createdAt) return 0
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })
    .slice(0, 4)

  // Milestones derived from tasks (COMPLETED + TODO with dueDate)
  const milestoneTasks = tasks
    .filter((t) => t.dueDate)
    .sort((a, b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime())
    .slice(0, 5)

  return (
    <div className="space-y-6">

      {/* ── Stat cards ──────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Circular completion */}
        <div className="bg-white dark:bg-card border border-border rounded-xl p-5 shadow-sm flex items-center gap-4">
          <CircleProgress value={progress} />
          <div>
            <p className="text-[13px] font-medium text-muted-foreground">{t("projects.components.overview.progress")}</p>
            <p className="text-[12.5px] text-emerald-600 font-medium mt-1">
              {completedTasks} / {totalTasks} {t("projects.components.overview.completed")}
            </p>
            <p className="text-[12px] text-muted-foreground mt-0.5">{totalTasks} tasks tracked</p>
          </div>
        </div>

        {/* Completed this week */}
        <div className="bg-white dark:bg-card border border-border rounded-xl p-5 shadow-sm">
          <p className="text-[13px] font-medium text-muted-foreground">{t("projects.components.overview.completed")}</p>
          <p className="text-[26px] font-bold mt-1.5 tabular-nums text-foreground">{completedTasks}</p>
          <p className="text-[12px] text-muted-foreground mt-0.5">of {totalTasks} total tasks</p>
        </div>

        {/* In review */}
        <div className="bg-white dark:bg-card border border-border rounded-xl p-5 shadow-sm">
          <p className="text-[13px] font-medium text-muted-foreground">In review</p>
          <p className="text-[26px] font-bold mt-1.5 tabular-nums text-amber-600">{inReview}</p>
          <p className="text-[12px] text-muted-foreground mt-0.5">{overdueTasks} overdue</p>
        </div>

        {/* Orbit AI insight */}
        <div className="border border-[#BFDBFE] rounded-xl p-5" style={{ background: "linear-gradient(135deg,#EFF6FF,#FFFFFF 60%)" }}>
          <div className="flex items-center gap-1.5 mb-2.5">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#2563EB" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3l1.9 5.7L19.6 10l-5.7 1.9L12 17.6l-1.9-5.7L4.4 10l5.7-1.9z" />
            </svg>
            <p className="text-[13px] font-semibold text-blue-700">Orbit AI insight</p>
          </div>
          <p className="text-[13px] text-slate-700 leading-relaxed">
            {overdueTasks > 0
              ? <>{project.name} has <strong>{overdueTasks} overdue task{overdueTasks > 1 ? "s" : ""}</strong> — worth a check-in with the team.</>
              : inProgress > 0
              ? <><strong>{inProgress} task{inProgress > 1 ? "s" : ""}</strong> in progress — project is on track.</>
              : "No active tasks. Start assigning work to keep momentum going."}
          </p>
        </div>
      </div>

      {/* ── Milestones + Recent activity ────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* Milestones */}
        <div className="bg-white dark:bg-card border border-border rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="text-[15px] font-semibold text-foreground">Milestones</h3>
            <p className="text-[12.5px] text-muted-foreground mt-0.5">
              {project.endDate
                ? `Toward deadline on ${new Date(project.endDate).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`
                : "No deadline set"}
            </p>
          </div>
          {milestoneTasks.length === 0 ? (
            <div className="px-5 py-8 text-center text-[13px] text-muted-foreground">No tasks with due dates yet.</div>
          ) : (
            milestoneTasks.map((task) => {
              const isDone = task.status === "COMPLETED"
              const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && !isDone
              const pct = isDone ? 100 : 0
              const dueStr = task.dueDate ? new Date(task.dueDate).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : ""
              const dotColor = isDone ? "#059669" : isOverdue ? "#D97706" : "#2563EB"
              const pctColor = isDone ? "#047857" : isOverdue ? "#B45309" : "#1D4ED8"
              return (
                <div key={task.id} className="flex gap-3.5 px-5 py-4 border-t border-border/50 items-center">
                  <div className="w-2.5 h-2.5 rounded-full flex-none mt-0.5" style={{ background: dotColor }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-[13.5px] font-semibold text-foreground truncate">{task.title}</p>
                    <p className="text-[12px] mt-0.5" style={{ color: pctColor }}>
                      {isDone ? "Complete" : isOverdue ? "At risk" : "In progress"} · due {dueStr}
                    </p>
                    {!isDone && (
                      <div className="h-[5px] rounded-full bg-slate-100 dark:bg-muted mt-1.5">
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: dotColor }} />
                      </div>
                    )}
                  </div>
                  <span className="text-[12.5px] font-semibold shrink-0" style={{ color: pctColor }}>
                    {pct}%
                  </span>
                </div>
              )
            })
          )}
        </div>

        {/* Recent activity */}
        <div className="bg-white dark:bg-card border border-border rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <h3 className="text-[15px] font-semibold text-foreground">Recent activity</h3>
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-emerald-700">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Live
            </span>
          </div>
          {recentTasks.length === 0 ? (
            <div className="px-5 py-8 text-center text-[13px] text-muted-foreground">No recent activity.</div>
          ) : (
            recentTasks.map((task) => {
              const av = avatarColor(task.assignee?.id || task.id)
              const memberName = task.assignee
                ? `${task.assignee.firstName} ${task.assignee.lastName}`
                : "Someone"
              const ini = task.assignee
                ? initials(task.assignee.firstName, task.assignee.lastName)
                : "?"
              const verb = task.status === "COMPLETED" ? "completed" : task.status === "IN_PROGRESS" ? "started working on" : "created"
              const when = task.createdAt
                ? (() => {
                    const diff = Date.now() - new Date(task.createdAt).getTime()
                    const h = Math.floor(diff / 3600000)
                    if (h < 1) return "Just now"
                    if (h < 24) return `${h} hr ago`
                    const d = Math.floor(h / 24)
                    return d === 1 ? "Yesterday" : `${d} days ago`
                  })()
                : ""
              return (
                <div key={task.id} className="flex items-start gap-3 px-5 py-3.5 border-t border-border/50">
                  <div
                    className="w-[26px] h-[26px] rounded-full flex items-center justify-center text-[10.5px] font-bold flex-none"
                    style={{ background: av.bg, color: av.fg }}
                  >
                    {ini}
                  </div>
                  <div className="text-[12.5px] text-slate-700 dark:text-foreground leading-relaxed flex-1 min-w-0">
                    <strong>{memberName}</strong> {verb} <strong className="truncate">{task.title}</strong>
                    {when && <span className="text-muted-foreground"> · {when}</span>}
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* ── Project info + Team ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

        {/* Project details */}
        <div className="bg-white dark:bg-card border border-border rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="text-[15px] font-semibold text-foreground">{t("projects.components.overview.project_details")}</h3>
          </div>
          <div className="px-5 py-4 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[11.5px] font-medium text-muted-foreground uppercase tracking-wide">{t("projects.components.overview.status")}</p>
                <p className="text-[13.5px] font-semibold text-foreground mt-1">{project.status?.replace(/_/g, " ")}</p>
              </div>
              <div>
                <p className="text-[11.5px] font-medium text-muted-foreground uppercase tracking-wide">Space</p>
                <p className="text-[13.5px] font-semibold text-foreground mt-1">{project.space?.name ?? "—"}</p>
              </div>
              {project.startDate && (
                <div>
                  <p className="text-[11.5px] font-medium text-muted-foreground uppercase tracking-wide">{t("projects.components.overview.start_date")}</p>
                  <p className="text-[13.5px] font-semibold text-foreground mt-1">{project.startDate.slice(0, 10)}</p>
                </div>
              )}
              {project.endDate && (
                <div>
                  <p className="text-[11.5px] font-medium text-muted-foreground uppercase tracking-wide">{t("projects.components.overview.end_date")}</p>
                  <p className="text-[13.5px] font-semibold text-foreground mt-1">{project.endDate.slice(0, 10)}</p>
                </div>
              )}
            </div>
            {project.budget && (
              <div className="pt-3 border-t border-border space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[11.5px] font-medium text-muted-foreground uppercase tracking-wide">{t("projects.components.overview.budget")}</p>
                    <p className="text-[17px] font-bold text-emerald-600">${Number(project.budget).toLocaleString()}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11.5px] font-medium text-muted-foreground uppercase tracking-wide">{t("projects.components.overview.actual_cost")}</p>
                    <p className="text-[17px] font-bold text-blue-600">${Number(project.actualCost || 0).toLocaleString()}</p>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[11px] font-bold uppercase tracking-wider mb-1">
                    <span className="text-muted-foreground">{t("projects.components.overview.budget_utilization")}</span>
                    <span className={(project.actualCost / project.budget) > 0.9 ? "text-red-600" : "text-blue-600"}>
                      {((project.actualCost / project.budget) * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-[5px] rounded-full bg-slate-100 dark:bg-muted">
                    <div
                      className="h-full rounded-full bg-blue-500"
                      style={{ width: `${Math.min((project.actualCost / project.budget) * 100, 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Team */}
        <div className="bg-white dark:bg-card border border-border rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-border">
            <h3 className="text-[15px] font-semibold text-foreground">{t("projects.components.overview.team")} <span className="text-muted-foreground font-normal">({teamMembers.length})</span></h3>
          </div>
          <div className="px-5 py-2">
            {teamMembers.length === 0 ? (
              <p className="text-[13px] text-muted-foreground py-6 text-center">{t("projects.components.overview.no_members")}</p>
            ) : (
              teamMembers.map((m) => {
                const av = avatarColor(m.user.id)
                return (
                  <div key={m.user.id} className="flex items-center gap-3 py-2.5 border-b border-border/40 last:border-0">
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold flex-none"
                      style={{ background: av.bg, color: av.fg }}
                    >
                      {initials(m.user.firstName, m.user.lastName)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13.5px] font-medium text-foreground truncate">{m.user.firstName} {m.user.lastName}</p>
                      <p className="text-[12px] text-muted-foreground truncate">{m.user.email}</p>
                    </div>
                    <span className="text-[11.5px] text-muted-foreground shrink-0">{m.role}</span>
                  </div>
                )
              })
            )}
          </div>

          {/* Task breakdown */}
          <div className="px-5 py-4 border-t border-border space-y-2.5">
            <p className="text-[12.5px] font-semibold text-foreground mb-1">Task breakdown</p>
            {[
              { label: "To Do", count: todo, color: "#94A3B8" },
              { label: "In Progress", count: inProgress, color: "#2563EB" },
              { label: "In Review", count: inReview, color: "#D97706" },
              { label: "Completed", count: completedTasks, color: "#059669" },
            ].map((row) => (
              <div key={row.label} className="flex items-center gap-2.5">
                <div className="w-2 h-2 rounded-full flex-none" style={{ background: row.color }} />
                <span className="text-[12.5px] text-muted-foreground flex-1">{row.label}</span>
                <span className="text-[12.5px] font-semibold text-foreground">{row.count}</span>
                <div className="w-16 bg-slate-100 dark:bg-muted rounded-full h-1.5">
                  <div className="h-1.5 rounded-full" style={{ width: totalTasks > 0 ? `${(row.count / totalTasks) * 100}%` : "0%", background: row.color }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

    </div>
  )
}
