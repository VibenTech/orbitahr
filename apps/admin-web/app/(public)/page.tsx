"use client"

import {
  ArrowRight, BarChart3, Briefcase, Calendar, Check, CheckCircle2,
  ChevronDown, Clock, FileText, Globe, LayoutDashboard, Lock,
  Play, Rocket, Search, Shield, Smartphone, Star, Target, Users, X, Zap,
} from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"

/* ── Hooks ──────────────────────────────────────────────────── */
function useScrollReveal() {
  useEffect(() => {
    const els = document.querySelectorAll(".reveal, .reveal-scale")
    const io = new IntersectionObserver(
      entries => entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target) }
      }),
      { threshold: 0.1 }
    )
    els.forEach(el => io.observe(el))
    return () => io.disconnect()
  }, [])
}

/* ── Animated Counter ───────────────────────────────────────── */
function AnimatedCounter({ to, suffix = "", prefix = "" }: { to: number; suffix?: string; prefix?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const started = useRef(false)
  useEffect(() => {
    const el = ref.current; if (!el) return
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || started.current) return
      started.current = true
      const start = performance.now(), dur = 2000
      const easeOut = (t: number) => 1 - Math.pow(1 - t, 4)
      const tick = (now: number) => {
        const p = Math.min((now - start) / dur, 1)
        el.textContent = prefix + Math.round(easeOut(p) * to).toLocaleString() + suffix
        if (p < 1) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    io.observe(el)
    return () => io.disconnect()
  }, [to, suffix, prefix])
  return <span ref={ref}>{prefix}0{suffix}</span>
}

/* ── Typewriter ─────────────────────────────────────────────── */
const TW_WORDS = ["Payroll", "Attendance", "Onboarding", "Performance", "Compliance"]
function Typewriter() {
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<"in" | "out">("in")
  useEffect(() => {
    const t = setTimeout(
      () => phase === "in"
        ? setPhase("out")
        : (setIdx(i => (i + 1) % TW_WORDS.length), setPhase("in")),
      phase === "in" ? 2500 : 400
    )
    return () => clearTimeout(t)
  }, [phase])
  return (
    <span style={{
      color: "var(--primary)", display: "inline-block",
      animation: phase === "in" ? "tw-in 0.4s var(--ease-spring) both" : "tw-out 0.3s ease both",
      fontWeight: 700,
    }}>{TW_WORDS[idx]}</span>
  )
}

/* ── FAQ Item ───────────────────────────────────────────────── */
function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div style={{ borderBottom: "1px solid var(--border)" }}>
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between py-5 text-left gap-4"
        style={{ color: "var(--text-primary)", background: "none", border: "none", cursor: "pointer" }}
      >
        <span className="font-semibold" style={{ fontSize: "0.9375rem" }}>{q}</span>
        <span style={{
          flexShrink: 0, color: "var(--primary)", display: "flex",
          transition: "transform 0.3s var(--ease-spring)",
          transform: open ? "rotate(180deg)" : "rotate(0deg)",
        }}>
          <ChevronDown size={18} />
        </span>
      </button>
      <div className={`faq-content${open ? " open" : ""}`}>
        <p style={{ paddingBottom: "1.25rem", fontSize: "0.9rem", lineHeight: 1.75, color: "var(--text-muted)" }}>{a}</p>
      </div>
    </div>
  )
}

