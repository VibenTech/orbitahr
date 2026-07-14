"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_FAVORITES } from "@/config/nav-config";

/**
 * UI shell state — sidebar, command palette, AI assistant, notifications panel,
 * favorites and recent navigation. Purely client-side presentation state; it holds
 * no business data. Navigation itself is handled by the Next.js router, not this store.
 */
type UiState = {
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  setSidebarCollapsed: (v: boolean) => void;

  favorites: string[];
  toggleFavorite: (id: string) => void;

  recent: string[];
  pushRecent: (id: string) => void;

  commandOpen: boolean;
  setCommandOpen: (v: boolean) => void;

  aiOpen: boolean;
  setAiOpen: (v: boolean) => void;

  notifOpen: boolean;
  setNotifOpen: (v: boolean) => void;

  mobileSidebarOpen: boolean;
  setMobileSidebarOpen: (v: boolean) => void;
};

const MAX_RECENT = 8;

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setSidebarCollapsed: (v) => set({ sidebarCollapsed: v }),

      favorites: DEFAULT_FAVORITES,
      toggleFavorite: (id) =>
        set((s) => ({
          favorites: s.favorites.includes(id)
            ? s.favorites.filter((f) => f !== id)
            : [...s.favorites, id],
        })),

      recent: [],
      pushRecent: (id) =>
        set((s) => ({
          recent: [id, ...s.recent.filter((r) => r !== id)].slice(0, MAX_RECENT),
        })),

      commandOpen: false,
      setCommandOpen: (v) => set({ commandOpen: v }),

      aiOpen: false,
      setAiOpen: (v) => set({ aiOpen: v }),

      notifOpen: false,
      setNotifOpen: (v) => set({ notifOpen: v }),

      mobileSidebarOpen: false,
      setMobileSidebarOpen: (v) => set({ mobileSidebarOpen: v }),
    }),
    {
      name: "orbitahr-ui",
      partialize: (s) => ({
        sidebarCollapsed: s.sidebarCollapsed,
        favorites: s.favorites,
        recent: s.recent,
      }),
    },
  ),
);
