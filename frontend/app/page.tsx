"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"
import { useInitialize, useIsAuthenticated, useIsInitialized } from "@/lib/stores/auth-store"
import {
  Users,
  Clock,
  Shield,
  Globe,
  Zap,
  BarChart3,
  ArrowRight,
  Menu,
  X,
  Check,
  Mail,
  Phone,
  MapPin,
} from "lucide-react"

export default function WorkSyncProLanding() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { toast } = useToast()
  const router = useRouter()
  const initialize = useInitialize()
  const isAuthenticated = useIsAuthenticated()
  const isInitialized = useIsInitialized()

  // Redirect authenticated users from the landing page to dashboard
  useEffect(() => {
    // Ensure auth store is initialized on first load
    initialize()
  }, [initialize])

  useEffect(() => {
    if (!isInitialized) return
    if (isAuthenticated) {
      router.replace("/dashboard")
    }
  }, [isInitialized, isAuthenticated, router])

  // Test toast function for demonstration
  const testToast = () => {
    toast({
      title: "Toast System Working! 🎉",
      description: "Toast notifications are now properly positioned and styled for better UX.",
      variant: "info",
    })
  }

  const features = [
    {
      icon: Users,
      title: "Employee Management",
      description: "Complete employee lifecycle management with profiles, directory, and role-based access control.",
    },
    {
      icon: Clock,
      title: "Attendance Tracking",
      description: "Real-time attendance monitoring with check-in/out, calendar views, and automated reporting.",
    },
    {
      icon: BarChart3,
      title: "Project Management",
      description: "ClickUp-inspired project organization with Kanban boards, task management, and team collaboration.",
    },
    {
      icon: Shield,
      title: "Payroll & Benefits",
      description: "Automated payroll processing, salary management, and comprehensive benefits administration.",
    },
    {
      icon: Globe,
      title: "Job Listing Management",
      description: "Create, manage, and track job postings with applicant management and hiring workflow automation.",
    },
    {
      icon: Zap,
      title: "Leave Management",
      description: "Streamlined leave requests, approval workflows, and balance tracking with calendar integration.",
    },
  ]

  const benefits = [
    {
      icon: Shield,
      title: "Enterprise Security",
      description: "Bank-level security with JWT authentication, role-based access, and data encryption.",
    },
    {
      icon: Zap,
      title: "Lightning Fast",
      description: "Built with Next.js 15 and React 19 for optimal performance and user experience.",
    },
    {
      icon: Globe,
      title: "Global Ready",
      description: "Multi-timezone support, localization, and compliance with international HR standards.",
    },
  ]

  const pricingPlans = [
    {
      name: "Starter",
      price: "$29",
      period: "per month",
      description: "Perfect for small teams getting started",
      features: [
        "Up to 25 employees",
        "Basic attendance tracking",
        "Employee directory",
        "Leave management",
        "Email support",
        "Mobile app access",
      ],
      popular: false,
    },
    {
      name: "Professional",
      price: "$79",
      period: "per month",
      description: "Ideal for growing businesses",
      features: [
        "Up to 100 employees",
        "Advanced attendance & time tracking",
        "Project management",
        "Payroll processing",
        "Job listing management",
        "Custom reports",
        "Priority support",
        "API access",
      ],
      popular: true,
    },
    {
      name: "Enterprise",
      price: "Custom",
      period: "pricing",
      description: "For large organizations with complex needs",
      features: [
        "Unlimited employees",
        "Advanced analytics",
        "Custom integrations",
        "Dedicated account manager",
        "24/7 phone support",
        "Custom training",
        "SLA guarantee",
        "White-label options",
      ],
      popular: false,
    },
  ]

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 lg:px-6">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center animate-in fade-in slide-in-from-left-5 duration-700">
              <img 
                src="/logo.png" 
                alt="WorkSyncPro" 
                className="h-8 w-auto"
              />
            </div>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center space-x-8 animate-in fade-in slide-in-from-top-5 duration-700 delay-200">
              <a
                href="#features"
                className="text-sm font-medium text-muted-foreground hover:text-emerald-600 transition-colors duration-200"
              >
                Features
              </a>
              <a
                href="#benefits"
                className="text-sm font-medium text-muted-foreground hover:text-emerald-600 transition-colors duration-200"
              >
                Benefits
              </a>
              <a
                href="#pricing"
                className="text-sm font-medium text-muted-foreground hover:text-emerald-600 transition-colors duration-200"
              >
                Pricing
              </a>
              <a
                href="#contact"
                className="text-sm font-medium text-muted-foreground hover:text-emerald-600 transition-colors duration-200"
              >
                Contact
              </a>
            </nav>

            <div className="hidden md:flex items-center space-x-4 animate-in fade-in slide-in-from-right-5 duration-700 delay-300">
              <Button
                variant="ghost"
                size="sm"
                asChild
                className="hover:scale-105 hover:bg-emerald-50 hover:text-emerald-700 transition-all duration-200"
              >
                <Link href="/login">Sign In</Link>
              </Button>
              <Button size="sm" className="hover:scale-105 hover:bg-emerald-600 transition-all duration-200" asChild>
                <Link href="/signup">Start Free Trial</Link>
              </Button>
            </div>

            {/* Mobile Menu Button */}
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>

          {/* Mobile Navigation */}
          {mobileMenuOpen && (
            <div className="md:hidden border-t border-border bg-background animate-in slide-in-from-top-2 duration-300">
              <nav className="flex flex-col space-y-4 p-4">
                <a
                  href="#features"
                  className="text-sm font-medium text-muted-foreground hover:text-emerald-600 transition-colors duration-200"
                >
                  Features
                </a>
                <a
                  href="#benefits"
                  className="text-sm font-medium text-muted-foreground hover:text-emerald-600 transition-colors duration-200"
                >
                  Benefits
                </a>
                <a
                  href="#pricing"
                  className="text-sm font-medium text-muted-foreground hover:text-emerald-600 transition-colors duration-200"
                >
                  Pricing
                </a>
                <a
                  href="#contact"
                  className="text-sm font-medium text-muted-foreground hover:text-emerald-600 transition-colors duration-200"
                >
                  Contact
                </a>
                <div className="flex flex-col space-y-2 pt-4 border-t border-border">
                  <Button variant="ghost" size="sm" asChild>
                    <Link href="/login">Sign In</Link>
                  </Button>
                  <Button size="sm" asChild>
                    <Link href="/signup">Start Free Trial</Link>
                  </Button>
                </div>
              </nav>
            </div>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative py-20 lg:py-32 bg-gradient-to-br from-background via-muted to-background overflow-hidden">
        <div className="container mx-auto px-4 lg:px-6">
          <div className="max-w-4xl mx-auto text-center">
            <Badge
              variant="secondary"
              className="mb-6 bg-primary/10 text-primary border-primary/20 font-medium animate-in fade-in slide-in-from-top-3 duration-700 delay-100"
            >
              Next-Generation HRMS
            </Badge>
            <h1 className="text-4xl lg:text-6xl font-bold text-foreground mb-6 text-balance font-serif animate-in fade-in slide-in-from-bottom-4 duration-700 delay-200">
              Transform Your HR Operations with <span className="text-primary">WorkSyncPro</span>
            </h1>
            <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto text-pretty animate-in fade-in slide-in-from-bottom-4 duration-700 delay-300">
              Comprehensive Human Resource Management System built for modern businesses. Streamline employee
              management, attendance tracking, payroll, and team collaboration in one powerful platform.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center animate-in fade-in slide-in-from-bottom-4 duration-700 delay-500">
              <Button
                size="lg"
                className="text-lg px-8 hover:scale-105 hover:bg-emerald-600 transition-all duration-200"
                asChild
              >
                <Link href="/signup">
                  Start Free Trial
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Link>
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="text-lg px-8 bg-transparent hover:scale-105 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300 transition-all duration-200"
                asChild
              >
                <Link href="/contact">Schedule Demo</Link>
              </Button>
            </div>
            <p className="text-sm text-muted-foreground mt-4 animate-in fade-in duration-700 delay-700">
              No credit card required • 14-day free trial • Setup in minutes
            </p>
            {/* Toast Test Button - Remove in production */}
            <div className="mt-4">
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={testToast}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Test Toast Notification
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 bg-background">
        <div className="container mx-auto px-4 lg:px-6">
          <div className="text-center mb-16 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <h2 className="text-3xl lg:text-4xl font-bold text-foreground mb-4 font-serif">
              Everything You Need for HR Excellence
            </h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Powerful features designed to streamline your HR processes and boost team productivity.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <Card
                key={index}
                className="group hover:shadow-lg hover:shadow-emerald-100 transition-all duration-300 border-border bg-card hover:scale-105 hover:border-emerald-200 animate-in fade-in slide-in-from-bottom-4 duration-700"
                style={{ animationDelay: `${index * 100 + 200}ms` }}
              >
                <CardHeader>
                  <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4 group-hover:bg-emerald-100 transition-colors duration-300 group-hover:scale-110">
                    <feature.icon className="h-6 w-6 text-primary group-hover:text-emerald-600" />
                  </div>
                  <CardTitle className="text-xl font-semibold text-card-foreground">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-muted-foreground">{feature.description}</CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section id="benefits" className="py-20 bg-muted">
        <div className="container mx-auto px-4 lg:px-6">
          <div className="text-center mb-16 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <h2 className="text-3xl lg:text-4xl font-bold text-foreground mb-4 font-serif">Why Choose WorkSyncPro?</h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Built with cutting-edge technology and designed for the modern workplace.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {benefits.map((benefit, index) => (
              <div
                key={index}
                className="text-center animate-in fade-in slide-in-from-bottom-4 duration-700"
                style={{ animationDelay: `${index * 200 + 300}ms` }}
              >
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6 hover:bg-emerald-100 transition-colors duration-300 hover:scale-110">
                  <benefit.icon className="h-8 w-8 text-primary hover:text-emerald-600" />
                </div>
                <h3 className="text-xl font-semibold text-foreground mb-4">{benefit.title}</h3>
                <p className="text-muted-foreground">{benefit.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="pricing" className="py-20 bg-background">
        <div className="container mx-auto px-4 lg:px-6">
          <div className="text-center mb-16 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <h2 className="text-3xl lg:text-4xl font-bold text-foreground mb-4 font-serif">
              Simple, Transparent Pricing
            </h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Choose the perfect plan for your organization. All plans include our core features with no hidden fees.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
            {pricingPlans.map((plan, index) => (
              <Card
                key={index}
                className={`relative hover:shadow-lg hover:shadow-emerald-100 transition-all duration-300 hover:scale-105 hover:border-emerald-200 animate-in fade-in slide-in-from-bottom-4 duration-700 ${plan.popular ? "border-primary shadow-lg scale-105" : "border-border"}`}
                style={{ animationDelay: `${index * 200 + 200}ms` }}
              >
                {plan.popular && (
                  <Badge className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-primary text-primary-foreground">
                    Most Popular
                  </Badge>
                )}
                <CardHeader className="text-center">
                  <CardTitle className="text-2xl font-bold text-card-foreground">{plan.name}</CardTitle>
                  <div className="mt-4">
                    <span className="text-4xl font-bold text-primary">{plan.price}</span>
                    <span className="text-muted-foreground">/{plan.period}</span>
                  </div>
                  <CardDescription className="mt-2">{plan.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-3">
                    {plan.features.map((feature, featureIndex) => (
                      <li key={featureIndex} className="flex items-center">
                        <Check className="h-4 w-4 text-primary mr-3 flex-shrink-0" />
                        <span className="text-sm text-muted-foreground">{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <Button
                    className={`w-full mt-6 hover:scale-105 transition-all duration-200 ${plan.popular ? "bg-primary hover:bg-emerald-600" : "hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300"}`}
                    variant={plan.popular ? "default" : "outline"}
                    asChild={plan.name !== "Enterprise"}
                  >
                    {plan.name === "Enterprise" ? (
                      "Contact Sales"
                    ) : (
                      <Link href="/signup">Start Free Trial</Link>
                    )}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section id="contact" className="py-20 bg-muted">
        <div className="container mx-auto px-4 lg:px-6">
          <div className="text-center mb-16 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <h2 className="text-3xl lg:text-4xl font-bold text-foreground mb-4 font-serif">Get in Touch</h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Ready to transform your HR operations? Our team is here to help you get started.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 max-w-4xl mx-auto">
            <div className="animate-in fade-in slide-in-from-left-4 duration-700 delay-200">
              <h3 className="text-2xl font-semibold text-foreground mb-6">Contact Information</h3>
              <div className="space-y-6">
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center hover:bg-emerald-100 transition-colors duration-300">
                    <Mail className="h-6 w-6 text-primary hover:text-emerald-600" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground">Email</p>
                    <p className="text-muted-foreground">hello@worksyncpro.com</p>
                  </div>
                </div>
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center hover:bg-emerald-100 transition-colors duration-300">
                    <Phone className="h-6 w-6 text-primary hover:text-emerald-600" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground">Phone</p>
                    <p className="text-muted-foreground">+1 (555) 123-4567</p>
                  </div>
                </div>
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center hover:bg-emerald-100 transition-colors duration-300">
                    <MapPin className="h-6 w-6 text-primary hover:text-emerald-600" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground">Address</p>
                    <p className="text-muted-foreground">
                      123 Business Ave, Suite 100
                      <br />
                      San Francisco, CA 94105
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <Card className="animate-in fade-in slide-in-from-right-4 duration-700 delay-300">
              <CardHeader>
                <CardTitle>Send us a message</CardTitle>
                <CardDescription>We'll get back to you within 24 hours</CardDescription>
              </CardHeader>
              <CardContent>
                <form className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-foreground">First Name</label>
                      <input
                        type="text"
                        className="w-full mt-1 px-3 py-2 bg-input border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium text-foreground">Last Name</label>
                      <input
                        type="text"
                        className="w-full mt-1 px-3 py-2 bg-input border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground">Email</label>
                    <input
                      type="email"
                      className="w-full mt-1 px-3 py-2 bg-input border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground">Company</label>
                    <input
                      type="text"
                      className="w-full mt-1 px-3 py-2 bg-input border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground">Message</label>
                    <textarea
                      rows={4}
                      className="w-full mt-1 px-3 py-2 bg-input border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                    ></textarea>
                  </div>
                  <Button className="w-full hover:scale-105 hover:bg-emerald-600 transition-all duration-200">
                    Send Message
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-primary text-primary-foreground">
        <div className="container mx-auto px-4 lg:px-6">
          <div className="max-w-3xl mx-auto text-center animate-in fade-in slide-in-from-bottom-4 duration-700">
            <h2 className="text-3xl lg:text-4xl font-bold mb-6 font-serif">Ready to Transform Your HR Operations?</h2>
            <p className="text-xl mb-8 opacity-90">
              Join thousands of companies already using WorkSyncPro to streamline their HR processes.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button
                size="lg"
                variant="secondary"
                className="text-lg px-8 hover:scale-105 hover:bg-emerald-100 hover:text-emerald-700 transition-all duration-200"
                asChild
              >
                <Link href="/signup">
                  Start Free Trial
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="text-lg px-8 border-primary-foreground text-primary-foreground hover:bg-primary-foreground hover:text-primary bg-transparent hover:scale-105 transition-all duration-200"
                asChild
              >
                <Link href="/contact">Contact Sales</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-secondary text-secondary-foreground py-16">
        <div className="container mx-auto px-4 lg:px-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="col-span-1 md:col-span-2 animate-in fade-in slide-in-from-left-4 duration-700">
              <div className="flex items-center mb-4">
                <img 
                  src="/logo.png" 
                  alt="WorkSyncPro" 
                  className="h-8 w-auto"
                />
              </div>
              <p className="text-secondary-foreground/80 mb-4 max-w-md">
                The most comprehensive HRMS solution for modern businesses. Streamline your HR operations with our
                powerful, intuitive platform.
              </p>
            </div>

            <div className="animate-in fade-in slide-in-from-bottom-4 duration-700 delay-200">
              <h3 className="font-semibold mb-4">Product</h3>
              <ul className="space-y-2 text-secondary-foreground/80">
                <li>
                  <a href="#features" className="hover:text-emerald-400 transition-colors duration-200">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#pricing" className="hover:text-emerald-400 transition-colors duration-200">
                    Pricing
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-emerald-400 transition-colors duration-200">
                    Security
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-emerald-400 transition-colors duration-200">
                    Integrations
                  </a>
                </li>
              </ul>
            </div>

            <div className="animate-in fade-in slide-in-from-bottom-4 duration-700 delay-300">
              <h3 className="font-semibold mb-4">Support</h3>
              <ul className="space-y-2 text-secondary-foreground/80">
                <li>
                  <a href="#" className="hover:text-emerald-400 transition-colors duration-200">
                    Documentation
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-emerald-400 transition-colors duration-200">
                    Help Center
                  </a>
                </li>
                <li>
                  <a href="#contact" className="hover:text-emerald-400 transition-colors duration-200">
                    Contact Us
                  </a>
                </li>
                <li>
                  <a href="#" className="hover:text-emerald-400 transition-colors duration-200">
                    Status
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-secondary-foreground/20 mt-12 pt-8 text-center text-secondary-foreground/60 animate-in fade-in duration-700 delay-500">
            <p>&copy; 2025 WorkSyncPro. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}