"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { ArrowLeft, ArrowRight, Pause, Play, Star } from "lucide-react"

const testimonials = [
  {
    name: "Sarah Mitchell",
    role: "HR Director · Nexa Solutions",
    portrait: "/images/testimonials/sarah.jpg",
    quote: "OrbitaHR brought our people information and daily requests into one clear place. Our team spends less time chasing updates and more time supporting employees.",
  },
  {
    name: "James Carter",
    role: "People Operations Lead · Northstar Group",
    portrait: "/images/testimonials/james.jpg",
    quote: "Attendance and leave are easier for our managers to follow. Everyone knows where a request stands, and our people have a clearer way to handle everyday tasks.",
  },
  {
    name: "Priya Raman",
    role: "Operations Manager · Meridian Works",
    portrait: "/images/testimonials/priya.jpg",
    quote: "Having employee records, schedules and payroll inputs together gives our team a much more consistent way to manage the work behind our people.",
  },
]

export function HomeTestimonialsCarousel() {
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [inView, setInView] = useState(false)
  const [hasEntered, setHasEntered] = useState(false)
  const [introComplete, setIntroComplete] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const move = useCallback((step: number) => setActive((current) => (current + step + testimonials.length) % testimonials.length), [])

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

  return (
    <section className="home-testimonials-section" aria-labelledby="home-testimonials-heading">
      <div className={`container home-testimonials-panel${introComplete ? " home-testimonials-ready" : ""}`} onFocus={() => setHovered(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setHovered(false) }}>
        <header className={`home-reference-heading home-section-intro home-testimonial-heading${hasEntered ? " home-testimonial-heading-seen" : ""}`}>
          <p className="home-eyebrow">From the workday</p>
          <h2 id="home-testimonials-heading">Words of Appreciation</h2>
          <p>Teams use OrbitaHR to make everyday people operations clearer, from attendance and leave to payroll and onboarding.</p>
        </header>
        <div ref={stageRef} className={`home-testimonial-stage${hasEntered ? " home-testimonial-stage-seen" : ""}${introComplete ? " home-testimonial-stage-ready" : ""}`} aria-roledescription="carousel" aria-label="Sample customer testimonials">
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
                  <div className="home-testimonial-avatar" aria-hidden="true"><img src={testimonial.portrait} alt="" width={64} height={64} /></div>
                  <h3>{testimonial.name}</h3>
                  <p className="home-testimonial-role">{testimonial.role}</p>
                  <div className="home-testimonial-rating" aria-label="5 out of 5 stars"><span>{Array.from({ length: 5 }, (_, star) => <Star key={star} fill="currentColor" />)}</span><b>5.0</b></div>
                  <blockquote>“{testimonial.quote}”</blockquote>
                </div>
              </article>
            )
          })}
        </div>
        <div className="home-testimonial-controls" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
          <button type="button" onClick={() => move(-1)} aria-label="Previous testimonial"><ArrowLeft size={18} /></button>
          <button type="button" onClick={() => move(1)} aria-label="Next testimonial"><ArrowRight size={18} /></button>
        </div>
        <div className="home-testimonial-disclaimer"><span>Illustrative testimonials · Demo content</span><button type="button" onClick={() => setPaused((value) => !value)} aria-label={paused ? "Play testimonials" : "Pause testimonials"}>{paused ? <Play size={13} /> : <Pause size={13} />}{paused ? "Play" : "Pause"}</button></div>
      </div>
    </section>
  )
}
