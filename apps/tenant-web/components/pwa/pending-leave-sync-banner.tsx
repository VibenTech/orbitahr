"use client"

import { useOfflineQueue } from "@/hooks/use-offline-queue"
import { Button } from "@/components/ui/button"

/**
 * Visible when IndexedDB holds queued leave payloads but the browser is online
 * (offline flow is handled by OfflineBanner).
 */
export function PendingLeaveSyncBanner() {
  const { isOnline, pendingCount, tryRegisterLeaveSync, refreshCount } = useOfflineQueue()

  if (!isOnline || pendingCount <= 0) return null

  return (
    <div
      className="sticky top-0 z-40 flex shrink-0 items-center justify-center gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-950 shadow-sm dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
      role="status"
      aria-live="polite"
    >
      <span>
        You have{" "}
        <strong>{pendingCount}</strong> offline leave {pendingCount === 1 ? "request" : "requests"}{" "}
        waiting to sync. Keep this tab open briefly or retry sync manually.
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="shrink-0 border-amber-800/30 bg-background dark:border-amber-200/20"
        onClick={async () => {
          await tryRegisterLeaveSync()
          await refreshCount()
        }}
      >
        Sync now
      </Button>
    </div>
  )
}