/* ── Dashboard App UI (Shared) ──────────────────────────────── */
function DashboardAppUI({ chartHeights, isInteractive = false }: { chartHeights: number[], isInteractive?: boolean }) {
  const [activeSection, setActiveSection] = useState("Dashboard")
  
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

  return (
    <div className="flex flex-1 min-h-0 text-left">
      {/* Real Sidebar */}
      <div className="hidden md:flex flex-col w-56 border-r p-4 gap-6" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
        <div className="flex items-center gap-2 px-2">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center text-white font-bold text-xs" style={{ background: "var(--primary)", boxShadow: "0 0 10px color-mix(in srgb, var(--primary) 40%, transparent)" }}>W</div>
          <span className="font-bold text-sm" style={{ color: "var(--text-primary)" }}>WorkSyncPro</span>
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
                     {[
                       { name: "Sarah Jenkins", role: "Frontend Engineer", dept: "Engineering", status: "Active" },
                       { name: "Michael Chen", role: "Product Manager", dept: "Product", status: "Active" },
                       { name: "Emily Rodriguez", role: "HR Specialist", dept: "Human Resources", status: "On Leave" },
                       { name: "David Kim", role: "Backend Engineer", dept: "Engineering", status: "Active" },
                     ].map((emp, i) => (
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
                {[{ l: "Total Processed", v: "$124,500" }, { l: "Taxes Withheld", v: "$32,100" }, { l: "Next Run Date", v: "Oct 28" }].map(x => (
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
                    {[
                      { name: "Sarah Jenkins", in: "08:55 AM", out: "05:05 PM", status: "On Time" },
                      { name: "Michael Chen", in: "09:15 AM", out: "--:--", status: "Late" },
                      { name: "David Kim", in: "08:50 AM", out: "05:10 PM", status: "On Time" },
                    ].map((emp, i) => (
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
                {[
                  { name: "Emily Rodriguez", type: "Sick Leave", dates: "Oct 25 - Oct 26 (2 days)" },
                  { name: "Marcus Johnson", type: "Annual Leave", dates: "Nov 01 - Nov 05 (5 days)" },
                  { name: "Anna Smith", type: "Personal", dates: "Oct 28 (1 day)" },
                ].map((req, i) => (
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
              {[
                { title: "Headcount Growth", desc: "Monthly active employees", type: "line" },
                { title: "Turnover Rate", desc: "Q3 2023 Analysis", type: "bar" },
                { title: "Overtime Costs", desc: "Department breakdown", type: "bar" },
                { title: "Leave Balances", desc: "End of year summary", type: "pie" },
              ].map((rep, i) => (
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
}

/* ── Hero Dashboard Showcase ────────────────────────────────── */
function HeroDashboardShowcase() {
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
                    <Lock size={10} /> app.worksyncpro.com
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
                 <Lock size={12} /> app.worksyncpro.com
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


/* ── Integration Hub Diagram ────────────────────────────────── */
function HrmsIntegrationDiagram() {
  const W = 900, H = 420
  const HUB_X = 450, HUB_Y = 210

  const left = [
    { x: 80,  y: 90,  Icon: FileText,        label: "Spreadsheets", color: "#f97316" },
    { x: 220, y: 90,  Icon: Smartphone,      label: "WhatsApp",     color: "#22c55e" },
    { x: 50,  y: 210, Icon: LayoutDashboard, label: "HR Portals",   color: "#3b82f6" },
    { x: 210, y: 210, Icon: Globe,           label: "Web Apps",     color: "#7c3aed" },
    { x: 80,  y: 330, Icon: Clock,           label: "Timesheets",   color: "#f59e0b" },
    { x: 220, y: 330, Icon: Search,          label: "Reporting",    color: "#ef4444" },
  ]

  const right = [
    { x: 680, y: 90,  Icon: Users,     label: "Employees",   color: "#6366f1" },
    { x: 820, y: 90,  Icon: Zap,       label: "Attendance",  color: "#3b82f6" },
    { x: 680, y: 210, Icon: Shield,    label: "Payroll",     color: "#22c55e" },
    { x: 820, y: 210, Icon: Calendar,  label: "Leave",       color: "#f59e0b" },
    { x: 680, y: 330, Icon: Target,    label: "Performance", color: "#a855f7" },
    { x: 820, y: 330, Icon: BarChart3, label: "Analytics",   color: "#ec4899" },
  ]

  const px = (x: number) => `${(x / W) * 100}%`
  const py = (y: number) => `${(y / H) * 100}%`

  return (
    <div className="reveal" style={{ maxWidth: "900px", margin: "0 auto" }}>
      {/* Responsive aspect-ratio container */}
      <div style={{ position: "relative", paddingBottom: `${(H / W) * 100}%`, width: "100%" }}>
        <div style={{ position: "absolute", inset: 0 }}>

          {/* SVG layer — connection lines + animated dots + labels */}
          <svg
            viewBox={`0 0 ${W} ${H}`}
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="wsHubGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#6366f1" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Pulsing glow behind hub */}
            <ellipse cx={HUB_X} cy={HUB_Y} rx="90" ry="90" fill="url(#wsHubGlow)">
              <animate attributeName="rx" values="90;112;90" dur="3s" repeatCount="indefinite" />
              <animate attributeName="ry" values="90;112;90" dur="3s" repeatCount="indefinite" />
            </ellipse>

            {/* Lines + dots: scattered tools → hub */}
            {left.map(({ x, y, color }, i) => (
              <g key={`ll-${i}`}>
                <line x1={x} y1={y} x2={HUB_X} y2={HUB_Y}
                  style={{ stroke: "var(--border)", strokeWidth: 1.5, strokeDasharray: "6 5" }} />
                <circle r="3.5" fill={color} opacity="0.9">
                  <animateMotion
                    dur={`${1.4 + i * 0.18}s`}
                    repeatCount="indefinite"
                    path={`M ${x},${y} L ${HUB_X},${HUB_Y}`}
                  />
                </circle>
              </g>
            ))}

            {/* Lines + dots: hub → HRMS modules */}
            {right.map(({ x, y, color }, i) => (
              <g key={`rl-${i}`}>
                <line x1={HUB_X} y1={HUB_Y} x2={x} y2={y}
                  style={{ stroke: "var(--border)", strokeWidth: 1.5, strokeDasharray: "6 5" }} />
                <circle r="3.5" fill={color} opacity="0.9">
                  <animateMotion
                    dur={`${1.4 + i * 0.18}s`}
                    repeatCount="indefinite"
                    path={`M ${HUB_X},${HUB_Y} L ${x},${y}`}
                  />
                </circle>
              </g>
            ))}

            {/* Section labels */}
            <text x="142" y="393" textAnchor="middle" fontSize="10" fontWeight="700" fill="#ef4444" letterSpacing="2">BEFORE</text>
            <text x="752" y="393" textAnchor="middle" fontSize="10" fontWeight="700" fill="#22c55e" letterSpacing="1">WITH WORKSYNCPRO</text>
          </svg>

          {/* Hub — HTML */}
          <div style={{
            position: "absolute",
            left: px(HUB_X), top: py(HUB_Y),
            transform: "translate(-50%, -50%)",
            width: "10.7%", aspectRatio: "1",
            background: "var(--primary)", borderRadius: "22%",
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
            color: "white", zIndex: 10,
            boxShadow: "0 8px 32px color-mix(in srgb, var(--primary) 30%, transparent)",
          }}>
            <span style={{ fontFamily: "Georgia, serif", fontWeight: 800, fontSize: "clamp(14px, 2.5vw, 26px)", lineHeight: 1 }}>W</span>
            <span style={{ fontSize: "clamp(4px, 0.65vw, 7px)", fontWeight: 700, letterSpacing: "0.12em", marginTop: "3px", opacity: 0.8 }}>WSP</span>
          </div>

          {/* Left items — scattered old tools */}
          {left.map(({ x, y, Icon, label, color }, i) => (
            <div key={`lh-${i}`} style={{
              position: "absolute",
              left: px(x), top: py(y),
              transform: "translate(-50%, -50%)",
              display: "flex", flexDirection: "column", alignItems: "center", gap: "3px",
              zIndex: 5,
            }}>
              <div style={{
                width: "clamp(38px, 6.2vw, 56px)", height: "clamp(38px, 6.2vw, 56px)",
                borderRadius: "13px",
                background: "var(--surface)",
                border: `1.5px solid ${color}45`,
                display: "flex", alignItems: "center", justifyContent: "center",
                boxShadow: "0 2px 10px rgba(0,0,0,0.07)",
              }}>
                <Icon size={20} color={color} />
              </div>
              <span style={{ fontSize: "clamp(7px, 0.95vw, 10px)", color: "var(--text-muted)", fontWeight: 600, whiteSpace: "nowrap" }}>
                {label}
              </span>
            </div>
          ))}

          {/* Right items — WorkSyncPro modules */}
          {right.map(({ x, y, Icon, label, color }, i) => (
            <div key={`rh-${i}`} style={{
              position: "absolute",
              left: px(x), top: py(y),
              transform: "translate(-50%, -50%)",
              display: "flex", flexDirection: "column", alignItems: "center", gap: "3px",
              zIndex: 5,
            }}>
              <div style={{
                width: "clamp(38px, 6.2vw, 56px)", height: "clamp(38px, 6.2vw, 56px)",
                borderRadius: "13px",
                background: `${color}18`,
                border: `1.5px solid ${color}55`,
                display: "flex", alignItems: "center", justifyContent: "center",
                boxShadow: "0 2px 10px rgba(0,0,0,0.07)",
              }}>
                <Icon size={20} color={color} />
              </div>
              <span style={{ fontSize: "clamp(7px, 0.95vw, 10px)", color: "var(--text-muted)", fontWeight: 600, whiteSpace: "nowrap" }}>
                {label}
              </span>
            </div>
          ))}

        </div>
      </div>

      {/* Caption */}
      <p style={{ textAlign: "center", marginTop: "1.5rem", fontSize: "0.9375rem", color: "var(--text-muted)", lineHeight: 1.6 }}>
        Replace <strong style={{ color: "var(--text-primary)" }}>6+ scattered tools</strong> with one unified HRMS — no more context-switching, no more data silos.
      </p>
    </div>
  )
}


/* ═══════════════════════════════════════════════════════════════
   HOME PAGE
═══════════════════════════════════════════════════════════════ */
export default function HomePage() {
  useScrollReveal()

  const faqs = [
    {
      q: "How long does it take to set up WorkSyncPro?",
      a: "Most teams are fully onboarded in under 48 hours. Our guided setup wizard walks you through importing employee data, configuring payroll rules, and connecting your existing tools. Onboarding specialists are available to help at every step.",
    },
    {
      q: "Can WorkSyncPro handle multi-location or remote teams?",
      a: "Absolutely. WorkSyncPro is built for distributed teams — with geofenced clock-ins, timezone-aware scheduling, and per-location payroll compliance rules. Manage teams across multiple offices from a single dashboard.",
    },
    {
      q: "Is my company's data secure and isolated?",
      a: "Yes. Every company on WorkSyncPro gets its own fully isolated database — your data is never co-mingled with other tenants. We use end-to-end encryption, role-based access controls, and SOC 2-compliant infrastructure.",
    },
    {
      q: "Does WorkSyncPro integrate with our existing tools?",
      a: "WorkSyncPro connects with biometric devices, calendar systems (Google/Outlook), communication tools, and accounting software via webhooks and our open API. Custom integrations are available on enterprise plans.",
    },
    {
      q: "What happens when the free trial ends?",
      a: "At the end of your 14-day free trial you choose a plan that fits your team size. No data is deleted, no features are locked — you'll receive plenty of notice before any billing begins. Cancel anytime, no questions asked.",
    },
    {
      q: "Is there a limit on the number of employees?",
      a: "No artificial limits during the trial. Paid plans are per-employee per-month with flexible tiers for startups (10–50), growing teams (50–500), and enterprise (500+). Volume discounts apply automatically.",
    },
  ]

  return (
    <main style={{ background: "var(--background)", color: "var(--text-primary)", overflowX: "hidden" }}>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          HERO
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section style={{
        minHeight: "100svh",
        display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
        paddingTop: "7rem", paddingBottom: "5rem",
        position: "relative", overflow: "hidden",
      }}>
        <div className="dot-grid" />
        <div style={{
          position: "absolute", top: "-5%", left: "50%", transform: "translateX(-50%)",
          width: "min(800px, 140vw)", height: "min(600px, 100vw)",
          background: "radial-gradient(ellipse, var(--primary-glow) 0%, transparent 70%)",
          filter: "blur(40px)", opacity: 0.9, pointerEvents: "none",
        }} />

        <div className="container" style={{ position: "relative", zIndex: 10, textAlign: "center" }}>

          {/* Review badges (SpaceXis top style) */}
          <div className="flex flex-wrap justify-center items-center gap-3 mb-6">
            {[
              { platform: "G2",           rating: "4.8★", label: "Leader" },
              { platform: "Capterra",     rating: "4.7★", label: "Top Rated" },
              { platform: "Product Hunt", rating: "#1",   label: "of the Day" },
            ].map(({ platform, rating, label }) => (
              <div key={platform} className="flex items-center gap-2 px-4 py-1.5 rounded-full" style={{
                background: "var(--surface)", border: "1px solid var(--border)", fontSize: "0.75rem",
              }}>
                <span style={{ color: "#facc15", fontWeight: 700 }}>{rating}</span>
                <span style={{ color: "var(--text-muted)" }}>{platform} · {label}</span>
              </div>
            ))}
          </div>

          {/* Eyebrow badge */}
          <div className="hero-badge flex justify-center mb-6">
            <span className="section-badge flex items-center gap-2 px-4 py-1.5 rounded-full" style={{ background: "color-mix(in srgb, var(--primary) 5%, transparent)", border: "1px solid color-mix(in srgb, var(--primary) 15%, transparent)", fontSize: "0.8125rem", color: "var(--text-primary)", fontWeight: 500 }}>
              <Lock size={14} style={{ color: "var(--primary)" }} /> Built for modern growing teams
            </span>
          </div>

          {/* H1 */}
          <h1 className="hero-title font-sans" style={{
            fontSize: "clamp(2.5rem, 6vw, 4.5rem)",
            lineHeight: 1.05, fontWeight: 800, letterSpacing: "-0.03em",
            maxWidth: "900px", margin: "0 auto 1.5rem",
          }}>
            One platform. Every <span style={{ color: "var(--primary)" }}>tool</span><br className="hidden sm:block" /> your team needs.
          </h1>

          {/* Sub + typewriter */}
          <div className="flex justify-center items-center gap-3 mb-4" style={{ fontSize: "1.25rem", color: "var(--text-primary)", fontWeight: 500 }}>
             <ArrowRight size={18} style={{ color: "var(--text-muted)" }} /> <span>Automate <Typewriter /></span>
          </div>
          
          <p className="hero-sub" style={{
            fontSize: "1rem", color: "var(--text-muted)",
            maxWidth: "38rem", margin: "0 auto 2.5rem", lineHeight: 1.6,
          }}>
            Manage employees, payroll, attendance, leave, and recruitment in one central hub. Professional automation your team will trust.
          </p>

          {/* Feature Pills (SpaceXis style) */}
          <div className="flex flex-wrap justify-center gap-3 mb-8">
            {[
              { icon: FileText, label: "Automated payroll" },
              { icon: Users, label: "Employee portal" },
              { icon: Clock, label: "Attendance tracking" },
              { icon: Briefcase, label: "Recruitment (ATS)" },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-2 px-3 py-1.5 rounded-xl" style={{ border: "1px solid var(--border)", background: "var(--surface)", fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
                <Icon size={14} style={{ color: "var(--text-muted)" }} /> {label}
              </div>
            ))}
          </div>

          {/* CTAs */}
          <div className="hero-cta flex flex-col sm:flex-row justify-center items-center gap-4 mb-4">
            <Link href="/demo" className="btn-primary w-full sm:w-auto flex items-center justify-center gap-2" style={{ padding: "0.875rem 2.5rem", borderRadius: "999px", fontWeight: 600 }}>
              Book a Demo <ArrowRight size={16} />
            </Link>
            <Link href="/products" className="btn-ghost w-full sm:w-auto flex items-center justify-center gap-2 transition-colors hover:bg-[var(--surface)]" style={{ padding: "0.875rem 2.5rem", borderRadius: "999px", border: "1px solid var(--border)", background: "var(--background)", fontWeight: 600 }}>
              Explore Features
            </Link>
          </div>

          {/* Trust line */}
          <div className="hero-trust text-center mb-14 text-xs" style={{ color: "var(--text-muted)" }}>
            Enterprise-grade security. Cancel anytime.
          </div>

          {/* Dashboard preview */}
          <HeroDashboardShowcase />
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          LOGO MARQUEE
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section style={{
        background: "var(--surface)",
        borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)",
        padding: "2.5rem 0",
      }}>
        <div className="container mb-5 text-center">
          <p style={{ fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.12em", color: "var(--text-muted)" }}>
            Trusted by 5,000+ companies worldwide
          </p>
        </div>
        <div className="marquee-wrap">
          <div className="marquee-track">
            {[...Array(2)].map((_, set) => (
              <div key={set} className="flex items-center gap-16 px-8">
                {["Acme Corp", "Synergy Group", "NexusTech", "GlobalOps", "PulseTech", "BuildCo", "FinEdge", "LogiGroup", "StartBridge", "QuantumHR"].map(name => (
                  <span key={`${set}-${name}`} className="font-bold text-lg whitespace-nowrap" style={{ color: "var(--text-muted)", opacity: 0.45 }}>
                    {name}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          PAIN → SOLUTION  (Integration Hub)
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="section-responsive" style={{ padding: "6rem 0", background: "var(--background)" }}>
        <div className="container">
          <div className="text-center reveal" style={{ maxWidth: "600px", margin: "0 auto 3rem" }}>
            <span className="section-badge mb-4 inline-flex">Why Teams Switch</span>
            <h2 className="font-serif mt-4 mb-4" style={{ fontSize: "clamp(1.875rem, 4vw, 3rem)", fontWeight: 500, lineHeight: 1.1 }}>
              HR shouldn&apos;t be this hard
            </h2>
            <p style={{ fontSize: "1.0625rem", color: "var(--text-muted)", lineHeight: 1.7 }}>
              Sound familiar? WorkSyncPro was built to eliminate these daily frustrations.
            </p>
          </div>
          <HrmsIntegrationDiagram />
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          FEATURES BENTO
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="section-responsive" style={{ padding: "6rem 0", background: "var(--surface)" }}>
        <div className="container">
          <div className="text-center reveal" style={{ maxWidth: "640px", margin: "0 auto 4rem" }}>
            <span className="section-badge mb-4 inline-flex">Platform Overview</span>
            <h2 className="font-serif mt-4 mb-4" style={{ fontSize: "clamp(1.875rem, 4vw, 3rem)", fontWeight: 500, lineHeight: 1.1 }}>
              Everything your HR team needs
            </h2>
            <p style={{ fontSize: "1.0625rem", color: "var(--text-muted)", lineHeight: 1.7 }}>
              Say goodbye to fragmented tools. WorkSyncPro unifies HR, Payroll, Talent, and Operations in one beautifully designed platform.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">

            {/* Core HR — 2 cols */}
            <div className="reveal lift group col-span-1 md:col-span-2 rounded-2xl p-8 relative overflow-hidden" style={{ background: "var(--background)", border: "1px solid var(--border)" }}>
              <div className="absolute top-0 right-0 rounded-full pointer-events-none transition-transform duration-700 group-hover:scale-125" style={{
                width: "300px", height: "300px", marginRight: "-100px", marginTop: "-100px",
                background: "var(--primary)", filter: "blur(90px)", opacity: 0.08,
              }} />
              <div className="flex justify-between items-start mb-6 relative z-10">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-sm" style={{ background: "color-mix(in srgb, var(--primary) 12%, transparent)", color: "var(--primary)" }}>
                  <Users size={24} />
                </div>
                <div className="flex -space-x-2">
                  {[...Array(4)].map((_, i) => (
                    <div key={i} className="w-8 h-8 rounded-full border-2" style={{ borderColor: "var(--background)", background: "var(--surface)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", fontSize: "0.6rem", fontWeight: "bold" }}>
                      {["AB","CD","EF","+5"][i]}
                    </div>
                  ))}
                </div>
              </div>
              <h3 className="font-semibold mb-3 relative z-10" style={{ fontSize: "1.25rem" }}>Core HR Database</h3>
              <p className="mb-6 relative z-10" style={{ fontSize: "0.9375rem", color: "var(--text-muted)", maxWidth: "32rem", lineHeight: 1.65 }}>
                A single source of truth for all employee data — profiles, org charts, digital documents, and lifecycle milestones from hire to exit.
              </p>
              <ul className="flex flex-col gap-3 relative z-10">
                {[
                  "Customizable employee profiles & org charts",
                  "Secure document vault with e-signatures",
                  "Automated onboarding & offboarding checklists",
                ].map(item => (
                  <li key={item} className="flex items-center gap-3" style={{ fontSize: "0.875rem", color: "var(--text-primary)" }}>
                    <CheckCircle2 size={16} style={{ color: "var(--primary)", flexShrink: 0 }} /> {item}
                  </li>
                ))}
              </ul>
            </div>

            {/* Payroll */}
            <div className="reveal lift group rounded-2xl p-8 relative overflow-hidden flex flex-col" style={{ background: "var(--background)", border: "1px solid var(--border)" }}>
              <div className="absolute top-0 right-0 rounded-full pointer-events-none transition-transform duration-700 group-hover:scale-125" style={{
                width: "220px", height: "220px", marginRight: "-70px", marginTop: "-70px",
                background: "#22c55e", filter: "blur(70px)", opacity: 0.1,
              }} />
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-6 relative z-10 shadow-sm" style={{ background: "color-mix(in srgb, #22c55e 12%, transparent)", color: "#22c55e" }}>
                <FileText size={24} />
              </div>
              <h3 className="font-semibold mb-3 relative z-10" style={{ fontSize: "1.25rem" }}>Automated Payroll</h3>
              <p className="relative z-10 flex-1" style={{ fontSize: "0.9375rem", color: "var(--text-muted)", lineHeight: 1.65 }}>
                Error-free payroll in one click. Compliant with local tax laws, multi-currency payouts, and instant payslips.
              </p>
              {/* Mini visual */}
              <div className="mt-6 p-3.5 rounded-xl relative z-10 flex items-center justify-between" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
                 <div className="flex flex-col gap-1.5">
                   <div className="w-10 h-1.5 rounded-full" style={{ background: "color-mix(in srgb, var(--text-muted) 30%, transparent)" }} />
                   <div className="w-16 h-2 rounded-full" style={{ background: "color-mix(in srgb, var(--text-primary) 80%, transparent)" }} />
                 </div>
                 <div className="text-green-500 font-bold bg-green-500/10 px-2 py-1 rounded-md" style={{ fontSize: "0.75rem" }}>Paid</div>
              </div>
            </div>

            {/* Time & Leave */}
            <div className="reveal lift group rounded-2xl p-8 relative overflow-hidden flex flex-col" style={{ background: "var(--background)", border: "1px solid var(--border)" }}>
              <div className="absolute top-0 right-0 rounded-full pointer-events-none transition-transform duration-700 group-hover:scale-125" style={{
                width: "220px", height: "220px", marginRight: "-70px", marginTop: "-70px",
                background: "#3b82f6", filter: "blur(70px)", opacity: 0.1,
              }} />
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-6 relative z-10 shadow-sm" style={{ background: "color-mix(in srgb, #3b82f6 12%, transparent)", color: "#3b82f6" }}>
                <Clock size={24} />
              </div>
              <h3 className="font-semibold mb-3 relative z-10" style={{ fontSize: "1.25rem" }}>Time &amp; Leave</h3>
              <p className="relative z-10 flex-1" style={{ fontSize: "0.9375rem", color: "var(--text-muted)", lineHeight: 1.65 }}>
                GPS geofencing, biometric sync, shift scheduling, and automated leave balance accruals — all in one place.
              </p>
              {/* Mini visual */}
              <div className="mt-6 flex gap-1.5 h-10 relative z-10 items-end">
                 {[40, 70, 100, 30, 80, 60, 90].map((h, i) => (
                    <div key={i} className="flex-1 rounded-sm transition-all duration-500 group-hover:opacity-100" style={{ height: `${h}%`, background: i === 2 ? "#3b82f6" : "color-mix(in srgb, #3b82f6 20%, transparent)", opacity: i === 2 ? 1 : 0.6 }} />
                 ))}
              </div>
            </div>

            {/* Performance — 2 cols */}
            <div className="reveal lift group col-span-1 md:col-span-2 rounded-2xl p-8 relative overflow-hidden flex flex-col justify-between" style={{ background: "var(--background)", border: "1px solid var(--border)" }}>
              <div className="absolute top-0 right-0 rounded-full pointer-events-none transition-transform duration-700 group-hover:scale-125" style={{
                width: "300px", height: "300px", marginRight: "-100px", marginTop: "-100px",
                background: "#a855f7", filter: "blur(90px)", opacity: 0.08,
              }} />
              <div>
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-6 relative z-10 shadow-sm" style={{ background: "color-mix(in srgb, #a855f7 12%, transparent)", color: "#a855f7" }}>
                  <Target size={24} />
                </div>
                <h3 className="font-semibold mb-3 relative z-10" style={{ fontSize: "1.25rem" }}>Talent &amp; Performance</h3>
                <p className="mb-6 relative z-10" style={{ fontSize: "0.9375rem", color: "var(--text-muted)", maxWidth: "34rem", lineHeight: 1.65 }}>
                  360° reviews, OKR tracking, and pulse surveys. Build a culture of continuous growth and high performance.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5 relative z-10 mt-auto">
                {["Appraisals", "Goal Tracking", "Pulse Surveys", "360° Reviews", "Succession Planning"].map(tag => (
                  <span key={tag} className="px-3 py-1.5 rounded-lg transition-colors duration-300 hover:bg-[#a855f7] hover:text-white cursor-default" style={{
                    fontSize: "0.8125rem", fontWeight: 500,
                    background: "color-mix(in srgb, #a855f7 10%, transparent)",
                    color: "#a855f7", border: "1px solid color-mix(in srgb, #a855f7 20%, transparent)"
                  }}>{tag}</span>
                ))}
              </div>
            </div>

            {/* ATS */}
            <div className="reveal lift group col-span-1 md:col-span-1 rounded-2xl p-8 relative overflow-hidden flex flex-col" style={{ background: "var(--background)", border: "1px solid var(--border)" }}>
              <div className="absolute top-0 right-0 rounded-full pointer-events-none transition-transform duration-700 group-hover:scale-125" style={{
                width: "220px", height: "220px", marginRight: "-70px", marginTop: "-70px",
                background: "#f59e0b", filter: "blur(70px)", opacity: 0.1,
              }} />
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-6 relative z-10 shadow-sm" style={{ background: "color-mix(in srgb, #f59e0b 12%, transparent)", color: "#f59e0b" }}>
                <Briefcase size={24} />
              </div>
              <h3 className="font-semibold mb-3 relative z-10" style={{ fontSize: "1.25rem" }}>Recruitment (ATS)</h3>
              <p className="relative z-10 flex-1" style={{ fontSize: "0.9375rem", color: "var(--text-muted)", lineHeight: 1.65 }}>
                Post jobs, track candidates, schedule interviews, and onboard new hires seamlessly.
              </p>
              {/* Mini Pipeline */}
              <div className="mt-6 flex gap-1.5 relative z-10 items-center">
                 {[1,2,3,4].map((i) => (
                    <div key={i} className="flex-1 h-1.5 rounded-full transition-all duration-300" style={{ background: i <= 2 ? "#f59e0b" : "color-mix(in srgb, #f59e0b 20%, transparent)" }} />
                 ))}
                 <CheckCircle2 size={14} className="text-amber-500 flex-shrink-0 ml-1" />
              </div>
            </div>

            {/* Analytics — 2 cols */}
            <div className="reveal lift group col-span-1 md:col-span-2 rounded-2xl p-8 relative overflow-hidden flex flex-col justify-between" style={{ background: "var(--background)", border: "1px solid var(--border)" }}>
              <div className="absolute top-0 right-0 rounded-full pointer-events-none transition-transform duration-700 group-hover:scale-125" style={{
                width: "300px", height: "300px", marginRight: "-100px", marginTop: "-100px",
                background: "#06b6d4", filter: "blur(90px)", opacity: 0.08,
              }} />
              <div>
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-6 relative z-10 shadow-sm" style={{ background: "color-mix(in srgb, #06b6d4 12%, transparent)", color: "#06b6d4" }}>
                  <BarChart3 size={24} />
                </div>
                <h3 className="font-semibold mb-3 relative z-10" style={{ fontSize: "1.25rem" }}>Reporting & Analytics</h3>
                <p className="mb-6 relative z-10" style={{ fontSize: "0.9375rem", color: "var(--text-muted)", maxWidth: "34rem", lineHeight: 1.65 }}>
                  Make data-driven decisions with real-time dashboards. Export custom reports for headcount, turnover, and payroll costs.
                </p>
              </div>
              <div className="flex gap-3 relative z-10 items-end h-12 mt-auto">
                 {[30, 50, 40, 75, 95, 60, 85].map((h, i) => (
                    <div key={i} className="flex-1 rounded-t-md transition-all duration-500 group-hover:opacity-100" style={{ height: `${h}%`, background: "color-mix(in srgb, #06b6d4 80%, transparent)", opacity: 0.7 }} />
                 ))}
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          HOW IT WORKS
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="section-responsive" style={{ padding: "6rem 0", background: "var(--background)" }}>
        <div className="container">
          <div className="text-center reveal" style={{ maxWidth: "580px", margin: "0 auto 4rem" }}>
            <span className="section-badge mb-4 inline-flex">Get Started</span>
            <h2 className="font-serif mt-4 mb-4" style={{ fontSize: "clamp(1.875rem, 4vw, 3rem)", fontWeight: 500, lineHeight: 1.1 }}>
              Up and running in 3 steps
            </h2>
            <p style={{ fontSize: "1.0625rem", color: "var(--text-muted)", lineHeight: 1.7 }}>
              No lengthy implementation. No consultants required. Most teams are fully set up in under 48 hours.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {([
              {
                icon: Users,
                title: "Import your team",
                desc: "Upload employee data via CSV or connect your existing HR tools. Our migration wizard handles the rest in minutes.",
              },
              {
                icon: LayoutDashboard,
                title: "Configure workflows",
                desc: "Set up payroll rules, leave policies, attendance settings, and approval chains — no coding needed.",
              },
              {
                icon: Rocket,
                title: "Go live & grow",
                desc: "Invite your team, launch self-service, and watch HR overhead shrink. Real-time dashboards keep you in control.",
              },
            ] as const).map(({ icon: Icon, title, desc }, i) => (
              <div key={i} className="reveal flex flex-col items-center text-center gap-5" style={{ transitionDelay: `${i * 120}ms` }}>
                <div className="relative">
                  <div className="w-16 h-16 rounded-2xl flex items-center justify-center" style={{
                    background: "var(--primary-glow)",
                    border: "1px solid color-mix(in srgb, var(--primary) 22%, transparent)",
                  }}>
                    <Icon size={26} style={{ color: "var(--primary)" }} />
                  </div>
                  <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full flex items-center justify-center font-bold" style={{
                    fontSize: "0.625rem", background: "var(--primary)", color: "var(--background)",
                  }}>{i + 1}</span>
                </div>
                <div>
                  <p className="font-semibold mb-2" style={{ fontSize: "1rem" }}>{title}</p>
                  <p style={{ fontSize: "0.875rem", color: "var(--text-muted)", lineHeight: 1.7 }}>{desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-center mt-12 reveal">
            <Link href="/demo" className="btn-primary">
              Start for free — no card needed <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          FEATURE DEEP DIVE — PWA
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="section-responsive" style={{ padding: "6rem 0", background: "var(--surface)", borderTop: "1px solid var(--border)" }}>
        <div className="container">
          <div className="grid-feature-row gap-16">

            {/* Text */}
            <div className="reveal">
              <span className="section-badge mb-5 inline-flex"><Smartphone size={11} /> Progressive Web App</span>
              <h2 className="font-serif mt-4 mb-4" style={{ fontSize: "clamp(1.75rem, 3.5vw, 2.75rem)", fontWeight: 500, lineHeight: 1.1 }}>
                HR in your team&apos;s pocket
              </h2>
              <p className="mb-7" style={{ fontSize: "1.0625rem", color: "var(--text-muted)", lineHeight: 1.75 }}>
                Give employees the power to manage their own HR needs on the go. Installable directly from the browser on any device — no app store needed. The WorkSyncPro PWA cuts admin overhead by 40%.
              </p>
              <ul className="flex flex-col gap-5 mb-8">
                {[
                  { title: "One-tap Clock In/Out",   desc: "Biometric verification + geofencing. Always accurate, never disputed." },
                  { title: "Instant Leave Requests", desc: "Check balances and submit requests from anywhere. Get instant approvals." },
                  { title: "Payslip Downloads",      desc: "Employees access payslips, tax docs, and employment letters anytime." },
                ].map(({ title, desc }) => (
                  <li key={title} className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: "var(--primary-glow)" }}>
                      <Check size={12} style={{ color: "var(--primary)" }} />
                    </div>
                    <div>
                      <p className="font-semibold" style={{ fontSize: "0.9rem" }}>{title}</p>
                      <p className="mt-0.5" style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>{desc}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <Link href="/demo" className="btn-primary">
                Explore Web App <ArrowRight size={15} />
              </Link>
            </div>

            {/* Phone mockup */}
            <div className="reveal flex justify-center relative">
              <div className="absolute inset-0 rounded-full pointer-events-none" style={{
                background: "var(--primary)", filter: "blur(120px)", opacity: 0.1,
              }} />
              <div className="relative flex flex-col" style={{
                width: "260px", height: "548px", borderRadius: "38px",
                background: "var(--background)",
                border: "8px solid color-mix(in srgb, var(--text-primary) 12%, var(--background))",
                boxShadow: "0 40px 80px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(255,255,255,0.04)",
                overflow: "hidden",
              }}>
                {/* Notch */}
                <div className="flex justify-center pt-2 flex-shrink-0" style={{
                  height: "24px",
                  background: "color-mix(in srgb, var(--text-primary) 8%, var(--background))",
                }}>
                  <div className="rounded-b-xl" style={{
                    width: "80px", height: "14px",
                    background: "color-mix(in srgb, var(--text-primary) 16%, var(--background))",
                  }} />
                </div>
                {/* App UI */}
                <div className="flex-1 flex flex-col gap-3 p-4" style={{ overflowY: "hidden" }}>
                  <div className="flex justify-between items-center">
                    <div>
                      <p style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>Good morning,</p>
                      <p className="font-bold" style={{ fontSize: "0.875rem" }}>Sarah Chen</p>
                    </div>
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center font-bold" style={{
                      fontSize: "0.75rem", background: "var(--primary-glow)", color: "var(--primary)",
                    }}>SC</div>
                  </div>
                  <div className="rounded-2xl p-4 text-center" style={{
                    background: "var(--primary)", boxShadow: "0 10px 28px -8px var(--primary)",
                  }}>
                    <p style={{ fontSize: "0.6875rem", color: "rgba(255,255,255,0.7)", marginBottom: "4px" }}>Shift starts at</p>
                    <p className="font-bold text-white" style={{ fontSize: "1.5rem", marginBottom: "12px" }}>09:00 AM</p>
                    <div className="w-full rounded-xl flex items-center justify-center gap-2 font-bold text-white" style={{
                      padding: "10px", background: "rgba(255,255,255,0.18)", fontSize: "0.8125rem",
                    }}>
                      <Clock size={14} /> Clock In Now
                    </div>
                  </div>
                  <p className="font-semibold mt-1" style={{ fontSize: "0.75rem" }}>Quick Actions</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { icon: Calendar,  label: "Leave",   color: "text-blue-400" },
                      { icon: FileText,  label: "Payslips",color: "text-green-400" },
                      { icon: Users,     label: "Team",    color: "text-purple-400" },
                      { icon: BarChart3, label: "Reports", color: "text-amber-400" },
                    ].map(({ icon: Icon, label, color }) => (
                      <div key={label} className="rounded-xl p-3 text-center" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
                        <Icon size={17} className={`${color} mx-auto mb-1.5`} />
                        <p style={{ fontSize: "0.6875rem", fontWeight: 500 }}>{label}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          FEATURE DEEP DIVE — ATS
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="section-responsive" style={{ padding: "6rem 0", background: "var(--background)" }}>
        <div className="container">
          <div className="grid-feature-row gap-16">

            {/* ATS mockup */}
            <div className="reveal relative">
              <div className="absolute inset-0 rounded-full pointer-events-none" style={{ background: "#3b82f6", filter: "blur(100px)", opacity: 0.06 }} />
              <div className="relative rounded-2xl p-6" style={{
                background: "var(--surface)", border: "1px solid var(--border)",
                boxShadow: "0 20px 60px rgba(0,0,0,0.15)",
              }}>
                <div className="flex justify-between items-center mb-5">
                  <h3 className="font-bold" style={{ fontSize: "0.875rem" }}>Active Positions</h3>
                  <span className="px-3 py-1 rounded-full font-semibold" style={{
                    fontSize: "0.75rem", background: "var(--primary-glow)", color: "var(--primary)",
                  }}>+ New Job</span>
                </div>
                <div className="flex flex-col gap-3">
                  {[
                    { role: "Senior Frontend Engineer", candidates: 42,  status: "Interviewing", progress: 72 },
                    { role: "Product Designer",          candidates: 18,  status: "Sourcing",     progress: 28 },
                    { role: "HR Generalist",             candidates: 105, status: "Reviewing",    progress: 55 },
                  ].map(({ role, candidates, status, progress }) => (
                    <div key={role} className="p-4 rounded-xl" style={{ background: "var(--background)", border: "1px solid var(--border)" }}>
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <p className="font-semibold" style={{ fontSize: "0.875rem" }}>{role}</p>
                          <p className="mt-0.5" style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{candidates} applicants</p>
                        </div>
                        <span className="px-2 py-0.5 rounded-full" style={{
                          fontSize: "0.6875rem",
                          background: "color-mix(in srgb, var(--primary) 10%, transparent)",
                          color: "var(--primary)",
                        }}>{status}</span>
                      </div>
                      <div className="admin-progress-track">
                        <div className="admin-progress-fill" style={{ width: `${progress}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Text */}
            <div className="reveal">
              <span className="section-badge mb-5 inline-flex"><Briefcase size={11} /> Recruitment</span>
              <h2 className="font-serif mt-4 mb-4" style={{ fontSize: "clamp(1.75rem, 3.5vw, 2.75rem)", fontWeight: 500, lineHeight: 1.1 }}>
                Hire faster with a built-in ATS
              </h2>
              <p className="mb-7" style={{ fontSize: "1.0625rem", color: "var(--text-muted)", lineHeight: 1.75 }}>
                From job posting to signed offer letter — all in one place. Track applicants, schedule interviews, gather feedback, and transition new hires with zero data re-entry.
              </p>
              <ul className="flex flex-col gap-5 mb-8">
                {[
                  { title: "Multi-board job publishing", desc: "Post to your careers page and job boards with one click." },
                  { title: "Kanban applicant pipeline",  desc: "Visual drag-and-drop board to move candidates through stages." },
                  { title: "Automated offer letters",    desc: "Generate and e-sign offer letters directly inside the platform." },
                ].map(({ title, desc }) => (
                  <li key={title} className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: "color-mix(in srgb, #3b82f6 12%, transparent)" }}>
                      <Check size={12} className="text-blue-400" />
                    </div>
                    <div>
                      <p className="font-semibold" style={{ fontSize: "0.9rem" }}>{title}</p>
                      <p className="mt-0.5" style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>{desc}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <Link href="/demo" className="btn-ghost inline-flex">
                Explore Recruitment <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          METRICS
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section style={{ padding: "5rem 0", background: "var(--surface)", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)" }}>
        <div className="container">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            {[
              { to: 40,  suffix: "%", label: "Reduction in HR admin time", color: "var(--primary)" },
              { to: 100, suffix: "%", label: "Payroll accuracy guarantee",  color: "#22c55e" },
              { to: 3,   suffix: "x", label: "Faster employee onboarding",  color: "#a855f7" },
              { to: 98,  suffix: "%", label: "Customer satisfaction rate",   color: "#f59e0b" },
            ].map(({ to, suffix, label, color }) => (
              <div key={label} className="reveal flex flex-col items-center gap-2">
                <h3 className="font-serif" style={{ fontSize: "clamp(2.25rem, 4vw, 3.5rem)", fontWeight: 500, color }}>
                  <AnimatedCounter to={to} suffix={suffix} />
                </h3>
                <p style={{ fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--text-muted)" }}>
                  {label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          TESTIMONIALS
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="section-responsive" style={{ padding: "6rem 0", background: "var(--background)" }}>
        <div className="container">
          <div className="text-center reveal" style={{ maxWidth: "520px", margin: "0 auto 4rem" }}>
            <span className="section-badge mb-4 inline-flex">Testimonials</span>
            <h2 className="font-serif mt-4" style={{ fontSize: "clamp(1.875rem, 4vw, 3rem)", fontWeight: 500, lineHeight: 1.1 }}>
              What HR leaders are saying
            </h2>
          </div>

          <div className="grid-testimonials gap-5">
            {[
              {
                quote: "WorkSyncPro replaced 4 separate tools we were juggling. Payroll alone saves us 2 full days every month-end. The mobile app is genuinely loved by our field team.",
                name: "Aisha Rahman", role: "Head of HR", company: "BuildCo Pakistan",
                initials: "AR", color: "var(--primary)",
              },
              {
                quote: "The tenant isolation architecture gave our CTO full confidence to sign off immediately. Enterprise-grade data security without the enterprise price tag. We onboarded 200 employees in a single weekend.",
                name: "James Liu", role: "COO", company: "FinEdge Solutions",
                initials: "JL", color: "#22c55e",
              },
              {
                quote: "Our HR team used to dread month-end. Now payroll just runs. The performance module has also transformed our appraisals — managers actually complete reviews on time.",
                name: "Priya Kapoor", role: "People Ops Manager", company: "QuantumHR",
                initials: "PK", color: "#a855f7",
              },
            ].map(({ quote, name, role, company, initials, color }) => (
              <div key={name} className="reveal reveal-scale lift rounded-2xl p-7 flex flex-col gap-5" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
                <div className="flex gap-0.5">
                  {[...Array(5)].map((_, i) => <Star key={i} size={13} className="fill-yellow-400 text-yellow-400" />)}
                </div>
                <p className="flex-1" style={{ fontSize: "0.875rem", color: "var(--text-muted)", lineHeight: 1.75 }}>
                  &ldquo;{quote}&rdquo;
                </p>
                <div className="flex items-center gap-3 pt-4" style={{ borderTop: "1px solid var(--border)" }}>
                  <div className="w-9 h-9 rounded-full flex items-center justify-center font-bold flex-shrink-0" style={{
                    fontSize: "0.7rem",
                    background: `color-mix(in srgb, ${color} 14%, transparent)`, color,
                  }}>{initials}</div>
                  <div>
                    <p className="font-semibold" style={{ fontSize: "0.875rem" }}>{name}</p>
                    <p style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{role} · {company}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          INTEGRATIONS
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section style={{ padding: "5rem 0", background: "var(--surface)", borderTop: "1px solid var(--border)" }}>
        <div className="container">
          <div className="text-center reveal" style={{ maxWidth: "460px", margin: "0 auto 3rem" }}>
            <span className="section-badge mb-4 inline-flex"><Zap size={11} /> Integrations</span>
            <h2 className="font-serif mt-4 mb-3" style={{ fontSize: "clamp(1.5rem, 3vw, 2.25rem)", fontWeight: 500, lineHeight: 1.15 }}>
              Works with your existing stack
            </h2>
            <p style={{ fontSize: "1rem", color: "var(--text-muted)", lineHeight: 1.7 }}>
              Connect WorkSyncPro with the tools your team already uses, including seamless Job Board API integrations for effortless recruitment.
            </p>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          FAQ
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="section-responsive" style={{ padding: "6rem 0", background: "var(--background)" }}>
        <div className="container" style={{ maxWidth: "700px" }}>
          <div className="text-center reveal mb-12">
            <span className="section-badge mb-4 inline-flex">FAQ</span>
            <h2 className="font-serif mt-4" style={{ fontSize: "clamp(1.875rem, 4vw, 3rem)", fontWeight: 500, lineHeight: 1.1 }}>
              Frequently asked questions
            </h2>
          </div>

          <div className="reveal">
            {faqs.map(({ q, a }) => <FaqItem key={q} q={q} a={a} />)}
          </div>

          <div className="text-center mt-12 reveal">
            <p className="mb-4" style={{ fontSize: "0.875rem", color: "var(--text-muted)" }}>Still have questions?</p>
            <Link href="/demo" className="btn-ghost">
              Talk to our team <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          FINAL CTA
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section style={{
        padding: "7rem 0", background: "var(--surface)",
        borderTop: "1px solid var(--border)",
        position: "relative", overflow: "hidden",
      }}>
        <div className="dot-grid" style={{ opacity: 0.04 }} />
        <div style={{
          position: "absolute", inset: 0, pointerEvents: "none",
          background: "radial-gradient(ellipse 70% 60% at 50% 50%, color-mix(in srgb, var(--primary) 10%, transparent), transparent 70%)",
        }} />

        <div className="container relative z-10 text-center" style={{ maxWidth: "800px" }}>
          <span className="section-badge mb-6 inline-flex">Get Started Today</span>
          <h2 className="font-serif mt-4 mb-6" style={{ fontSize: "clamp(2rem, 5vw, 4rem)", fontWeight: 500, lineHeight: 1.08 }}>
            Ready to transform your HR?
          </h2>
          <p className="mb-10 mx-auto" style={{
            fontSize: "1.125rem", color: "var(--text-muted)", lineHeight: 1.75, maxWidth: "34rem",
          }}>
            Join thousands of companies using WorkSyncPro to automate HR, run payroll on time, and give employees a self-service experience they love.
          </p>

          <div className="flex flex-col sm:flex-row justify-center items-center gap-4 mb-8">
            <Link href="/demo" className="btn-primary w-full sm:w-auto" style={{ fontSize: "1rem", padding: "1rem 2.25rem" }}>
              Start 14-Day Free Trial <ArrowRight size={16} />
            </Link>
            <Link href="/demo" className="btn-ghost w-full sm:w-auto flex items-center justify-center gap-2" style={{ fontSize: "1rem", padding: "1rem 2.25rem" }}>
              Book a Personalized Demo
            </Link>
          </div>

          <div className="flex flex-wrap justify-center items-center gap-x-6 gap-y-2" style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>
            <span className="flex items-center gap-1.5"><Shield size={13} /> SOC 2 Compliant</span>
            <span className="flex items-center gap-1.5"><Lock size={13} /> End-to-end Encrypted</span>
            <span className="flex items-center gap-1.5"><Globe size={13} /> GDPR Ready</span>
            <span className="flex items-center gap-1.5"><Check size={13} className="text-green-400" /> No credit card needed</span>
          </div>
        </div>
      </section>

    </main>
  )
}
