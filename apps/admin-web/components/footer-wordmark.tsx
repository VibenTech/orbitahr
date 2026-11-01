"use client"

import { useEffect, useRef, useState, type CSSProperties } from "react"

export function FooterWordmark() {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const node = ref.current
    if (!node) return
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.35 })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={ref} className="public-footer-wordmark" data-visible={visible} aria-label="OrbitaHR">
      {Array.from("OrbitaHR").map((letter, index) => (
        <span key={index} aria-hidden="true" style={{ "--letter-delay": `${index * 90}ms` } as CSSProperties}>{letter}</span>
      ))}
    </div>
  )
}
