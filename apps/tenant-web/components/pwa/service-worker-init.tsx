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
  }, [])
  return null
}
