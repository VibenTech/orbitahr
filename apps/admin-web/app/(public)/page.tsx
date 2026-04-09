"use client"

import { useState } from "react"
import Link from "next/link"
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

export default function WorkSyncProLanding() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b border-gray-200 bg-white/95 backdrop-blur">
        <div className="container">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center">
              <img src="/logo.png" alt="WorkSyncPro" className="h-8 w-auto" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }} />
              <span className="ml-2 text-xl font-bold text-emerald-600 font-serif">WorkSyncPro</span>
            </div>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center space-x-8">
              <a href="#features" className="text-sm font-medium text-gray-500 hover:text-emerald-600 transition-colors">Features</a>
              <a href="#benefits" className="text-sm font-medium text-gray-500 hover:text-emerald-600 transition-colors">Benefits</a>
              <a href="#pricing" className="text-sm font-medium text-gray-500 hover:text-emerald-600 transition-colors">Pricing</a>
              <a href="#contact" className="text-sm font-medium text-gray-500 hover:text-emerald-600 transition-colors">Contact</a>
            </nav>

            <div className="hidden md:flex items-center space-x-4">
              <Link href="/login" className="text-sm font-medium text-gray-600 px-4 py-2 rounded-lg hover:bg-emerald-50 hover:text-emerald-700 transition-colors">
                Sign In
              </Link>
              <Link href="/signup" className="text-sm font-semibold bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700 transition-colors">
                Start Free Trial
              </Link>
            </div>

            {/* Mobile Menu Button */}
            <button
              className="md:hidden p-2 rounded-lg hover:bg-gray-100 transition-colors"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>

          {/* Mobile Navigation */}
          {mobileMenuOpen && (
            <div className="md:hidden border-t border-gray-200 bg-white">
              <nav className="flex flex-col space-y-4 p-4">
                <a href="#features" className="text-sm font-medium text-gray-500 hover:text-emerald-600 transition-colors">Features</a>
                <a href="#benefits" className="text-sm font-medium text-gray-500 hover:text-emerald-600 transition-colors">Benefits</a>
                <a href="#pricing" className="text-sm font-medium text-gray-500 hover:text-emerald-600 transition-colors">Pricing</a>
                <a href="#contact" className="text-sm font-medium text-gray-500 hover:text-emerald-600 transition-colors">Contact</a>
                <div className="flex flex-col space-y-2 pt-4 border-t border-gray-200">
                  <Link href="/login" className="text-sm font-medium text-center py-2 rounded-lg hover:bg-gray-100 transition-colors">Sign In</Link>
                  <Link href="/signup" className="text-sm font-semibold text-center bg-emerald-600 text-white py-2 rounded-lg hover:bg-emerald-700 transition-colors">Start Free Trial</Link>
                </div>
              </nav>
            </div>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative py-20 lg:py-32 bg-gradient-to-br from-white via-emerald-50 to-white overflow-hidden">
        <div className="container">
          <div className="max-w-4xl mx-auto text-center">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-emerald-100 text-emerald-700 border border-emerald-200 mb-6">
              Next-Generation HRMS
            </span>
            <h1 className="text-4xl lg:text-6xl font-bold text-gray-900 mb-6 font-serif">
              Transform Your HR Operations with <span className="text-emerald-600">WorkSyncPro</span>
            </h1>
            <p className="text-xl text-gray-500 mb-8 max-w-2xl mx-auto">
              Comprehensive Human Resource Management System built for modern businesses. Streamline employee
              management, attendance tracking, payroll, and team collaboration in one powerful platform.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/signup" className="inline-flex items-center justify-center gap-2 text-lg px-8 py-3 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 transition-colors">
                Start Free Trial
                <ArrowRight className="h-5 w-5" />
              </Link>
              <Link href="/contact" className="inline-flex items-center justify-center text-lg px-8 py-3 border border-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300 transition-colors">
                Schedule Demo
              </Link>
            </div>
            <p className="text-sm text-gray-400 mt-4">No credit card required · 14-day free trial · Setup in minutes</p>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 bg-white">
        <div className="container">
          <div className="text-center mb-16">
            <h2 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-4 font-serif">
              Everything You Need for HR Excellence
            </h2>
            <p className="text-xl text-gray-500 max-w-2xl mx-auto">
              Powerful features designed to streamline your HR processes and boost team productivity.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <div
                key={index}
                className="group bg-white border border-gray-200 rounded-xl p-6 shadow-sm hover:shadow-lg hover:shadow-emerald-100 hover:border-emerald-200 transition-all duration-300"
              >
                <div className="w-12 h-12 rounded-lg bg-emerald-50 flex items-center justify-center mb-4 group-hover:bg-emerald-100 transition-colors group-hover:scale-110 duration-300">
                  <feature.icon className="h-6 w-6 text-emerald-600" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">{feature.title}</h3>
                <p className="text-gray-500 text-sm">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section id="benefits" className="py-20 bg-gray-50">
        <div className="container">
          <div className="text-center mb-16">
            <h2 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-4 font-serif">Why Choose WorkSyncPro?</h2>
            <p className="text-xl text-gray-500 max-w-2xl mx-auto">
              Built with cutting-edge technology and designed for the modern workplace.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {benefits.map((benefit, index) => (
              <div key={index} className="text-center">
                <div className="w-16 h-16 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-6">
                  <benefit.icon className="h-8 w-8 text-emerald-600" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-4">{benefit.title}</h3>
                <p className="text-gray-500">{benefit.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20 bg-white">
        <div className="container">
          <div className="text-center mb-16">
            <h2 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-4 font-serif">
              Simple, Transparent Pricing
            </h2>
            <p className="text-xl text-gray-500 max-w-2xl mx-auto">
              Choose the perfect plan for your organization. All plans include our core features with no hidden fees.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
            {pricingPlans.map((plan, index) => (
              <div
                key={index}
                className={`relative rounded-xl border p-8 transition-all duration-300 hover:shadow-lg hover:shadow-emerald-100 ${
                  plan.popular ? "border-emerald-600 shadow-lg scale-105" : "border-gray-200 shadow-sm"
                }`}
              >
                {plan.popular && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-emerald-600 text-white text-xs font-semibold px-3 py-1 rounded-full">
                    Most Popular
                  </span>
                )}
                <div className="text-center mb-6">
                  <h3 className="text-2xl font-bold text-gray-900 font-serif">{plan.name}</h3>
                  <div className="mt-4">
                    <span className="text-4xl font-bold text-emerald-600">{plan.price}</span>
                    <span className="text-gray-500 ml-1">/{plan.period}</span>
                  </div>
                  <p className="text-gray-500 text-sm mt-2">{plan.description}</p>
                </div>
                <ul className="space-y-3 mb-8">
                  {plan.features.map((feature, fi) => (
                    <li key={fi} className="flex items-center gap-3">
                      <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span className="text-sm text-gray-500">{feature}</span>
                    </li>
                  ))}
                </ul>
                {plan.name === "Enterprise" ? (
                  <Link
                    href="/contact"
                    className="block w-full text-center py-2.5 rounded-lg font-semibold border border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors"
                  >
                    Contact Sales
                  </Link>
                ) : (
                  <Link
                    href="/signup"
                    className={`block w-full text-center py-2.5 rounded-lg font-semibold transition-colors ${
                      plan.popular
                        ? "bg-emerald-600 text-white hover:bg-emerald-700"
                        : "border border-gray-300 text-gray-700 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300"
                    }`}
                  >
                    Start Free Trial
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-20 bg-gray-50">
        <div className="container">
          <div className="text-center mb-16">
            <h2 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-4 font-serif">Get in Touch</h2>
            <p className="text-xl text-gray-500 max-w-2xl mx-auto">
              Ready to transform your HR operations? Our team is here to help you get started.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 max-w-4xl mx-auto">
            <div>
              <h3 className="text-2xl font-semibold text-gray-900 mb-6">Contact Information</h3>
              <div className="space-y-6">
                {[
                  { icon: Mail, label: "Email", value: "hello@worksyncpro.com" },
                  { icon: Phone, label: "Phone", value: "+1 (555) 123-4567" },
                  { icon: MapPin, label: "Address", value: "123 Business Ave, Suite 100\nSan Francisco, CA 94105" },
                ].map(({ icon: Icon, label, value }) => (
                  <div key={label} className="flex items-center space-x-4">
                    <div className="w-12 h-12 rounded-lg bg-emerald-50 flex items-center justify-center shrink-0">
                      <Icon className="h-6 w-6 text-emerald-600" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{label}</p>
                      <p className="text-gray-500 whitespace-pre-line">{value}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-1">Send us a message</h3>
              <p className="text-sm text-gray-500 mb-6">We&apos;ll get back to you within 24 hours</p>
              <form className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">First Name</label>
                    <input type="text" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Last Name</label>
                    <input type="text" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                  <input type="email" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Company</label>
                  <input type="text" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
                  <textarea rows={4} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none" />
                </div>
                <button type="submit" className="w-full bg-emerald-600 text-white py-2.5 rounded-lg font-semibold hover:bg-emerald-700 transition-colors">
                  Send Message
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-emerald-600 text-white">
        <div className="container">
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="text-3xl lg:text-4xl font-bold mb-6 font-serif">Ready to Transform Your HR Operations?</h2>
            <p className="text-xl mb-8 opacity-90">
              Join thousands of companies already using WorkSyncPro to streamline their HR processes.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/signup" className="inline-flex items-center justify-center gap-2 text-lg px-8 py-3 bg-white text-emerald-600 rounded-lg font-semibold hover:bg-emerald-50 transition-colors">
                Start Free Trial
                <ArrowRight className="h-5 w-5" />
              </Link>
              <Link href="/contact" className="inline-flex items-center justify-center text-lg px-8 py-3 border border-white text-white rounded-lg font-semibold hover:bg-emerald-700 bg-transparent transition-colors">
                Contact Sales
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-gray-400 py-16">
        <div className="container">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="md:col-span-2">
              <span className="text-xl font-bold text-white font-serif">WorkSyncPro</span>
              <p className="text-sm mt-4 max-w-md">
                The most comprehensive HRMS solution for modern businesses. Streamline your HR operations with our
                powerful, intuitive platform.
              </p>
            </div>

            <div>
              <h3 className="text-white font-semibold mb-4">Product</h3>
              <ul className="space-y-2 text-sm">
                <li><a href="#features" className="hover:text-emerald-400 transition-colors">Features</a></li>
                <li><a href="#pricing" className="hover:text-emerald-400 transition-colors">Pricing</a></li>
                <li><Link href="/about" className="hover:text-emerald-400 transition-colors">About</Link></li>
                <li><Link href="/contact" className="hover:text-emerald-400 transition-colors">Contact</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-white font-semibold mb-4">Legal</h3>
              <ul className="space-y-2 text-sm">
                <li><Link href="/privacy" className="hover:text-emerald-400 transition-colors">Privacy Policy</Link></li>
                <li><Link href="/terms" className="hover:text-emerald-400 transition-colors">Terms of Service</Link></li>
              </ul>
            </div>
          </div>

          <div className="border-t border-gray-800 mt-12 pt-8 text-center text-sm">
            &copy; {new Date().getFullYear()} WorkSyncPro. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  )
}
