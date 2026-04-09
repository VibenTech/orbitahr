import Link from "next/link"
import { Check, X } from "lucide-react"

export default function PricingPage() {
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
            <Link href="/pricing" className="text-sm text-gray-900 font-medium hover:text-emerald-600 transition-colors">Pricing</Link>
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
          <h1 className="font-serif font-bold text-4xl md:text-5xl mb-6 text-gray-900">Simple, Transparent Pricing</h1>
          <p className="text-xl text-gray-500 mb-8 leading-relaxed">
            Choose the perfect plan for your organization. All plans include core HR features with no hidden fees.
          </p>
        </div>
      </section>

      {/* Pricing Cards */}
      <section className="py-12 px-4">
        <div className="container max-w-6xl mx-auto">
          <div className="grid md:grid-cols-3 gap-8">

            {/* Starter Plan */}
            <div className="relative rounded-xl border border-gray-200 bg-white shadow-sm p-8">
              <div className="text-center pb-8">
                <h3 className="font-serif text-2xl font-bold text-gray-900 mb-2">Starter</h3>
                <p className="text-gray-500 text-base">Perfect for small teams getting started</p>
                <div className="mt-6">
                  <span className="text-4xl font-bold text-emerald-600">$9</span>
                  <span className="text-gray-500">/user/month</span>
                </div>
                <p className="text-sm text-gray-400 mt-2">Billed annually ($12 monthly)</p>
              </div>
              <div className="space-y-3 mb-8">
                {[
                  [true, "Up to 25 employees"],
                  [true, "Employee management"],
                  [true, "Basic attendance tracking"],
                  [true, "Simple payroll processing"],
                  [true, "Email support"],
                  [false, "Project management"],
                  [false, "Advanced reporting"],
                ].map(([included, label], i) => (
                  <div key={i} className="flex items-center gap-3">
                    {included ? (
                      <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : (
                      <X className="h-4 w-4 text-gray-300 shrink-0" />
                    )}
                    <span className={`text-sm ${included ? "text-gray-700" : "text-gray-400"}`}>{label as string}</span>
                  </div>
                ))}
              </div>
              <Link href="/signup?plan=starter" className="block w-full text-center py-2.5 rounded-lg font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors">
                Get Started
              </Link>
            </div>

            {/* Professional Plan */}
            <div className="relative rounded-xl border border-emerald-600 bg-white shadow-lg p-8 scale-105">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                <span className="bg-emerald-600 text-white text-xs font-semibold px-3 py-1 rounded-full">Most Popular</span>
              </div>
              <div className="text-center pb-8">
                <h3 className="font-serif text-2xl font-bold text-gray-900 mb-2">Professional</h3>
                <p className="text-gray-500 text-base">Ideal for growing companies</p>
                <div className="mt-6">
                  <span className="text-4xl font-bold text-emerald-600">$19</span>
                  <span className="text-gray-500">/user/month</span>
                </div>
                <p className="text-sm text-gray-400 mt-2">Billed annually ($24 monthly)</p>
              </div>
              <div className="space-y-3 mb-8">
                {[
                  "Up to 100 employees",
                  "All Starter features",
                  "Advanced attendance tracking",
                  "Full payroll management",
                  "Project management",
                  "Job management",
                  "Job listing management",
                  "Priority support",
                ].map((label) => (
                  <div key={label} className="flex items-center gap-3">
                    <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span className="text-sm text-gray-700">{label}</span>
                  </div>
                ))}
              </div>
              <Link href="/signup?plan=professional" className="block w-full text-center py-2.5 rounded-lg font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors">
                Get Started
              </Link>
            </div>

            {/* Enterprise Plan */}
            <div className="relative rounded-xl border border-gray-200 bg-white shadow-sm p-8">
              <div className="text-center pb-8">
                <h3 className="font-serif text-2xl font-bold text-gray-900 mb-2">Enterprise</h3>
                <p className="text-gray-500 text-base">For large organizations with custom needs</p>
                <div className="mt-6">
                  <span className="text-4xl font-bold text-emerald-600">Custom</span>
                </div>
                <p className="text-sm text-gray-400 mt-2">Contact us for pricing</p>
              </div>
              <div className="space-y-3 mb-8">
                {[
                  "Unlimited employees",
                  "All Professional features",
                  "Advanced analytics",
                  "Custom integrations",
                  "SSO & advanced security",
                  "Dedicated account manager",
                  "24/7 phone support",
                ].map((label) => (
                  <div key={label} className="flex items-center gap-3">
                    <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span className="text-sm text-gray-700">{label}</span>
                  </div>
                ))}
              </div>
              <Link href="/contact?plan=enterprise" className="block w-full text-center py-2.5 rounded-lg font-semibold border border-gray-300 text-gray-700 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300 transition-colors">
                Contact Sales
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-20 px-4 bg-gray-50">
        <div className="container max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="font-serif font-bold text-3xl mb-4 text-gray-900">Frequently Asked Questions</h2>
            <p className="text-gray-500 text-lg">Everything you need to know about our pricing</p>
          </div>

          <div className="space-y-6">
            {[
              { q: "Can I change plans anytime?", a: "Yes, you can upgrade or downgrade your plan at any time. Changes take effect immediately, and we'll prorate the billing accordingly." },
              { q: "Is there a free trial?", a: "We offer a 14-day free trial for all plans. No credit card required to get started." },
              { q: "What payment methods do you accept?", a: "We accept all major credit cards, PayPal, and bank transfers for Enterprise customers." },
            ].map(({ q, a }) => (
              <div key={q} className="rounded-xl border border-gray-200 bg-white shadow-sm p-6">
                <h3 className="text-base font-semibold text-gray-900 mb-2">{q}</h3>
                <p className="text-sm text-gray-500">{a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 bg-emerald-600 text-white">
        <div className="container max-w-4xl mx-auto text-center">
          <h2 className="font-serif font-bold text-3xl md:text-4xl mb-6">Ready to Get Started?</h2>
          <p className="text-xl mb-8 opacity-90">
            Join thousands of companies using WorkSyncPro to streamline their HR operations
          </p>
          <Link href="/signup" className="inline-flex items-center justify-center text-lg px-8 py-3 bg-white text-emerald-600 rounded-lg font-semibold hover:bg-emerald-50 transition-colors">
            Start Free Trial
          </Link>
        </div>
      </section>
    </div>
  )
}
