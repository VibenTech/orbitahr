"use client"

import { useEffect, useState, useCallback } from "react"

export interface PendingLeavePayload {
  startDate: string
  endDate: string
  leaveType: string
  reason: string
  isHalfDay?: boolean
  notes?: string
}

interface IdbLeaveRecord {
  id?: number
  body: PendingLeavePayload
  authHeader?: string
  tenantSlug?: string
  queuedAt: number
}

const DB_NAME = 'wsp-offline'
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

async function addToQueue(record: Omit<IdbLeaveRecord, 'id'>): Promise<void> {
  const db = await openIdb()
  const tx = db.transaction(STORE, 'readwrite')
  await idbRequest(tx.objectStore(STORE).add(record))
}

export function useOfflineQueue() {
  const [isOnline, setIsOnline] = useState(true)
  const [pendingCount, setPendingCount] = useState(0)

  const refreshCount = useCallback(async () => {
    setPendingCount(await countPending())
  }, [])

  useEffect(() => {
    // Initialise online state after mount (window not available on server)
    setIsOnline(navigator.onLine)
    refreshCount()

    const handleOnline = () => {
      setIsOnline(true)
      // Trigger background sync if SW supports it
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.ready
          .then((sw) => (sw as ServiceWorkerRegistration & { sync?: { register: (tag: string) => Promise<void> } }).sync?.register('leave-sync'))
          .catch(() => {})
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
  }, [refreshCount])

  const queueLeave = useCallback(async (
    payload: PendingLeavePayload,
    authHeader?: string,
    tenantSlug?: string,
  ): Promise<void> => {
    await addToQueue({ body: payload, authHeader, tenantSlug, queuedAt: Date.now() })
    setPendingCount((n) => n + 1)

    // Register Background Sync so the SW flushes when connectivity returns
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready
        .then((sw) => (sw as ServiceWorkerRegistration & { sync?: { register: (tag: string) => Promise<void> } }).sync?.register('leave-sync'))
        .catch(() => {})
    }
  }, [])

  return { isOnline, pendingCount, queueLeave, refreshCount }
}
