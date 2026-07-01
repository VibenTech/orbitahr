"use client"

import { useEffect } from "react"

export function ServiceWorkerInit() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return

    if (process.env.NODE_ENV === "development") {
      // Dev HMR breaks when SW cache-first serves stale /_next/static chunks.
      void navigator.serviceWorker.getRegistrations().then((regs) =>
        Promise.all(regs.map((r) => r.unregister()))
      )
      return
    }

    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .catch((err) => console.warn("[SW] registration failed:", err))

    // When the SW activates via skipWaiting()+clients.claim() mid-session,
    // reload so the new controller serves a consistent page instead of
    // triggering React hydration errors / "Something went wrong".
    let refreshing = false
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (refreshing) return
      refreshing = true
      window.location.reload()
    })
  }, [])
  return null
}
