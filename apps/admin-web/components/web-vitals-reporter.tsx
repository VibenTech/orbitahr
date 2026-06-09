"use client"

import { useReportWebVitals } from "next/web-vitals"

const THRESHOLDS: Record<string, { good: number; poor: number }> = {
  LCP:  { good: 2500, poor: 4000 },
  INP:  { good:  200, poor:  500 },
  CLS:  { good: 0.10, poor: 0.25 },
  FCP:  { good: 1800, poor: 3000 },
  TTFB: { good:  800, poor: 1800 },
}

function getRating(name: string, value: number): "good" | "needs-improvement" | "poor" {
  const t = THRESHOLDS[name]
  if (!t) return "good"
  if (value <= t.good) return "good"
  if (value <= t.poor) return "needs-improvement"
  return "poor"
}

export function WebVitalsReporter() {
  useReportWebVitals((metric) => {
    if (typeof window !== "undefined" && "gtag" in window) {
      const gtag = (window as any).gtag
      if (typeof gtag === "function") {
        gtag("event", metric.name, {
          event_category: "Web Vitals",
          event_label: metric.id,
          value: Math.round(metric.name === "CLS" ? metric.value * 1000 : metric.value),
          metric_rating: getRating(metric.name, metric.value),
          non_interaction: true,
          page_path: window.location.pathname,
        })
      }
    }
    if (process.env.NODE_ENV === "development") {
      const rating = getRating(metric.name, metric.value)
      const emoji = rating === "good" ? "OK" : rating === "needs-improvement" ? "WARN" : "POOR"
      console.log(`[WebVitals] ${emoji} ${metric.name}: ${metric.name === "CLS" ? metric.value.toFixed(3) : Math.round(metric.value) + "ms"} (${rating})`)
    }
  })
  return null
}
