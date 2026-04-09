"use client"

import Link from "next/link"
import { Mail, Phone, MapPin, Clock } from "lucide-react"

export default function ContactPage() {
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
            <Link href="/features" className="text-sm text-gray-500 hover:text-emerald-600 transition-colors">Features</Link>
            <Link href="/pricing" className="text-sm text-gray-500 hover:text-emerald-600 transition-colors">Pricing</Link>
            <Link href="/about" className="text-sm text-gray-500 hover:text-emerald-600 transition-colors">About</Link>
            <Link href="/contact" className="text-sm text-gray-900 font-medium hover:text-emerald-600 transition-colors">Contact</Link>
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
            Get In Touch
          </span>
          <h1 className="font-serif font-bold text-4xl md:text-5xl mb-6 text-gray-900">Contact Our Team</h1>
          <p className="text-xl text-gray-500 mb-8 leading-relaxed">
            Have questions about WorkSyncPro? We&apos;re here to help. Reach out to our team and we&apos;ll get back to you within 24 hours.
          </p>
        </div>
      </section>

      {/* Contact Form & Info */}
      <section className="py-12 px-4">
        <div className="container max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12">

            {/* Contact Form */}
            <div className="rounded-xl border border-gray-200 bg-white shadow-sm p-6">
              <h2 className="font-serif text-2xl font-semibold text-gray-900 mb-1">Send us a message</h2>
              <p className="text-sm text-gray-500 mb-6">Fill out the form below and we&apos;ll get back to you soon.</p>
              <form className="space-y-6">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">First Name</label>
                    <input type="text" placeholder="John" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Last Name</label>
                    <input type="text" placeholder="Doe" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                  <input type="email" placeholder="john@company.com" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Company (Optional)</label>
                  <input type="text" placeholder="Your Company Name" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Subject</label>
                  <input type="text" placeholder="How can we help you?" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
                  <textarea placeholder="Tell us more about your inquiry..." rows={4} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none" />
                </div>
                <button type="submit" className="w-full bg-emerald-600 text-white py-2.5 rounded-lg font-semibold hover:bg-emerald-700 transition-colors">
                  Send Message
                </button>
              </form>
            </div>

            {/* Contact Information */}
            <div className="space-y-8">
              <div>
                <h2 className="font-serif font-bold text-2xl mb-6 text-gray-900">Get in touch</h2>
                <p className="text-gray-500 leading-relaxed mb-8">
                  We&apos;re here to help you succeed with WorkSyncPro. Whether you have questions about features, need
                  technical support, or want to discuss enterprise solutions, our team is ready to assist.
                </p>
              </div>

              <div className="space-y-4">
                {[
                  { icon: Mail, title: "Email", value: "support@worksyncpro.com" },
                  { icon: Phone, title: "Phone", value: "+1 (555) 123-4567" },
                  { icon: MapPin, title: "Office", value: "123 Business Ave, Suite 100\nSan Francisco, CA 94105" },
                  { icon: Clock, title: "Business Hours", value: "Monday – Friday: 9:00 AM – 6:00 PM PST\nWeekend: Emergency support only" },
                ].map(({ icon: Icon, title, value }) => (
                  <div key={title} className="rounded-xl border border-gray-200 bg-white shadow-sm p-6 flex items-center space-x-4">
                    <div className="h-12 w-12 rounded-lg bg-emerald-50 flex items-center justify-center shrink-0">
                      <Icon className="h-6 w-6 text-emerald-600" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900">{title}</h3>
                      <p className="text-gray-500 text-sm whitespace-pre-line">{value}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-6">
                <h3 className="font-semibold text-gray-900 mb-2">Enterprise Sales</h3>
                <p className="text-gray-500 text-sm mb-4">
                  Looking for a custom solution for your large organization? Our enterprise team can help.
                </p>
                <Link href="/contact?plan=enterprise" className="inline-flex items-center justify-center px-4 py-2 rounded-lg text-sm font-semibold border border-emerald-300 text-emerald-700 hover:bg-emerald-100 transition-colors">
                  Contact Enterprise Sales
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-20 px-4 bg-gray-50">
        <div className="container max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="font-serif font-bold text-3xl mb-4 text-gray-900">Frequently Asked Questions</h2>
            <p className="text-gray-500 text-lg">Quick answers to common questions</p>
          </div>

          <div className="space-y-6">
            {[
              { q: "How quickly can I get started?", a: "You can sign up and start using WorkSyncPro immediately. Our setup wizard will guide you through the initial configuration in under 10 minutes." },
              { q: "Do you offer training and onboarding?", a: "Yes! We provide comprehensive onboarding for all new customers, including training sessions, resource materials, and ongoing support to ensure your success." },
              { q: "Can I migrate data from my current HR system?", a: "Absolutely. Our team can help you migrate data from most popular HR systems. We provide migration tools and dedicated support to ensure a smooth transition." },
              { q: "What kind of support do you provide?", a: "We offer multiple support channels including email, phone, and live chat. Enterprise customers get priority support with dedicated account managers and 24/7 availability." },
            ].map(({ q, a }) => (
              <div key={q} className="rounded-xl border border-gray-200 bg-white shadow-sm p-6">
                <h3 className="text-base font-semibold text-gray-900 mb-2">{q}</h3>
                <p className="text-sm text-gray-500">{a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
