"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowLeft, ArrowRight, Pause, Play, Star } from "lucide-react"

export function HomeTestimonialsCarousel({ items: cmsItems, eyebrow, heading, description, copy = {} }: { items?: { id: string; name: string; role: string; quote: string; portrait?: string; href?: string }[]; eyebrow?: string; heading?: string; description?: string; copy?: Record<string, string> }) {
  const testimonials = (cmsItems ?? []).map((item) => ({ name: item.name, role: item.role, quote: item.quote, portrait: item.portrait ?? '', href: item.href }))
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [inView, setInView] = useState(false)
  const [hasEntered, setHasEntered] = useState(false)
  const [introComplete, setIntroComplete] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const move = useCallback((step: number) => { if (testimonials.length) setActive((current) => (current + step + testimonials.length) % testimonials.length) }, [testimonials.length])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const observer = new IntersectionObserver(([entry]) => {
      setInView(entry.isIntersecting)
      if (entry.isIntersecting) setHasEntered(true)
    }, { threshold: 0.18 })
    observer.observe(stage)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!hasEntered || introComplete) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setIntroComplete(true)
      return
    }
    const timer = window.setTimeout(() => setIntroComplete(true), 2000)
    return () => window.clearTimeout(timer)
  }, [hasEntered, introComplete])

  useEffect(() => {
    if (!inView || !introComplete || paused || hovered || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let nextSlides: number | undefined
    const firstSlide = window.setTimeout(() => {
      move(1)
      nextSlides = window.setInterval(() => move(1), 6500)
    }, 1000)
    return () => {
      window.clearTimeout(firstSlide)
      if (nextSlides !== undefined) window.clearInterval(nextSlides)
    }
  }, [hovered, inView, introComplete, move, paused])

  if (!testimonials.length) return null

  return (
    <section className="home-testimonials-section" aria-labelledby="home-testimonials-heading">
      <div className={`container home-testimonials-panel${introComplete ? " home-testimonials-ready" : ""}`} onFocus={() => setHovered(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setHovered(false) }}>
        <header className={`home-reference-heading home-section-intro home-testimonial-heading${hasEntered ? " home-testimonial-heading-seen" : ""}`}>
          <p className="home-eyebrow">{eyebrow}</p>
          <h2 id="home-testimonials-heading">{heading}</h2>
          <p>{description}</p>
        </header>
        <div ref={stageRef} className={`home-testimonial-stage${hasEntered ? " home-testimonial-stage-seen" : ""}${introComplete ? " home-testimonial-stage-ready" : ""}`} aria-roledescription="carousel" aria-label={copy.testimonialsCarouselLabel}>
          <div className="home-testimonial-envelope-scene home-envelope-rear" aria-hidden="true">
            <svg viewBox="0 0 640 460" preserveAspectRatio="none">
              <path className="home-envelope-lining" d="M0 180 Q0 164 18 151 L298 8 Q320 -5 342 8 L622 151 Q640 164 640 180 V440 Q640 460 620 460 H20 Q0 460 0 440Z" />
            </svg>
          </div>
          <div className="home-testimonial-envelope-scene home-envelope-face" aria-hidden="true">
            <svg viewBox="0 0 640 460" preserveAspectRatio="none">
              <path className="home-envelope-paper" d="M0 180 L320 420 L640 180 V440 Q640 460 620 460 H20 Q0 460 0 440Z" />
              <path className="home-envelope-fold" d="M40 460 L300 270 Q320 255 340 270 L600 460" />
            </svg>
          </div>
          {testimonials.map((testimonial, index) => {
            const distance = (index - active + testimonials.length) % testimonials.length
            const position = distance === 0 ? "center" : distance === 1 ? "right" : "left"
            const isActive = index === active
            return (
              <article className={`home-testimonial-card home-testimonial-${position}`} key={testimonial.name} role="group" aria-roledescription="slide" aria-live={isActive ? "polite" : undefined} aria-hidden={!isActive} aria-label={isActive ? `${testimonial.name}, ${index + 1} of ${testimonials.length}` : undefined}>
                <div className="home-testimonial-content">
                  {testimonial.portrait && <div className="home-testimonial-avatar" aria-hidden="true"><img src={testimonial.portrait} alt="" width={64} height={64} /></div>}
                  <h3>{testimonial.href ? <Link href={testimonial.href}>{testimonial.name}</Link> : testimonial.name}</h3>
                  <p className="home-testimonial-role">{testimonial.role}</p>
                  <div className="home-testimonial-rating" aria-label={copy.testimonialRatingLabel}><span>{Array.from({ length: 5 }, (_, star) => <Star key={star} fill="currentColor" />)}</span><b>{copy.testimonialRatingValue}</b></div>
                  <blockquote>“{testimonial.quote}”</blockquote>
                </div>
              </article>
            )
          })}
        </div>
        <div className="home-testimonial-controls" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
          <button type="button" onClick={() => move(-1)} aria-label={copy.previousTestimonialLabel}><ArrowLeft size={18} /></button>
          <button type="button" onClick={() => move(1)} aria-label={copy.nextTestimonialLabel}><ArrowRight size={18} /></button>
        </div>
        <div className="home-testimonial-disclaimer"><span>{copy.testimonialDisclaimer}</span><button type="button" onClick={() => setPaused((value) => !value)} aria-label={paused ? copy.playTestimonialsLabel : copy.pauseTestimonialsLabel}>{paused ? <Play size={13} /> : <Pause size={13} />}{paused ? copy.playLabel : copy.pauseLabel}</button></div>
      </div>
    </section>
  )
}
