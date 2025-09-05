import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Users, Clock, DollarSign, FolderKanban, BarChart3, FileText, Calendar, Settings, Zap } from "lucide-react"
import Link from "next/link"

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Navigation Header */}
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
              <span className="text-primary-foreground font-serif font-bold text-lg">W</span>
            </div>
            <span className="font-serif font-bold text-xl">WorkSyncPro</span>
          </div>

          <nav className="hidden md:flex items-center space-x-6">
            <Link href="/" className="text-muted-foreground hover:text-primary transition-colors">
              Home
            </Link>
            <Link href="/features" className="text-foreground hover:text-primary transition-colors">
              Features
            </Link>
            <Link href="/pricing" className="text-muted-foreground hover:text-primary transition-colors">
              Pricing
            </Link>
            <Link href="/about" className="text-muted-foreground hover:text-primary transition-colors">
              About
            </Link>
            <Link href="/contact" className="text-muted-foreground hover:text-primary transition-colors">
              Contact
            </Link>
          </nav>

          <div className="flex items-center space-x-3">
            <Button variant="ghost" asChild>
              <Link href="/login">Login</Link>
            </Button>
            <Button asChild>
              <Link href="/signup">Get Started</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20 px-4">
        <div className="container max-w-4xl mx-auto text-center">
          <Badge variant="secondary" className="mb-6">
            Complete Feature Set
          </Badge>
          <h1 className="font-serif font-bold text-4xl md:text-5xl mb-6">Powerful Features for Modern HR</h1>
          <p className="text-xl text-muted-foreground mb-8 leading-relaxed">
            Discover all the tools you need to manage your workforce efficiently, from employee onboarding to project
            completion.
          </p>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-12 px-4">
        <div className="container max-w-6xl mx-auto">
          {/* Employee Management */}
          <div className="mb-20">
            <div className="text-center mb-12">
              <div className="h-16 w-16 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Users className="h-8 w-8 text-primary" />
              </div>
              <h2 className="font-serif font-bold text-3xl mb-4">Employee Management</h2>
              <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
                Comprehensive employee lifecycle management with detailed profiles and organizational structure
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-primary" />
                    Employee Profiles
                  </CardTitle>
                  <CardDescription>
                    Complete employee records with personal details, job roles, and document management
                  </CardDescription>
                </CardHeader>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-primary" />
                    Organizational Chart
                  </CardTitle>
                  <CardDescription>
                    Visual hierarchy with reporting structures and department organization
                  </CardDescription>
                </CardHeader>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Settings className="h-5 w-5 text-primary" />
                    Role Management
                  </CardTitle>
                  <CardDescription>
                    Flexible role-based permissions for Admin, Manager, HR, and Employee access
                  </CardDescription>
                </CardHeader>
              </Card>
            </div>
          </div>

          {/* Attendance Management */}
          <div className="mb-20">
            <div className="text-center mb-12">
              <div className="h-16 w-16 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Clock className="h-8 w-8 text-primary" />
              </div>
              <h2 className="font-serif font-bold text-3xl mb-4">Attendance Management</h2>
              <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
                Real-time attendance tracking with comprehensive reporting and calendar integration
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Zap className="h-5 w-5 text-primary" />
                    Real-time Check-in
                  </CardTitle>
                  <CardDescription>Quick check-in/out system with location tracking and mobile support</CardDescription>
                </CardHeader>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Calendar className="h-5 w-5 text-primary" />
                    Calendar View
                  </CardTitle>
                  <CardDescription>
                    Monthly and weekly attendance views with leave management integration
                  </CardDescription>
                </CardHeader>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-primary" />
                    Export Reports
                  </CardTitle>
                  <CardDescription>
                    Generate detailed attendance reports in multiple formats for payroll processing
                  </CardDescription>
                </CardHeader>
              </Card>
            </div>
          </div>

          {/* Payroll Management */}
          <div className="mb-20">
            <div className="text-center mb-12">
              <div className="h-16 w-16 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <DollarSign className="h-8 w-8 text-primary" />
              </div>
              <h2 className="font-serif font-bold text-3xl mb-4">Payroll Management</h2>
              <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
                Automated payroll processing with flexible salary structures and compliance management
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Settings className="h-5 w-5 text-primary" />
                    Salary Configuration
                  </CardTitle>
                  <CardDescription>
                    Flexible salary structures with allowances, deductions, and bonus management
                  </CardDescription>
                </CardHeader>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Zap className="h-5 w-5 text-primary" />
                    Automated Processing
                  </CardTitle>
                  <CardDescription>
                    One-click payroll processing with attendance integration and tax calculations
                  </CardDescription>
                </CardHeader>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-primary" />
                    Payslip Generation
                  </CardTitle>
                  <CardDescription>
                    Professional payslips with detailed breakdowns and secure download options
                  </CardDescription>
                </CardHeader>
              </Card>
            </div>
          </div>

          {/* Project Management */}
          <div className="mb-20">
            <div className="text-center mb-12">
              <div className="h-16 w-16 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <FolderKanban className="h-8 w-8 text-primary" />
              </div>
              <h2 className="font-serif font-bold text-3xl mb-4">Project Management</h2>
              <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
                ClickUp-inspired project organization with advanced task tracking and team collaboration
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FolderKanban className="h-5 w-5 text-primary" />
                    Kanban Boards
                  </CardTitle>
                  <CardDescription>
                    Visual task management with drag-and-drop functionality and custom workflows
                  </CardDescription>
                </CardHeader>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Calendar className="h-5 w-5 text-primary" />
                    Timeline Views
                  </CardTitle>
                  <CardDescription>
                    Gantt charts and timeline visualization for project planning and tracking
                  </CardDescription>
                </CardHeader>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5 text-primary" />
                    Team Collaboration
                  </CardTitle>
                  <CardDescription>
                    Member assignment, progress tracking, and deadline management with notifications
                  </CardDescription>
                </CardHeader>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 bg-primary text-primary-foreground">
        <div className="container max-w-4xl mx-auto text-center">
          <h2 className="font-serif font-bold text-3xl md:text-4xl mb-6">Experience All Features Today</h2>
          <p className="text-xl mb-8 opacity-90">
            Start your free trial and discover how WorkSyncPro can transform your HR operations
          </p>
          <Button size="lg" variant="secondary" className="text-lg px-8" asChild>
            <Link href="/signup">Start Free Trial</Link>
          </Button>
        </div>
      </section>
    </div>
  )
}
