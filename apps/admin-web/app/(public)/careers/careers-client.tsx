"use client"

import type { PublishedCmsPage } from '@/lib/cms-public'

import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useState, useEffect, useMemo } from "react"
import { api, PublicJob } from "@/lib/api"
import {
  Search,
  MapPin,
  Briefcase,
  Clock,
  ChevronRight,
  Globe,
  Building,
  ArrowRight
} from "lucide-react"
import Link from "next/link"

export default function CareersPage({ page: cms }: { page: PublishedCmsPage }) {
  const openingsCopy = cms?.content.sections.find((section) => section.id === 'career-openings')
  const emptyCopy = cms?.content.sections.find((section) => section.id === 'career-empty')
  const careersCta = cms?.content.sections.find((section) => section.id === 'career-cta')
  const careersUi = cms?.content.sections.find((section) => section.id === 'career-ui-copy')
  const copy = (key: string) => careersUi?.items?.find((item) => item.id === key)?.body ?? ''
  const [jobs, setJobs] = useState<PublicJob[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const debouncedSearch = useDebouncedValue(searchTerm);
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function fetchJobs() {
      try {
        const data = await api.getPublicJobs()
        setJobs(data || [])
      } catch {
        setError(copy('jobsErrorMessage'))
      } finally {
        setLoading(false)
      }
    }

    fetchJobs()
  }, [])

  const filteredJobs = useMemo(() => jobs.filter(job =>
    job.title.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
    job.department.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
    job.location.toLowerCase().includes(debouncedSearch.toLowerCase())
  ), [jobs, debouncedSearch])

  const getTypeLabel = (type: string) => copy(`jobType_${type}`)

  return (
    <main style={{ minHeight: "100vh", background: "var(--background)" }}>
      {/* Hero Section */}
      <section style={{
        paddingTop: "10rem",
        paddingBottom: "6rem",
        background: "linear-gradient(to bottom, color-mix(in srgb, var(--primary) 5%, transparent), var(--background))"
      }}>
        <div className="container mx-auto px-4 text-center">
          <div style={{
            display: "inline-flex",
            padding: "0.5rem 1rem",
            background: "var(--primary-glow)",
            color: "var(--primary)",
            borderRadius: "99px",
            fontSize: "0.75rem",
            fontWeight: 700,
            letterSpacing: "0.05em",
            textTransform: "uppercase",
            marginBottom: "1.5rem"
          }}>
            {openingsCopy?.eyebrow || ''}
          </div>
          <h1 className="font-serif font-bold text-4xl md:text-6xl mb-6" style={{ color: "var(--text-primary)" }}>
            {cms?.content.hero.heading || ''}
          </h1>
          <p className="text-xl max-w-2xl mx-auto mb-10" style={{ color: "var(--text-muted)", lineHeight: 1.6 }}>
            {cms?.content.hero.description || ''}
          </p>

          <div className="relative max-w-xl mx-auto">
            <Search
              className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5"
              style={{ color: "var(--text-muted)" }}
            />
            <input
              placeholder={copy('searchPlaceholder')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: "100%",
                height: "3.5rem",
                paddingLeft: "3rem",
                paddingRight: "1.5rem",
                borderRadius: "1rem",
                border: "1px solid var(--border)",
                background: "var(--background)",
                fontSize: "1rem",
                outline: "none",
                boxShadow: "0 4px 20px rgba(0,0,0,0.05)"
              }}
              className="focus:ring-2 focus:ring-primary/20 transition-all"
            />
          </div>
        </div>
      </section>

      {/* Jobs List */}
      <section style={{ paddingBottom: "8rem" }}>
        <div className="container mx-auto px-4 max-w-4xl">
          {loading ? (
            <p className="text-center py-10" aria-live="polite" style={{ color: "var(--text-muted)" }}>{copy('loadingLabel')}</p>
          ) : error ? (
            <div className="text-center py-20" style={{ border: "1px dashed var(--border)", borderRadius: "1.5rem" }}>
              <p className="text-lg mb-4" style={{ color: "var(--text-primary)" }}>{error}</p>
              <button
                onClick={() => window.location.reload()}
                className="btn-primary"
                style={{ padding: "0.625rem 1.5rem" }}
              >
                {copy('errorRetryLabel')}
              </button>
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className="text-center py-20" style={{ border: "1px dashed var(--border)", borderRadius: "1.5rem" }}>
              <Briefcase className="h-12 w-12 mx-auto mb-4 opacity-20" style={{ color: "var(--text-primary)" }} />
              <h3 className="text-xl font-bold mb-2" style={{ color: "var(--text-primary)" }}>{emptyCopy?.title || ''}</h3>
              <p style={{ color: "var(--text-muted)" }}>
                {debouncedSearch ? copy('noSearchResults').replace('{query}', debouncedSearch) : emptyCopy?.body || copy('emptyBody')}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-6 px-2">
                <h2 className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>
                  {copy('positionCountLabel').replace('{count}', String(filteredJobs.length))}
                </h2>
              </div>

              {filteredJobs.map((job) => (
                <Link key={job.id} href={`/careers/${job.id}`} style={{ textDecoration: "none" }}>
                  <div
                    className="group"
                    style={{
                      padding: "1.5rem",
                      background: "var(--background)",
                      border: "1px solid var(--border)",
                      borderRadius: "1.25rem",
                      transition: "all 0.3s var(--ease-spring)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "1rem",
                      cursor: "pointer",
                      position: "relative"
                    }}
                    onMouseEnter={e => {
                      e.currentTarget.style.borderColor = "var(--primary)"
                      e.currentTarget.style.transform = "translateY(-2px)"
                      e.currentTarget.style.boxShadow = "0 12px 24px -8px rgba(0,0,0,0.08)"
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.borderColor = "var(--border)"
                      e.currentTarget.style.transform = ""
                      e.currentTarget.style.boxShadow = ""
                    }}
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center gap-3 flex-wrap">
                          <h3 className="font-bold text-xl transition-colors" style={{ color: "var(--text-primary)" }}>
                            {job.title}
                          </h3>
                          {job.isRemote && (
                            <span style={{
                              padding: "0.25rem 0.625rem",
                              background: "color-mix(in srgb, var(--primary) 10%, transparent)",
                              color: "var(--primary)",
                              borderRadius: "0.5rem",
                              fontSize: "0.7rem",
                              fontWeight: 700
                            }}>
                              {copy('remoteLabel')}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-y-2 gap-x-5 text-sm" style={{ color: "var(--text-muted)" }}>
                          <div className="flex items-center gap-1.5">
                            <Building className="h-3.5 w-3.5 opacity-70" />
                            {job.department}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 opacity-70" />
                            {job.location || copy('remoteLocationLabel')}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 opacity-70" />
                            {getTypeLabel(job.type)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center shrink-0">
                        <div
                          className="group-hover:translate-x-1 transition-transform"
                          style={{
                            color: "var(--primary)",
                            fontWeight: 700,
                            fontSize: "0.875rem",
                            display: "flex",
                            alignItems: "center",
                            gap: "0.25rem"
                          }}
                        >
                          {copy('viewDetailsLabel')}
                          <ArrowRight size={16} />
                        </div>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* CTA */}
      <section style={{ paddingBottom: "10rem" }}>
        <div className="container mx-auto px-4 max-w-4xl">
          <div style={{
            background: "var(--text-primary)",
            borderRadius: "2rem",
            padding: "4rem 2rem",
            textAlign: "center",
            color: "var(--background)",
            position: "relative",
            overflow: "hidden"
          }}>
            <div style={{
              position: "absolute",
              top: "-50%",
              left: "-50%",
              width: "200%",
              height: "200%",
              background: "radial-gradient(circle at center, color-mix(in srgb, var(--primary) 15%, transparent) 0%, transparent 70%)",
              pointerEvents: "none"
            }}></div>

            <h2 className="font-serif font-bold text-3xl md:text-4xl mb-4 relative z-10">{careersCta?.title || ''}</h2>
            <p className="text-lg opacity-80 mb-8 max-w-xl mx-auto relative z-10">
              {careersCta?.body ?? ''}
            </p>
            {careersCta?.ctaHref && careersCta.ctaLabel && <Link
              href={careersCta.ctaHref}
              className="btn-primary relative z-10"
              style={{ background: "var(--background)", color: "var(--text-primary)", padding: "0.875rem 2.5rem" }}
            >
              {careersCta.ctaLabel}
            </Link>}
          </div>
        </div>
      </section>
    </main>
  )
}
