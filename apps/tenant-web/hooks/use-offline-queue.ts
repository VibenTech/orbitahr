"use client"

import { useEffect, useState, useCallback } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

/** Set when offline leave payloads are persisted; cleared when queue is empty after sync. */
export const LEAVE_PENDING_SYNC_LS_KEY = "orbitahr_leave_pending_sync"

export interface PendingLeavePayload {
  startDate: string
  endDate: string
  leaveType: string
  reason: string
  isHalfDay?: boolean
  halfDayType?: 'first_half' | 'second_half'
  unit?: 'DAY' | 'HOUR'
  dayPortion?: number
  hours?: number
  attachmentUrl?: string
  attachmentName?: string
  notes?: string
}

interface IdbLeaveRecord {
  id?: number
  body: PendingLeavePayload
  authHeader?: string
  tenantSlug?: string
  queuedAt: number
}

const DB_NAME = 'orbitahr-offline'
const DB_VERSION = 2
const STORE = 'pending-leaves'

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('pending-checkins')) {
        db.createObjectStore('pending-checkins', { keyPath: 'id', autoIncrement: true })
      }
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function idbRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function countPending(): Promise<number> {
  try {
    const db = await openIdb()
    const tx = db.transaction(STORE, 'readonly')
    return await idbRequest(tx.objectStore(STORE).count())
  } catch {
    return 0
  }
}

function setPendingLsFlag(active: boolean) {
  if (typeof window === "undefined") return
  try {
    if (active) localStorage.setItem(LEAVE_PENDING_SYNC_LS_KEY, "1")
    else localStorage.removeItem(LEAVE_PENDING_SYNC_LS_KEY)
  } catch {
    /* storage full / private mode */
  }
}

async function registerLeaveBackgroundSync(sw: ServiceWorkerRegistration): Promise<boolean> {
  const syncApi = (
    sw as ServiceWorkerRegistration & { sync?: { register: (tag: string) => Promise<void> } }
  ).sync
  if (!syncApi?.register) return false
  try {
    await syncApi.register('leave-sync')
    return true
  } catch {
    return false
  }
}

async function addToQueue(record: Omit<IdbLeaveRecord, 'id'>): Promise<void> {
  const db = await openIdb()
  const tx = db.transaction(STORE, 'readwrite')
  await idbRequest(tx.objectStore(STORE).add(record))
}

export function useOfflineQueue() {
  const [isOnline, setIsOnline] = useState(true)
  const [pendingCount, setPendingCount] = useState(0)
  const { t } = useTranslation()

  const refreshCount = useCallback(async () => {
    setPendingCount(await countPending())
  }, [])

  useEffect(() => {
    // Initialise online state after mount (window not available on server)
    setIsOnline(navigator.onLine)
    refreshCount()

    const handleOnline = () => {
      setIsOnline(true)
      if ("serviceWorker" in navigator) {
        void navigator.serviceWorker.ready.then(async (sw) => {
          const ok = await registerLeaveBackgroundSync(sw)
          if (!ok && (await countPending()) > 0) {
            toast.warning(
              t('offline.toast.backgroundSyncNotAvailable', "Background Sync is not available — leave submissions may flush when you reload or keep the tab open."),
            )
          }
        })
      }
      refreshCount()
    }
    const handleOffline = () => setIsOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    // Listen for LEAVE_SYNCED messages from the service worker
    const handleMessage = (e: MessageEvent) => {
      if (e.data?.type === 'LEAVE_SYNCED') refreshCount()
    }
    navigator.serviceWorker?.addEventListener('message', handleMessage)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      navigator.serviceWorker?.removeEventListener('message', handleMessage)
    }
  }, [refreshCount, t])

  useEffect(() => {
    if (typeof window === "undefined") return
    if (pendingCount === 0) setPendingLsFlag(false)
  }, [pendingCount])

  const tryRegisterLeaveSync = useCallback(async () => {
    if (!("serviceWorker" in navigator)) {
      toast.error(t('offline.toast.serviceWorkerRequired', "Background sync needs a supporting browser and an installed worker."))
      return
    }
    const sw = await navigator.serviceWorker.ready
    const ok = await registerLeaveBackgroundSync(sw)
    if (ok) {
      toast.message(t('offline.toast.leaveSyncQueued', "Leave sync queued in the browser. You can continue working."))
      return
    }
    toast.warning(
      t('offline.toast.backgroundSyncFailed', "Could not queue background sync. Reload the page or keep this tab active until you are back online."),
    )
  }, [t])

  const queueLeave = useCallback(async (
    payload: PendingLeavePayload,
    authHeader?: string,
    tenantSlug?: string,
  ): Promise<void> => {
    await addToQueue({ body: payload, authHeader, tenantSlug, queuedAt: Date.now() })
    const n = await countPending()
    setPendingCount(n)
    setPendingLsFlag(n > 0)

    // Register Background Sync so the SW flushes when connectivity returns
    if ("serviceWorker" in navigator) {
      const ok = await navigator.serviceWorker.ready.then((reg) =>
        registerLeaveBackgroundSync(reg),
      )
      if (!ok && n > 0) {
        toast.warning(
          t('offline.toast.noAutoFlush', "This browser may not flush offline leave sync automatically — use “Sync now” after reconnect."),
        )
      }
    }
  }, [t])

  return { isOnline, pendingCount, queueLeave, refreshCount, tryRegisterLeaveSync }
}
