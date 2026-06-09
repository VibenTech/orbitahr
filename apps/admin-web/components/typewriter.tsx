"use client"

import { useEffect, useState } from "react"

const TW_WORDS = ["Payroll", "Attendance", "Onboarding", "Performance", "Compliance"]

export function Typewriter() {
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<"in" | "out">("in")

  useEffect(() => {
    const t = setTimeout(
      () => phase === "in"
        ? setPhase("out")
        : (setIdx((i) => (i + 1) % TW_WORDS.length), setPhase("in")),
      phase === "in" ? 2500 : 400
    )
    return () => clearTimeout(t)
  }, [phase])

  return (
    <span style={{
      color: "var(--primary)",
      display: "inline-block",
      animation: phase === "in" ? "tw-in 0.4s var(--ease-spring) both" : "tw-out 0.3s ease both",
      fontWeight: 700,
    }}>{TW_WORDS[idx]}</span>
  )
}
