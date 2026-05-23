"use client"

import { useState, useEffect } from "react"
import { apiClient, PublicJob } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { 
  Search, 
  MapPin, 
  Briefcase, 
  Clock, 
  ChevronRight,
  Globe,
  Building2
} from "lucide-react"
import Link from "next/link"
import { ListPageSkeleton } from "@/components/ui/skeletons"

export default function CareersPage() {
  const [jobs, setJobs] = useState<PublicJob[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function fetchJobs() {
      try {
        const response = await apiClient.getPublicJobs()
        if (response.success && response.data) {
          setJobs(response.data)
        } else {
          setError(response.message || "Failed to load jobs")
        }
      } catch (err) {
        setError("An error occurred while fetching jobs")
      } finally {
        setLoading(false)
      }
    }

    fetchJobs()
  }, [])

  const filteredJobs = jobs.filter(job => 
    job.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    job.department.toLowerCase().includes(searchTerm.toLowerCase()) ||
    job.location.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const getTypeLabel = (type: string) => {
    return type.replace('_', ' ').toLowerCase().replace(/\b\w/g, l => l.toUpperCase())
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <PublicHeader />
        <div className="container py-12">
          <ListPageSkeleton statCount={0} rows={5} cols={1} />
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader />

      {/* Hero Section */}
      <section className="bg-muted/30 py-20 px-4">
        <div className="container max-w-4xl mx-auto text-center">
          <h1 className="font-serif font-bold text-4xl md:text-5xl mb-6 text-foreground">Join Our Team</h1>
          <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
            Help us build the future of HR management. We're looking for passionate individuals to join our mission.
          </p>
          
          <div className="relative max-w-xl mx-auto">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-5 w-5" />
            <Input
              placeholder="Search by role, department, or location..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 h-12 text-lg shadow-sm"
            />
          </div>
        </div>
      </section>

      {/* Jobs List */}
      <section className="py-16 px-4">
        <div className="container max-w-5xl mx-auto">
          {error ? (
            <div className="text-center py-12">
              <p className="text-destructive text-lg">{error}</p>
              <Button variant="outline" className="mt-4" onClick={() => window.location.reload()}>
                Try Again
              </Button>
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className="text-center py-12">
              <Briefcase className="h-16 w-16 text-muted-foreground mx-auto mb-4 opacity-20" />
              <h3 className="text-2xl font-semibold mb-2 text-foreground">No open positions found</h3>
              <p className="text-muted-foreground">
                {searchTerm ? `No results for "${searchTerm}". Try a different search term.` : "Check back later for new opportunities!"}
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-2xl font-bold text-foreground">{filteredJobs.length} Open Positions</h2>
                <div className="text-sm text-muted-foreground">
                  Showing all published jobs
                </div>
              </div>

              <div className="grid gap-4">
                {filteredJobs.map((job) => (
                  <Link key={job.id} href={`/careers/${job.id}`}>
                    <Card className="hover:border-primary/50 transition-all cursor-pointer group border-muted/60 shadow-sm overflow-hidden">
                      <CardContent className="p-0">
                        <div className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="space-y-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-bold text-xl group-hover:text-primary transition-colors text-foreground">
                                {job.title}
                              </h3>
                              {job.isRemote && (
                                <Badge variant="secondary" className="bg-blue-50 text-blue-700 hover:bg-blue-100 border-blue-100">
                                  <Globe className="h-3 w-3 mr-1" />
                                  Remote
                                </Badge>
                              )}
                            </div>
                            
                            <div className="flex flex-wrap items-center gap-y-2 gap-x-4 text-sm text-muted-foreground">
                              <div className="flex items-center">
                                <Building2 className="h-4 w-4 mr-1.5 opacity-70" />
                                {job.department}
                              </div>
                              <div className="flex items-center">
                                <MapPin className="h-4 w-4 mr-1.5 opacity-70" />
                                {job.location || "Remote"}
                              </div>
                              <div className="flex items-center">
                                <Clock className="h-4 w-4 mr-1.5 opacity-70" />
                                {getTypeLabel(job.type)}
                              </div>
                            </div>
                          </div>
                          
                          <div className="flex items-center shrink-0">
                            <Button variant="ghost" className="group-hover:translate-x-1 transition-transform p-0 hover:bg-transparent text-primary font-semibold">
                              View Details
                              <ChevronRight className="ml-1 h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-12 bg-muted/20">
        <div className="container max-w-5xl mx-auto px-4 text-center">
          <p className="text-muted-foreground">
            © {new Date().getFullYear()} WorkSyncPro. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  )
}

function PublicHeader() {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center justify-between">
        <div className="flex items-center">
          <Link href="/">
            <img 
              src="/logo.png" 
              alt="WorkSyncPro" 
              className="h-8 w-auto"
            />
          </Link>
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
          <Link href="/about" className="text-muted-foreground hover:text-primary transition-colors">
            About
          </Link>
          <Link href="/careers" className="text-foreground font-medium transition-colors">
            Careers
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
  )
}
