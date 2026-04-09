import Link from "next/link"
import { Users, Target, Heart, Award } from "lucide-react"

export default function AboutPage() {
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
            <Link href="/about" className="text-sm text-gray-900 font-medium hover:text-emerald-600 transition-colors">About</Link>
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
            Our Story
          </span>
          <h1 className="font-serif font-bold text-4xl md:text-5xl mb-6 text-gray-900">Revolutionizing HR Management</h1>
          <p className="text-xl text-gray-500 mb-8 leading-relaxed">
            We believe that great companies are built by empowering their people. WorkSyncPro was created to simplify HR
            operations and help organizations focus on what matters most — their team.
          </p>
        </div>
      </section>

      {/* Mission & Vision */}
      <section className="py-12 px-4">
        <div className="container max-w-6xl mx-auto">
          <div className="grid md:grid-cols-2 gap-12">
            <div className="rounded-xl border border-gray-200 bg-white shadow-sm p-6 text-center">
              <div className="h-16 w-16 rounded-xl bg-emerald-50 flex items-center justify-center mx-auto mb-4">
                <Target className="h-8 w-8 text-emerald-600" />
              </div>
              <h2 className="font-serif text-2xl font-semibold text-gray-900 mb-4">Our Mission</h2>
              <p className="text-gray-500 leading-relaxed">
                To democratize HR technology by providing powerful, intuitive tools that make workforce management
                accessible to organizations of all sizes. We strive to eliminate administrative burden and enable HR
                professionals to focus on strategic initiatives that drive business growth.
              </p>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white shadow-sm p-6 text-center">
              <div className="h-16 w-16 rounded-xl bg-emerald-50 flex items-center justify-center mx-auto mb-4">
                <Heart className="h-8 w-8 text-emerald-600" />
              </div>
              <h2 className="font-serif text-2xl font-semibold text-gray-900 mb-4">Our Vision</h2>
              <p className="text-gray-500 leading-relaxed">
                To become the world&apos;s most trusted HR platform, where every employee feels valued, every manager is
                empowered, and every organization can achieve its full potential through effective people management
                and seamless collaboration.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Company Story */}
      <section className="py-20 px-4 bg-gray-50">
        <div className="container max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="font-serif font-bold text-3xl mb-4 text-gray-900">Our Journey</h2>
            <p className="text-gray-500 text-lg">From startup to industry leader</p>
          </div>

          <div className="space-y-12">
            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div>
                <h3 className="font-serif font-bold text-xl mb-4 text-gray-900">The Beginning (2020)</h3>
                <p className="text-gray-500 leading-relaxed">
                  WorkSyncPro was founded by a team of HR professionals and software engineers who experienced firsthand
                  the challenges of managing workforce operations with outdated tools. We saw an opportunity to create
                  something better — a platform that combines powerful functionality with intuitive design.
                </p>
              </div>
              <div className="bg-emerald-50 rounded-lg h-48 flex items-center justify-center">
                <span className="text-emerald-400 text-sm">Company Founding</span>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div className="md:order-2">
                <h3 className="font-serif font-bold text-xl mb-4 text-gray-900">Growth & Innovation (2021–2023)</h3>
                <p className="text-gray-500 leading-relaxed">
                  Through continuous feedback from our growing customer base, we expanded our platform to include
                  advanced project management, job listing management, and analytics. Our commitment to user-centric design
                  helped us serve over 10,000 organizations worldwide.
                </p>
              </div>
              <div className="md:order-1 bg-emerald-50 rounded-lg h-48 flex items-center justify-center">
                <span className="text-emerald-400 text-sm">Platform Growth</span>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div>
                <h3 className="font-serif font-bold text-xl mb-4 text-gray-900">The Future (2024 & Beyond)</h3>
                <p className="text-gray-500 leading-relaxed">
                  Today, WorkSyncPro continues to evolve with cutting-edge features like AI-powered insights, predictive
                  analytics, and seamless integrations. We&apos;re building the future of work, one feature at a time, always
                  with our users&apos; success at the center of everything we do.
                </p>
              </div>
              <div className="bg-emerald-50 rounded-lg h-48 flex items-center justify-center">
                <span className="text-emerald-400 text-sm">Future Innovation</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="py-20 px-4">
        <div className="container max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="font-serif font-bold text-3xl mb-4 text-gray-900">Our Values</h2>
            <p className="text-gray-500 text-lg">The principles that guide everything we do</p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              { icon: Users, title: "People First", desc: "We prioritize human connections and believe that technology should enhance, not replace, meaningful workplace relationships." },
              { icon: Target, title: "Innovation", desc: "We continuously push boundaries to deliver cutting-edge solutions that solve real-world HR challenges." },
              { icon: Heart, title: "Integrity", desc: "We operate with transparency, honesty, and ethical practices in all our business relationships." },
              { icon: Award, title: "Excellence", desc: "We strive for excellence in every aspect of our platform, from user experience to customer support." },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="rounded-xl border border-gray-200 bg-white shadow-sm text-center p-6">
                <div className="h-12 w-12 rounded-lg bg-emerald-50 flex items-center justify-center mx-auto mb-4">
                  <Icon className="h-6 w-6 text-emerald-600" />
                </div>
                <h3 className="font-serif font-semibold text-gray-900 mb-2">{title}</h3>
                <p className="text-sm text-gray-500">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 bg-emerald-600 text-white">
        <div className="container max-w-4xl mx-auto text-center">
          <h2 className="font-serif font-bold text-3xl md:text-4xl mb-6">Join Our Mission</h2>
          <p className="text-xl mb-8 opacity-90">
            Be part of the future of HR management. Start your journey with WorkSyncPro today.
          </p>
          <Link href="/signup" className="inline-flex items-center justify-center text-lg px-8 py-3 bg-white text-emerald-600 rounded-lg font-semibold hover:bg-emerald-50 transition-colors">
            Get Started Now
          </Link>
        </div>
      </section>
    </div>
  )
}
