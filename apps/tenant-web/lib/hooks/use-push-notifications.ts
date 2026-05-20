"use client"

import { useEffect } from "react"
import { toast } from "sonner"

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/")
  const raw = atob(base64)
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

async function registerSubscription(reg: ServiceWorkerRegistration): Promise<void> {
  // Fetch the VAPID public key from the backend.
  const res = await fetch("/api/notifications/vapid-key", { credentials: "same-origin" })
  if (!res.ok) return
  const { data } = await res.json()
  const vapidKey: string = data?.key
  if (!vapidKey) return

  // Re-use existing subscription or create a new one.
  let sub = await reg.pushManager.getSubscription()
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidKey).buffer as ArrayBuffer,
    })
  }

  const json = sub.toJSON()
  const keys = json.keys as { p256dh: string; auth: string } | undefined
  if (!json.endpoint || !keys?.p256dh || !keys?.auth) return

  await fetch("/api/notifications/subscribe", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: json.endpoint, p256dh: keys.p256dh, auth: keys.auth }),
  })
}

export function usePushNotifications() {
  useEffect(() => {
    if (typeof window === "undefined") return
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return

    const setup = async () => {
      const reg = await navigator.serviceWorker.ready

      if (Notification.permission === "granted") {
        await registerSubscription(reg)
      } else if (Notification.permission === "default") {
        const perm = await Notification.requestPermission()
        if (perm === "granted") await registerSubscription(reg)
      }
      // If permission is "denied", do nothing — don't bother the user again.
    }

    setup().catch(() => {})
  }, [])

  // Show an in-app toast when the service worker relays a push event
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return

    const handler = (event: MessageEvent) => {
      if (event.data?.type !== "PUSH_NOTIFICATION") return
      const { title, body } = event.data as { type: string; title: string; body: string }
      toast(title, { description: body || undefined })
    }

    navigator.serviceWorker.addEventListener("message", handler)
    return () => navigator.serviceWorker.removeEventListener("message", handler)
  }, [])
}
