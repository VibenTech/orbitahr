"use client"

import { useEffect, useState } from "react"
import { WifiOff, Wifi, Clock } from "lucide-react"
import { useOfflineQueue } from "@/hooks/use-offline-queue"

export function OfflineBanner() {
  const { isOnline, pendingCount } = useOfflineQueue()
  const [showBackOnline, setShowBackOnline] = useState(false)
  const [wasOffline, setWasOffline] = useState(false)

  useEffect(() => {
    if (!isOnline) {
      setWasOffline(true)
      setShowBackOnline(false)
    } else if (wasOffline) {
      setShowBackOnline(true)
      const t = setTimeout(() => {
        setShowBackOnline(false)
        setWasOffline(false)
      }, 4000)
      return () => clearTimeout(t)
    }
  }, [isOnline, wasOffline])

  if (!isOnline) {
    return (
      <div className="fixed bottom-0 inset-x-0 z-50 flex items-center justify-center gap-2 bg-destructive px-4 py-2 text-destructive-foreground text-sm font-medium shadow-lg">
        <WifiOff className="h-4 w-4 shrink-0" />
        <span>You&apos;re offline.</span>
        {pendingCount > 0 && (
          <span className="flex items-center gap-1 rounded-full bg-destructive-foreground/20 px-2 py-0.5 text-xs">
            <Clock className="h-3 w-3" />
            {pendingCount} leave {pendingCount === 1 ? "request" : "requests"} queued
          </span>
        )}
        <span className="text-destructive-foreground/80">Will sync when reconnected.</span>
      </div>
    )
  }

  if (showBackOnline) {
    return (
      <div className="fixed bottom-0 inset-x-0 z-50 flex items-center justify-center gap-2 bg-green-600 px-4 py-2 text-white text-sm font-medium shadow-lg">
        <Wifi className="h-4 w-4 shrink-0" />
        <span>Back online.</span>
        {pendingCount > 0 && (
          <span className="text-white/80">Syncing {pendingCount} queued {pendingCount === 1 ? "request" : "requests"}…</span>
        )}
        {pendingCount === 0 && wasOffline && (
          <span className="text-white/80">All requests synced.</span>
        )}
      </div>
    )
  }

  return null
}
