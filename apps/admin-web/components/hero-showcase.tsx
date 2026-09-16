"use client"

import { memo, useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import {
  BarChart3, Briefcase, Calendar, Check, CheckCircle2,
  ChevronDown, Clock, FileText, Globe, LayoutDashboard, Lock,
  Play, Search, Shield, Users, X, Zap
} from "lucide-react"

/* ── Static Data (hoisted out of render body to avoid allocation overhead) ── */
const SIDEBAR_ITEMS = [
  { icon: LayoutDashboard, label: "Dashboard" },
  { icon: Users, label: "Employees" },
  { icon: FileText, label: "Payroll" },
  { icon: Clock, label: "Attendance" },
  { icon: Calendar, label: "Leave" },
  { icon: BarChart3, label: "Reports" },
]

const METRICS = [
  { label: "Total Employees", val: "142", trend: "+12%", color: "var(--primary)" },
  { label: "On Leave Today",  val: "8",    trend: "-2", color: "#f59e0b" },
  { label: "Monthly Payroll", val: "$24k", trend: "+$2k", color: "#22c55e" },
  { label: "Open Positions",  val: "3",    trend: "1 new", color: "#a855f7" },
]

const EMPLOYEE_ROWS = [
  { name: "Sarah Jenkins", role: "Frontend Engineer", dept: "Engineering", status: "Active" },
  { name: "Michael Chen", role: "Product Manager", dept: "Product", status: "Active" },
  { name: "Emily Rodriguez", role: "HR Specialist", dept: "Human Resources", status: "On Leave" },
  { name: "David Kim", role: "Backend Engineer", dept: "Engineering", status: "Active" },
]

const PAYROLL_SUMMARY = [
  { l: "Total Processed", v: "$124,500" },
  { l: "Taxes Withheld", v: "$32,100" },
  { l: "Next Run Date", v: "Oct 28" },
]

const ATTENDANCE_ROWS = [
  { name: "Sarah Jenkins", in: "08:55 AM", out: "05:05 PM", status: "On Time" },
  { name: "Michael Chen", in: "09:15 AM", out: "--:--", status: "Late" },
  { name: "David Kim", in: "08:50 AM", out: "05:10 PM", status: "On Time" },
]

const LEAVE_REQUESTS = [
  { name: "Emily Rodriguez", type: "Sick Leave", dates: "Oct 25 - Oct 26 (2 days)" },
  { name: "Marcus Johnson", type: "Annual Leave", dates: "Nov 01 - Nov 05 (5 days)" },
  { name: "Anna Smith", type: "Personal", dates: "Oct 28 (1 day)" },
]

const REPORTS_LIST = [
  { title: "Headcount Growth", desc: "Monthly active employees", type: "line" },
  { title: "Turnover Rate", desc: "Q3 2023 Analysis", type: "bar" },
  { title: "Overtime Costs", desc: "Department breakdown", type: "bar" },
  { title: "Leave Balances", desc: "End of year summary", type: "pie" },
]

/* ── Dashboard App UI ─────────────────────────────────────────
 * Performance: Wrapped with React.memo to prevent unnecessary re-renders
 * on every scroll tick from parent HeroDashboardShowcase's scrollY state.
 */
export const DashboardAppUI = memo(function DashboardAppUI({ chartHeights, isInteractive = false }: { chartHeights: number[], isInteractive?: boolean }) {
  const [activeSection, setActiveSection] = useState("Dashboard")

  return (
    <div className="flex flex-1 min-h-0 text-left">
      {/* Sidebar */}
      <div className="hidden md:flex flex-col w-56 border-r p-4 gap-6" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
        <div className="flex items-center gap-2 px-2">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center text-white font-bold text-xs" style={{ background: "var(--primary)", boxShadow: "0 0 10px color-mix(in srgb, var(--primary) 40%, transparent)" }}>W</div>
          <span className="font-bold text-sm" style={{ color: "var(--text-primary)" }}>OrbitaHR</span>
        </div>
        <nav className="flex flex-col gap-1">
          {SIDEBAR_ITEMS.map(({ icon: Icon, label }) => {
            const active = activeSection === label
            return (
              <div 
                key={label} 
                onClick={() => isInteractive && setActiveSection(label)}
                className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer" 
                style={{
                  background: active ? "var(--primary)" : "transparent",
                  color: active ? "#fff" : "var(--text-secondary)",
                }}
              >
                <Icon size={16} style={{ color: active ? "#fff" : "var(--text-muted)" }} />
                {label}
              </div>
            )
          })}
        </nav>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0" style={{ background: "var(--background)" }}>
        {/* Top Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b" style={{ borderColor: "var(--border)", background: "var(--background)" }}>
          <div>
            <h2 className="text-lg font-bold" style={{ color: "var(--text-primary)", lineHeight: 1.2 }}>{activeSection}</h2>
            <p style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>
              {activeSection === "Dashboard" ? "Welcome back, Admin. Here's your overview." : `Manage your ${activeSection.toLowerCase()} here.`}
            </p>
          </div>
          <div className="flex items-center gap-3">
             <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: "color-mix(in srgb, var(--primary) 15%, transparent)", color: "var(--primary)" }}>AD</div>
          </div>
        </div>

        {/* Dashboard Content */}
        <div className="p-6 flex flex-col gap-6 overflow-y-auto h-full relative">
          
          {activeSection === "Dashboard" && (
            <>
              {/* Metrics Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {METRICS.map(({ label, val, trend, color }, i) => (
                  <div key={label} className="p-4 rounded-xl border flex flex-col gap-2 relative overflow-hidden group transition-all hover:scale-[1.02]" style={{ borderColor: "var(--border)", background: "var(--surface)", animation: `slideUpFade 0.4s ease backwards ${i * 0.1}s`, cursor: "pointer" }}>
                    <div className="absolute -top-6 -right-6 w-24 h-24 rounded-full opacity-10 group-hover:opacity-20 group-hover:scale-110 transition-all duration-300" style={{ background: `radial-gradient(circle, ${color}, transparent 70%)` }} />
                    <p style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{label}</p>
                    <div className="flex items-end gap-2">
                      <h3 className="text-2xl font-bold" style={{ color: "var(--text-primary)" }}>{val}</h3>
                      <span className="font-semibold pb-1" style={{ fontSize: "0.75rem", color }}>{trend}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Chart Area */}
              <div className="p-5 rounded-xl border flex flex-col gap-4" style={{ borderColor: "var(--border)", background: "var(--surface)", animation: "slideUpFade 0.4s ease backwards 0.3s" }}>
                <div className="flex justify-between items-center">
                  <h3 className="font-semibold text-sm" style={{ color: "var(--text-primary)" }}>Activity Trends</h3>
                  <div className="text-xs px-2 py-1 rounded border cursor-pointer" style={{ borderColor: "var(--border)", color: "var(--text-muted)", background: "var(--background)" }}>
                    This Week
                  </div>
                </div>
                
                <div className="flex items-end gap-2 h-40 pt-4 border-b border-l pl-2 pb-2 mt-2" style={{ borderColor: "var(--border)" }}>
                  {chartHeights.map((h, i) => (
                    <div key={i} className="flex-1 flex flex-col justify-end h-full group cursor-crosshair">
                      <div className="w-full rounded-t transition-all duration-1000 ease-in-out group-hover:opacity-80" style={{
                        height: `${h}%`,
                        background: i === 9 ? "var(--primary)" : "color-mix(in srgb, var(--primary) 20%, transparent)",
                      }} />
                    </div>
                  ))}
                </div>
                <div className="flex justify-between text-[10px] uppercase font-semibold px-2" style={{ color: "var(--text-muted)" }}>
                  <span>Jan</span><span>Feb</span><span>Mar</span><span>Apr</span><span>May</span><span>Jun</span><span>Jul</span><span>Aug</span><span>Sep</span><span>Oct</span><span>Nov</span><span>Dec</span>
                </div>
              </div>
            </>
          )}

          {activeSection === "Employees" && (
            <div className="flex flex-col gap-4" style={{ animation: "slideUpFade 0.3s ease" }}>
              <div className="flex justify-between items-center">
                 <div className="relative w-64">
                   <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--text-muted)" }} />
                   <input type="text" placeholder="Search employees..." className="w-full pl-9 pr-4 py-2 rounded-lg text-sm border focus:outline-none focus:border-primary" style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--text-primary)" }} />
                 </div>
                 <button className="px-4 py-2 rounded-lg text-sm font-medium text-white transition-transform active:scale-95" style={{ background: "var(--primary)" }}>+ Add Employee</button>
              </div>
              <div className="border rounded-xl overflow-hidden" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
                 <table className="w-full text-sm text-left">
                   <thead className="border-b" style={{ borderColor: "var(--border)", background: "color-mix(in srgb, var(--text-primary) 3%, transparent)" }}>
                     <tr>
                       <th className="px-4 py-3 font-medium" style={{ color: "var(--text-muted)" }}>Name</th>
                       <th className="px-4 py-3 font-medium" style={{ color: "var(--text-muted)" }}>Role</th>
                       <th className="px-4 py-3 font-medium" style={{ color: "var(--text-muted)" }}>Department</th>
                       <th className="px-4 py-3 font-medium" style={{ color: "var(--text-muted)" }}>Status</th>
                     </tr>
                   </thead>
                   <tbody>
                     {EMPLOYEE_ROWS.map((emp, i) => (
                       <tr key={i} className="border-b last:border-0 hover:bg-black/5 dark:hover:bg-white/5 transition-colors" style={{ borderColor: "var(--border)" }}>
                         <td className="px-4 py-3 flex items-center gap-3 font-medium">
                           <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs" style={{ background: "color-mix(in srgb, var(--primary) 15%, transparent)", color: "var(--primary)" }}>{emp.name.split(' ').map(n=>n[0]).join('')}</div>
                           {emp.name}
                         </td>
                         <td className="px-4 py-3" style={{ color: "var(--text-secondary)" }}>{emp.role}</td>
                         <td className="px-4 py-3" style={{ color: "var(--text-secondary)" }}>{emp.dept}</td>
                         <td className="px-4 py-3">
                           <span className="px-2 py-1 rounded-full text-[10px] font-bold uppercase" style={{ background: emp.status === "Active" ? "#22c55e20" : "#f59e0b20", color: emp.status === "Active" ? "#22c55e" : "#f59e0b" }}>{emp.status}</span>
                         </td>
                       </tr>
                     ))}
                   </tbody>
                 </table>
              </div>
            </div>
          )}

          {activeSection === "Payroll" && (
            <div className="flex flex-col gap-4" style={{ animation: "slideUpFade 0.3s ease" }}>
              <div className="grid grid-cols-3 gap-4 mb-2">
                {PAYROLL_SUMMARY.map(x => (
                   <div key={x.l} className="p-5 rounded-xl border flex flex-col gap-1" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
                     <span className="text-xs font-bold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>{x.l}</span>
                     <span className="text-2xl font-bold" style={{ color: "var(--text-primary)" }}>{x.v}</span>
                   </div>
                ))}
              </div>
              <div className="border rounded-xl p-5 flex items-center justify-between" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
                 <div>
                   <h4 className="font-bold text-base">October 2023 Payroll</h4>
                   <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>Status: <span className="text-green-500 font-semibold">Completed</span> • 142 Employees</p>
                 </div>
                 <button className="px-4 py-2 rounded-lg text-sm font-medium border hover:bg-black/5 dark:hover:bg-white/5 transition-colors" style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}>View Details</button>
              </div>
              <div className="border rounded-xl p-5 flex items-center justify-between opacity-60 hover:opacity-100 transition-opacity" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
                 <div>
                   <h4 className="font-bold text-base">September 2023 Payroll</h4>
                   <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>Status: <span className="text-green-500 font-semibold">Completed</span> • 140 Employees</p>
                 </div>
                 <button className="px-4 py-2 rounded-lg text-sm font-medium border hover:bg-black/5 dark:hover:bg-white/5 transition-colors" style={{ borderColor: "var(--border)", color: "var(--text-primary)" }}>View Details</button>
              </div>
            </div>
          )}

          {activeSection === "Attendance" && (
            <div className="flex flex-col gap-4" style={{ animation: "slideUpFade 0.3s ease" }}>
              <div className="border rounded-xl overflow-hidden" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
                <table className="w-full text-sm text-left">
                  <thead className="border-b" style={{ borderColor: "var(--border)", background: "color-mix(in srgb, var(--text-primary) 3%, transparent)" }}>
                    <tr>
                      <th className="px-4 py-3 font-medium" style={{ color: "var(--text-muted)" }}>Employee</th>
                      <th className="px-4 py-3 font-medium" style={{ color: "var(--text-muted)" }}>Date</th>
                      <th className="px-4 py-3 font-medium" style={{ color: "var(--text-muted)" }}>Check In</th>
                      <th className="px-4 py-3 font-medium" style={{ color: "var(--text-muted)" }}>Check Out</th>
                      <th className="px-4 py-3 font-medium" style={{ color: "var(--text-muted)" }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ATTENDANCE_ROWS.map((emp, i) => (
                      <tr key={i} className="border-b last:border-0 hover:bg-black/5 dark:hover:bg-white/5 transition-colors" style={{ borderColor: "var(--border)" }}>
                        <td className="px-4 py-3 font-medium" style={{ color: "var(--text-primary)" }}>{emp.name}</td>
                        <td className="px-4 py-3" style={{ color: "var(--text-secondary)" }}>Oct 24, 2023</td>
                        <td className="px-4 py-3 font-mono text-xs">{emp.in}</td>
                        <td className="px-4 py-3 font-mono text-xs">{emp.out}</td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-1 rounded-full text-[10px] font-bold uppercase" style={{ background: emp.status === "On Time" ? "#22c55e20" : "#ef444420", color: emp.status === "On Time" ? "#22c55e" : "#ef4444" }}>{emp.status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeSection === "Leave" && (
            <div className="flex flex-col gap-4" style={{ animation: "slideUpFade 0.3s ease" }}>
              <div className="flex gap-4 border-b pb-4" style={{ borderColor: "var(--border)" }}>
                <button className="px-4 py-1.5 rounded-full text-sm font-medium transition-colors" style={{ background: "var(--text-primary)", color: "var(--background)" }}>Pending (3)</button>
                <button className="px-4 py-1.5 rounded-full text-sm font-medium transition-colors hover:bg-black/5 dark:hover:bg-white/5" style={{ background: "transparent", color: "var(--text-muted)" }}>Approved</button>
              </div>
              <div className="flex flex-col gap-3">
                {LEAVE_REQUESTS.map((req, i) => (
                  <div key={i} className="border rounded-xl p-4 flex items-center justify-between" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm" style={{ background: "color-mix(in srgb, var(--primary) 15%, transparent)", color: "var(--primary)" }}>{req.name.split(' ').map(n=>n[0]).join('')}</div>
                      <div>
                        <h4 className="font-bold text-base" style={{ color: "var(--text-primary)" }}>{req.name}</h4>
                        <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>{req.type} • {req.dates}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button className="w-9 h-9 rounded-lg flex items-center justify-center border hover:bg-red-500/10 hover:text-red-500 hover:border-red-500 transition-colors" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}><X size={16}/></button>
                      <button className="w-9 h-9 rounded-lg flex items-center justify-center border hover:bg-green-500/10 hover:text-green-500 hover:border-green-500 transition-colors" style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}><Check size={16}/></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeSection === "Reports" && (
            <div className="grid grid-cols-2 gap-4" style={{ animation: "slideUpFade 0.3s ease" }}>
              {REPORTS_LIST.map((rep, i) => (
                <div key={i} className="border rounded-xl p-5 flex flex-col justify-between group cursor-pointer hover:border-primary transition-all hover:-translate-y-1 h-32 relative overflow-hidden" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
                  <div className="z-10 relative">
                    <h4 className="font-bold text-sm" style={{ color: "var(--text-primary)" }}>{rep.title}</h4>
                    <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>{rep.desc}</p>
                  </div>
                  
                  {/* Background Charts */}
                  <div className="absolute bottom-0 left-0 right-0 h-20 overflow-hidden opacity-20 group-hover:opacity-50 transition-opacity">
                    {rep.type === "bar" && (
                      <div className="flex items-end h-full px-3 gap-1">
                        {[30, 70, 45, 90, 65, 80, 50].map((h, j) => (
                          <div key={j} className="flex-1 rounded-t-sm" style={{ background: "var(--primary)", height: `${h}%`, transformOrigin: "bottom", animation: `growY 0.8s ease-out backwards ${j * 0.1}s` }} />
                        ))}
                      </div>
                    )}
                    {rep.type === "line" && (
                      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="w-full h-full" fill="none">
                        <defs>
                          <linearGradient id="lineAreaGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.5" />
                            <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
                          </linearGradient>
                        </defs>
                        <path d="M0,40 Q20,10 40,30 T80,20 T100,5 L100,40 Z" fill="url(#lineAreaGrad)" />
                        <path d="M0,40 Q20,10 40,30 T80,20 T100,5" stroke="var(--primary)" strokeWidth="2.5" strokeDasharray="150" strokeDashoffset="150" style={{ animation: "drawLine 1.5s ease-out forwards" }} />
                      </svg>
                    )}
                    {rep.type === "pie" && (
                      <svg viewBox="0 0 80 80" className="absolute bottom-1 right-3 w-16 h-16">
                        <circle cx="40" cy="40" r="28" fill="none" stroke="var(--primary)" strokeWidth="8" strokeOpacity="0.25" />
                        <circle cx="40" cy="40" r="28" fill="none" stroke="var(--primary)" strokeWidth="8"
                          strokeDasharray="131.9 44" strokeDashoffset="131.9"
                          transform="rotate(-90 40 40)"
                          style={{ animation: "drawLine 1.5s ease-out forwards" }} />
                      </svg>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

        </div>
      </div>
    </div>
  )
})

/* ── Hero Dashboard Showcase ────────────────────────────────── */
export function HeroDashboardShowcase() {
  const [chartHeights, setChartHeights] = useState([35, 58, 40, 80, 62, 92, 70, 88, 50, 96, 65, 78])
  const [scrollY, setScrollY] = useState(0)
  const [demoOpen, setDemoOpen] = useState(false)
  
  useEffect(() => {
    const handleScroll = () => requestAnimationFrame(() => setScrollY(window.scrollY))
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  useEffect(() => {
    const interval = setInterval(() => {
      setChartHeights(prev => prev.map(h => Math.max(20, Math.min(100, h + (Math.random() * 30 - 15)))))
    }, 2500)
    return () => clearInterval(interval)
  }, [])

  // Block scroll when modal is open
  useEffect(() => {
    if (demoOpen) document.body.style.overflow = 'hidden'
    else document.body.style.overflow = ''
    return () => { document.body.style.overflow = '' }
  }, [demoOpen])

  // Scroll effect math - flattens out fully by 90px
  const tiltProgress = Math.min(1, Math.max(0, scrollY / 90))
  const rotateX = 15 - (tiltProgress * 15)
  const scale = 0.94 + (tiltProgress * 0.06)

  return (
    <>
      <style>{`
        @keyframes floatDash {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-12px); }
        }
        @keyframes slideUpFade {
          0% { opacity: 0; transform: translateY(20px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        @keyframes growY {
          0% { transform: scaleY(0); }
          100% { transform: scaleY(1); }
        }
        @keyframes drawLine {
          to { stroke-dashoffset: 0; }
        }
        @keyframes spinPie {
          from { transform: rotate(-270deg); }
          to { transform: rotate(-90deg); }
        }
      `}</style>
      <div className="hero-visual" style={{ maxWidth: "960px", margin: "0 auto", perspective: "1200px" }}>
        <div style={{
          transform: `rotateX(${rotateX}deg) scale(${scale})`,
          transformOrigin: "bottom center",
          transition: "transform 0.1s ease-out",
          willChange: "transform"
        }}>
          <div style={{ animation: "floatDash 6s ease-in-out infinite" }}>
            <div className="dashboard-card overflow-hidden text-left" style={{
              background: "var(--background)", borderRadius: "1.25rem",
              border: "1px solid var(--border)",
              boxShadow: "0 40px 80px -20px rgba(0,0,0,0.5), 0 0 0 1px color-mix(in srgb, var(--primary) 8%, transparent)",
              display: "flex", flexDirection: "column", height: "560px"
            }}>
              {/* Chrome Header */}
              <div className="flex items-center gap-2 px-4 py-3 border-b relative" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
                <div className="w-3 h-3 rounded-full" style={{ background: "#ef4444" }} />
                <div className="w-3 h-3 rounded-full" style={{ background: "#f59e0b" }} />
                <div className="w-3 h-3 rounded-full" style={{ background: "#22c55e" }} />
                <div className="flex-1 flex justify-center">
                  <div className="px-3 py-1 rounded-md flex items-center justify-center gap-2 text-xs" style={{ background: "color-mix(in srgb, var(--text-primary) 5%, transparent)", color: "var(--text-muted)", width: "240px" }}>
                    <Lock size={10} /> app.orbitahr.app
                  </div>
                </div>
                {/* View Demo Button */}
                <div className="absolute right-4 top-1/2 -translate-y-1/2">
                  <button 
                    onClick={() => setDemoOpen(true)}
                    className="flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-transform hover:scale-105 active:scale-95" 
                    style={{ background: "color-mix(in srgb, var(--primary) 10%, transparent)", color: "var(--primary)", border: "1px solid color-mix(in srgb, var(--primary) 20%, transparent)" }}
                  >
                     <Play size={12} style={{ fill: "currentColor" }} /> View Demo
                  </button>
                </div>
              </div>

              {/* App Layout */}
              <DashboardAppUI chartHeights={chartHeights} />
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Modal Demo */}
      {demoOpen && createPortal(
        <div 
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-8" 
          style={{ background: "rgba(0,0,0,0.5)", backdropFilter: "blur(10px)", animation: "slideUpFade 0.3s ease" }}
          onClick={() => setDemoOpen(false)}
        >
          <div 
            className="w-full max-w-6xl h-full max-h-[800px] flex flex-col rounded-2xl overflow-hidden shadow-2xl relative" 
            style={{ background: "var(--background)", border: "1px solid var(--border)" }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Chrome Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
               <div className="flex items-center gap-2 w-24">
                 <div className="w-3 h-3 rounded-full" style={{ background: "#ef4444" }} />
                 <div className="w-3 h-3 rounded-full" style={{ background: "#f59e0b" }} />
                 <div className="w-3 h-3 rounded-full" style={{ background: "#22c55e" }} />
               </div>
               <div className="px-4 py-1.5 rounded-md flex items-center justify-center gap-2 text-xs" style={{ background: "color-mix(in srgb, var(--text-primary) 5%, transparent)", color: "var(--text-muted)", width: "300px" }}>
                 <Lock size={12} /> app.orbitahr.app
               </div>
               <div className="flex justify-end w-24">
                 <button 
                   onClick={() => setDemoOpen(false)}
                   className="flex items-center justify-center w-8 h-8 rounded-full transition-colors cursor-pointer"
                   style={{ background: "color-mix(in srgb, var(--text-primary) 8%, transparent)", color: "var(--text-primary)" }}
                 >
                   <X size={16} />
                 </button>
               </div>
            </div>
            
            <DashboardAppUI chartHeights={chartHeights} isInteractive={true} />
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
