"use client"

import { motion, useInView } from "framer-motion"
import { useRef } from "react"

// ── FadeIn ────────────────────────────────────────────────────────────────────
// Fades a single element in from below on mount / when it enters the viewport.

interface FadeInProps {
  children: React.ReactNode
  className?: string
  delay?: number
  duration?: number
  y?: number
  once?: boolean
}

export function FadeIn({
  children,
  className,
  delay = 0,
  duration = 0.4,
  y = 16,
  once = true,
}: FadeInProps) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once, margin: "-40px" })

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y }}
      animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y }}
      transition={{ duration, delay, ease: [0.21, 0.47, 0.32, 0.98] }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

// ── StaggerList ───────────────────────────────────────────────────────────────
// Wrap a container with StaggerList and each StaggerItem inside it will animate
// in sequence when the container enters the viewport.

const staggerContainer = {
  hidden: {},
  show: (staggerDelay: number) => ({
    transition: { staggerChildren: staggerDelay },
  }),
}

const staggerItem = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { ease: [0.21, 0.47, 0.32, 0.98] as [number, number, number, number], duration: 0.4 } },
}

interface StaggerListProps {
  children: React.ReactNode
  className?: string
  staggerDelay?: number
  once?: boolean
}

export function StaggerList({
  children,
  className,
  staggerDelay = 0.07,
  once = true,
}: StaggerListProps) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once, margin: "-40px" })

  return (
    <motion.div
      ref={ref}
      variants={staggerContainer}
      custom={staggerDelay}
      initial="hidden"
      animate={inView ? "show" : "hidden"}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function StaggerItem({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <motion.div variants={staggerItem} className={className}>
      {children}
    </motion.div>
  )
}

// ── ScaleOnHover ──────────────────────────────────────────────────────────────
// Subtle scale + shadow lift when hovering a card.

export function ScaleOnHover({
  children,
  className,
  scale = 1.02,
}: {
  children: React.ReactNode
  className?: string
  scale?: number
}) {
  return (
    <motion.div
      className={className}
      whileHover={{ scale, transition: { duration: 0.18, ease: "easeOut" } }}
      whileTap={{ scale: 0.98, transition: { duration: 0.1 } }}
    >
      {children}
    </motion.div>
  )
}

// ── SlideIn ───────────────────────────────────────────────────────────────────
// Slides in from a given direction (useful for side panels, drawers, etc.)

interface SlideInProps {
  children: React.ReactNode
  className?: string
  from?: "left" | "right" | "top" | "bottom"
  delay?: number
}

export function SlideIn({ children, className, from = "bottom", delay = 0 }: SlideInProps) {
  const initial =
    from === "left" ? { x: -32, opacity: 0 }
    : from === "right" ? { x: 32, opacity: 0 }
    : from === "top" ? { y: -32, opacity: 0 }
    : { y: 32, opacity: 0 }

  return (
    <motion.div
      className={className}
      initial={initial}
      animate={{ x: 0, y: 0, opacity: 1 }}
      transition={{ duration: 0.35, delay, ease: [0.21, 0.47, 0.32, 0.98] }}
    >
      {children}
    </motion.div>
  )
}

// ── NumberTicker ──────────────────────────────────────────────────────────────
// Animates a number from 0 to its value when it enters the viewport.

import { animate } from "framer-motion"
import { useEffect, useState } from "react"

export function NumberTicker({
  value,
  prefix = "",
  suffix = "",
  className,
}: {
  value: number
  prefix?: string
  suffix?: string
  className?: string
}) {
  const [display, setDisplay] = useState(0)
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true })

  useEffect(() => {
    if (!inView) return
    const controls = animate(0, value, {
      duration: 0.9,
      ease: "easeOut",
      onUpdate: (v) => setDisplay(Math.round(v)),
    })
    return () => controls.stop()
  }, [value, inView])

  return (
    <span ref={ref} className={className}>
      {prefix}{display.toLocaleString()}{suffix}
    </span>
  )
}
