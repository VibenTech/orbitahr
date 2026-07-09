"use client";

import { useEffect } from "react";
import { useAuthStore, useInitialize } from "@/lib/stores/auth-store";

/**
 * Bootstraps client-only stores. Rehydrates the persisted auth flag (the auth store
 * uses `skipHydration`) and kicks off a background session probe so the user object
 * is available once tenant-api responds.
 *
 * Rendering is intentionally NOT gated on auth here — the app paints immediately,
 * matching current behavior. A hydration/auth gate (and route protection) can be
 * layered on when the permission model lands.
 */
export function StoreProvider({ children }: { children: React.ReactNode }) {
  const initialize = useInitialize();

  useEffect(() => {
    useAuthStore.persist.rehydrate();
    void initialize();
  }, [initialize]);

  return <>{children}</>;
}
