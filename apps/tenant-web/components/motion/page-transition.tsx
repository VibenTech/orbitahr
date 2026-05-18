"use client"

import { usePathname } from "next/navigation"
import { useRef, useEffect, useState } from "react"

/**
 * Flicker-free page transition.
 *
 * Strategy:
 * - NO unmount/remount of old content (AnimatePresence mode="wait" was the
 *   primary cause of the blank flash — old content disappears before new content
 *   is ready).
 * - When the base route segment changes, the new page fades in on top of
 *   the old one (opacity 0→1 over 160ms). The old content is already gone
 *   because Next.js swapped the children reference.
 * - Within the same section (e.g. /communication/direct/A → /communication/direct/B)
 *   no animation fires at all — content just swaps instantly.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const baseSegment = pathname.split("/")[1] ?? ""
  const prevSegmentRef = useRef(baseSegment)
  const [animating, setAnimating] = useState(false)

  useEffect(() => {
    if (baseSegment !== prevSegmentRef.current) {
      prevSegmentRef.current = baseSegment
      // Hide for exactly one frame (imperceptible), then fade in over 160ms.
      // Using rAF instead of setTimeout avoids the 200ms blank-screen flash.
      setAnimating(true)
      const rafId = requestAnimationFrame(() => setAnimating(false))
      return () => cancelAnimationFrame(rafId)
    }
  }, [baseSegment])

  return (
    <div
      style={{
        opacity: animating ? 0 : 1,
        transition: animating ? "none" : "opacity 0.16s ease-out",
        minHeight: "100%",
      }}
    >
      {children}
    </div>
  )
}
