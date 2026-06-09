"use client"

import { useEffect, useRef } from "react"

export function AnimatedCounter({ to, suffix = "", prefix = "" }: { to: number; suffix?: string; prefix?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const started = useRef(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || started.current) return
      started.current = true
      const start = performance.now()
      const dur = 2000
      const easeOut = (t: number) => 1 - Math.pow(1 - t, 4)
      const tick = (now: number) => {
        const p = Math.min((now - start) / dur, 1)
        el.textContent = prefix + Math.round(easeOut(p) * to).toLocaleString() + suffix
        if (p < 1) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    io.observe(el)
    return () => io.disconnect()
  }, [to, suffix, prefix])

  return <span ref={ref}>{prefix}0{suffix}</span>
}
