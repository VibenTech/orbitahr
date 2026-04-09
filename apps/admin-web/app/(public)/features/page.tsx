import Link from "next/link"
import { Users, Clock, DollarSign, FolderKanban, BarChart3, FileText, Calendar, Settings, Zap } from "lucide-react"

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-white">
      {/* Navigation Header */}
      <header className="sticky top-0 z-50 w-full border-b border-gray-200 bg-white/95 backdrop-blur">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center">
            <span className="text-xl font-bold text-emerald-600 font-serif">WorkSyncPro</span>
          </Link>

          <nav className="hidden md:flex items-center space-x-6">
            <Link href="/" className="text-sm text-gray-500 hover:text-emerald-600 transition-colors">Home</Link>
            <Link href="/features" className="text-sm text-gray-900 font-medium hover:text-emerald-600 transition-colors">Features</Link>
            <Link href="/pricing" className="text-sm text-gray-500 hover:text-emerald-600 transition-colors">Pricing</Link>
            <Link href="/about" className="text-sm text-gray-500 hover:text-emerald-600 transition-colors">About</Link>
            <Link href="/contact" className="text-sm text-gray-500 hover:text-emerald-600 transition-colors">Contact</Link>
          </nav>

          <div className="flex items-center space-x-3">
            <Link href="/login" className="text-sm font-medium text-gray-600 px-4 py-2 rounded-lg hover:bg-emerald-50 hover:text-emerald-700 transition-colors">
              Login
            </Link>
            <Link href="/signup" className="text-sm font-semibold bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700 transition-colors">
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20 px-4">
        <div className="container max-w-4xl mx-auto text-center">
          <span className="inline-flex px-3 py-1 rounded-full text-sm font-medium bg-emerald-100 text-emerald-700 border border-emerald-200 mb-6">
            Complete Feature Set
          </span>
          <h1 className="font-serif font-bold text-4xl md:text-5xl mb-6 text-gray-900">Powerful Features for Modern HR</h1>
          <p className="text-xl text-gray-500 mb-8 leading-relaxed">
            Discover all the tools you need to manage your workforce efficiently, from employee onboarding to project completion.
          </p>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-12 px-4">
        <div className="container max-w-6xl mx-auto">

          {/* Employee Management */}
          <div className="mb-20">
            <div className="text-center mb-12">
              <div className="h-16 w-16 rounded-xl bg-emerald-50 flex items-center justify-center mx-auto mb-4">
                <Users className="h-8 w-8 text-emerald-600" />
              </div>
              <h2 className="font-serif font-bold text-3xl mb-4 text-gray-900">Employee Management</h2>
              <p className="text-gray-500 text-lg max-w-2xl mx-auto">
                Comprehensive employee lifecycle management with detailed profiles and organizational structure
              </p>
            </div>
            <div className="grid md:grid-cols-3 gap-6">
              {[
                { icon: FileText, title: "Employee Profiles", desc: "Complete employee records with personal details, job roles, and document management" },
                { icon: BarChart3, title: "Organizational Chart", desc: "Visual hierarchy with reporting structures and department organization" },
                { icon: Settings, title: "Role Management", desc: "Flexible role-based permissions for Admin, Manager, HR, and Employee access" },
              ].map(({ icon: Icon, title, desc }) => (
                <div key={title} className="rounded-xl border border-gray-200 bg-white shadow-sm p-6">
                  <h3 className="flex items-center gap-2 text-base font-semibold text-gray-900 mb-2">
                    <Icon className="h-5 w-5 text-emerald-600" />
                    {title}
                  </h3>
                  <p className="text-sm text-gray-500">{desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Attendance Management */}
          <div className="mb-20">
            <div className="text-center mb-12">
              <div className="h-16 w-16 rounded-xl bg-emerald-50 flex items-center justify-center mx-auto mb-4">
                <Clock className="h-8 w-8 text-emerald-600" />
              </div>
              <h2 className="font-serif font-bold text-3xl mb-4 text-gray-900">Attendance Management</h2>
              <p className="text-gray-500 text-lg max-w-2xl mx-auto">
                Real-time attendance tracking with comprehensive reporting and calendar integration
              </p>
            </div>
            <div className="grid md:grid-cols-3 gap-6">
              {[
                { icon: Zap, title: "Real-time Check-in", desc: "Quick check-in/out system with location tracking and mobile support" },
                { icon: Calendar, title: "Calendar View", desc: "Monthly and weekly attendance views with leave management integration" },
                { icon: FileText, title: "Export Reports", desc: "Generate detailed attendance reports in multiple formats for payroll processing" },
              ].map(({ icon: Icon, title, desc }) => (
                <div key={title} className="rounded-xl border border-gray-200 bg-white shadow-sm p-6">
                  <h3 className="flex items-center gap-2 text-base font-semibold text-gray-900 mb-2">
                    <Icon className="h-5 w-5 text-emerald-600" />
                    {title}
                  </h3>
                  <p className="text-sm text-gray-500">{desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Payroll Management */}
          <div className="mb-20">
            <div className="text-center mb-12">
              <div className="h-16 w-16 rounded-xl bg-emerald-50 flex items-center justify-center mx-auto mb-4">
                <DollarSign className="h-8 w-8 text-emerald-600" />
              </div>
              <h2 className="font-serif font-bold text-3xl mb-4 text-gray-900">Payroll Management</h2>
              <p className="text-gray-500 text-lg max-w-2xl mx-auto">
                Automated payroll processing with flexible salary structures and compliance management
              </p>
            </div>
            <div className="grid md:grid-cols-3 gap-6">
              {[
                { icon: Settings, title: "Salary Configuration", desc: "Flexible salary structures with allowances, deductions, and bonus management" },
                { icon: Zap, title: "Automated Processing", desc: "One-click payroll processing with attendance integration and tax calculations" },
                { icon: FileText, title: "Payslip Generation", desc: "Professional payslips with detailed breakdowns and secure download options" },
              ].map(({ icon: Icon, title, desc }) => (
                <div key={title} className="rounded-xl border border-gray-200 bg-white shadow-sm p-6">
                  <h3 className="flex items-center gap-2 text-base font-semibold text-gray-900 mb-2">
                    <Icon className="h-5 w-5 text-emerald-600" />
                    {title}
                  </h3>
                  <p className="text-sm text-gray-500">{desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Project Management */}
          <div className="mb-20">
            <div className="text-center mb-12">
              <div className="h-16 w-16 rounded-xl bg-emerald-50 flex items-center justify-center mx-auto mb-4">
                <FolderKanban className="h-8 w-8 text-emerald-600" />
              </div>
              <h2 className="font-serif font-bold text-3xl mb-4 text-gray-900">Project Management</h2>
              <p className="text-gray-500 text-lg max-w-2xl mx-auto">
                ClickUp-inspired project organization with advanced task tracking and team collaboration
              </p>
            </div>
            <div className="grid md:grid-cols-3 gap-6">
              {[
                { icon: FolderKanban, title: "Kanban Boards", desc: "Visual task management with drag-and-drop functionality and custom workflows" },
                { icon: Calendar, title: "Timeline Views", desc: "Gantt charts and timeline visualization for project planning and tracking" },
                { icon: Users, title: "Team Collaboration", desc: "Member assignment, progress tracking, and deadline management with notifications" },
              ].map(({ icon: Icon, title, desc }) => (
                <div key={title} className="rounded-xl border border-gray-200 bg-white shadow-sm p-6">
                  <h3 className="flex items-center gap-2 text-base font-semibold text-gray-900 mb-2">
                    <Icon className="h-5 w-5 text-emerald-600" />
                    {title}
                  </h3>
                  <p className="text-sm text-gray-500">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 bg-emerald-600 text-white">
        <div className="container max-w-4xl mx-auto text-center">
          <h2 className="font-serif font-bold text-3xl md:text-4xl mb-6">Experience All Features Today</h2>
          <p className="text-xl mb-8 opacity-90">
            Start your free trial and discover how WorkSyncPro can transform your HR operations
          </p>
          <Link href="/signup" className="inline-flex items-center justify-center text-lg px-8 py-3 bg-white text-emerald-600 rounded-lg font-semibold hover:bg-emerald-50 transition-colors">
            Start Free Trial
          </Link>
        </div>
      </section>
    </div>
  )
}
