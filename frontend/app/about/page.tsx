import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Users, Target, Heart, Award } from "lucide-react"
import Link from "next/link"

export default function AboutPage() {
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
            <Link href="/features" className="text-muted-foreground hover:text-primary transition-colors">
              Features
            </Link>
            <Link href="/pricing" className="text-muted-foreground hover:text-primary transition-colors">
              Pricing
            </Link>
            <Link href="/about" className="text-foreground hover:text-primary transition-colors">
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
            Our Story
          </Badge>
          <h1 className="font-serif font-bold text-4xl md:text-5xl mb-6">Revolutionizing HR Management</h1>
          <p className="text-xl text-muted-foreground mb-8 leading-relaxed">
            We believe that great companies are built by empowering their people. WorkSyncPro was created to simplify HR
            operations and help organizations focus on what matters most - their team.
          </p>
        </div>
      </section>

      {/* Mission & Vision */}
      <section className="py-12 px-4">
        <div className="container max-w-6xl mx-auto">
          <div className="grid md:grid-cols-2 gap-12">
            <Card className="border-0 shadow-sm">
              <CardHeader className="text-center">
                <div className="h-16 w-16 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <Target className="h-8 w-8 text-primary" />
                </div>
                <CardTitle className="font-serif text-2xl">Our Mission</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-center leading-relaxed">
                  To democratize HR technology by providing powerful, intuitive tools that make workforce management
                  accessible to organizations of all sizes. We strive to eliminate administrative burden and enable HR
                  professionals to focus on strategic initiatives that drive business growth.
                </p>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-sm">
              <CardHeader className="text-center">
                <div className="h-16 w-16 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <Heart className="h-8 w-8 text-primary" />
                </div>
                <CardTitle className="font-serif text-2xl">Our Vision</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground text-center leading-relaxed">
                  To become the world's most trusted HR platform, where every employee feels valued, every manager is
                  empowered, and every organization can achieve its full potential through effective people management
                  and seamless collaboration.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Company Story */}
      <section className="py-20 px-4 bg-muted/30">
        <div className="container max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="font-serif font-bold text-3xl mb-4">Our Journey</h2>
            <p className="text-muted-foreground text-lg">From startup to industry leader</p>
          </div>

          <div className="space-y-12">
            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div>
                <h3 className="font-serif font-bold text-xl mb-4">The Beginning (2020)</h3>
                <p className="text-muted-foreground leading-relaxed">
                  WorkSyncPro was founded by a team of HR professionals and software engineers who experienced firsthand
                  the challenges of managing workforce operations with outdated tools. We saw an opportunity to create
                  something better - a platform that combines powerful functionality with intuitive design.
                </p>
              </div>
              <div className="relative">
                <img
                  src="/placeholder.svg?height=300&width=400&text=Company+Founding"
                  alt="Company founding"
                  className="rounded-lg shadow-md"
                />
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div className="md:order-2">
                <h3 className="font-serif font-bold text-xl mb-4">Growth & Innovation (2021-2023)</h3>
                <p className="text-muted-foreground leading-relaxed">
                  Through continuous feedback from our growing customer base, we expanded our platform to include
                  advanced project management, communication tools, and analytics. Our commitment to user-centric design
                  helped us serve over 10,000 organizations worldwide.
                </p>
              </div>
              <div className="md:order-1 relative">
                <img
                  src="/placeholder.svg?height=300&width=400&text=Platform+Growth"
                  alt="Platform growth"
                  className="rounded-lg shadow-md"
                />
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div>
                <h3 className="font-serif font-bold text-xl mb-4">The Future (2024 & Beyond)</h3>
                <p className="text-muted-foreground leading-relaxed">
                  Today, WorkSyncPro continues to evolve with cutting-edge features like AI-powered insights, predictive
                  analytics, and seamless integrations. We're building the future of work, one feature at a time, always
                  with our users' success at the center of everything we do.
                </p>
              </div>
              <div className="relative">
                <img
                  src="/placeholder.svg?height=300&width=400&text=Future+Innovation"
                  alt="Future innovation"
                  className="rounded-lg shadow-md"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="py-20 px-4">
        <div className="container max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="font-serif font-bold text-3xl mb-4">Our Values</h2>
            <p className="text-muted-foreground text-lg">The principles that guide everything we do</p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            <Card className="border-0 shadow-sm text-center">
              <CardHeader>
                <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <Users className="h-6 w-6 text-primary" />
                </div>
                <CardTitle className="font-serif">People First</CardTitle>
                <CardDescription>
                  We prioritize human connections and believe that technology should enhance, not replace, meaningful
                  workplace relationships.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="border-0 shadow-sm text-center">
              <CardHeader>
                <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <Target className="h-6 w-6 text-primary" />
                </div>
                <CardTitle className="font-serif">Innovation</CardTitle>
                <CardDescription>
                  We continuously push boundaries to deliver cutting-edge solutions that solve real-world HR challenges.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="border-0 shadow-sm text-center">
              <CardHeader>
                <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <Heart className="h-6 w-6 text-primary" />
                </div>
                <CardTitle className="font-serif">Integrity</CardTitle>
                <CardDescription>
                  We operate with transparency, honesty, and ethical practices in all our business relationships.
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="border-0 shadow-sm text-center">
              <CardHeader>
                <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <Award className="h-6 w-6 text-primary" />
                </div>
                <CardTitle className="font-serif">Excellence</CardTitle>
                <CardDescription>
                  We strive for excellence in every aspect of our platform, from user experience to customer support.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 bg-primary text-primary-foreground">
        <div className="container max-w-4xl mx-auto text-center">
          <h2 className="font-serif font-bold text-3xl md:text-4xl mb-6">Join Our Mission</h2>
          <p className="text-xl mb-8 opacity-90">
            Be part of the future of HR management. Start your journey with WorkSyncPro today.
          </p>
          <Button size="lg" variant="secondary" className="text-lg px-8" asChild>
            <Link href="/signup">Get Started Now</Link>
          </Button>
        </div>
      </section>
    </div>
  )
}
