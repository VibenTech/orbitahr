"use client";

import { create, type StateCreator } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { toast } from "sonner";
import { authApi, type User } from "@/lib/api";
import { redirectToLogin } from "@/lib/auth-redirect";

interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isInitialized: boolean;
  initError: string | null;

  login: (email: string, password: string, slug?: string) => Promise<boolean>;
  logout: () => Promise<void>;
  updateUser: (updates: Partial<User>) => Promise<void>;
  refreshPermissions: () => Promise<void>;
  verifyToken: () => Promise<boolean>;
  initialize: () => Promise<void>;
  setLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    ((set, get) => ({
      user: null,
      isLoading: false,
      isAuthenticated: false,
      isInitialized: false,
      initError: null,

      login: async (email, password, slug) => {
        set({ isLoading: true, initError: null });
        try {
          const response = await authApi.login(email, password, slug);
          if (response.success && response.data) {
            set({
              user: response.data.user,
              isLoading: false,
              isAuthenticated: true,
              initError: null,
            });
            return true;
          }
          set({ user: null, isLoading: false, isAuthenticated: false, initError: null });
          throw new Error(response.message || "Login failed");
        } catch (error) {
          set({ user: null, isLoading: false, isAuthenticated: false, initError: null });
          throw error instanceof Error ? error : new Error("Login failed");
        }
      },

      logout: async () => {
        try {
          await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
        } catch {
          // Session is cleared locally; notifying the server is best-effort.
        } finally {
          set({ user: null, isLoading: false, isAuthenticated: false, initError: null });
        }
      },

      updateUser: async (updates) => {
        const { user } = get();
        if (!user) return;
        try {
          const response = await authApi.updateProfile(updates);
          if (response.success && response.data) {
            set({ user: response.data });
          }
        } catch {
          toast.error("Could not update your profile");
        }
      },

      refreshPermissions: async () => {
        try {
          const response = await authApi.getProfile();
          if (response.success && response.data) {
            set((state) => ({
              user: state.user ? { ...state.user, ...response.data } : state.user,
            }));
          }
        } catch {
          toast.error("Could not refresh your profile");
        }
      },

      verifyToken: async () => {
        try {
          await authApi.verifyToken();
          set({ isAuthenticated: true, isInitialized: true });
          return true;
        } catch {
          redirectToLogin();
          set({ user: null, isAuthenticated: false, isInitialized: true });
          return false;
        }
      },

      initialize: async () => {
        set({ initError: null });

        const finishAnonymous = (authenticated: boolean) => {
          set({ isAuthenticated: authenticated, isInitialized: true });
        };

        // On the login page there is nothing to probe — the route guard
        // already redirects authenticated visitors away, so hitting
        // /api/auth/profile here just produces a guaranteed 401.
        if (typeof window !== "undefined" && window.location.pathname.startsWith("/login")) {
          finishAnonymous(false);
          return;
        }

        // No user in memory yet — probe the session cookie. A 401/network error is
        // expected here (e.g. on /login) and must not set initError.
        const probeSessionWithoutUser = async () => {
          try {
            const response = await authApi.getProfile();
            if (get().user) return finishAnonymous(true);
            if (response.success && response.data) {
              set({ user: response.data, isAuthenticated: true, isInitialized: true });
              return;
            }
            finishAnonymous(false);
          } catch {
            // On a non-auth error (e.g. 400 from missing tenant slug on first load
            // right after login), fall back to the persisted isAuthenticated flag
            // rather than unconditionally marking the session as unauthenticated.
            finishAnonymous(Boolean(get().user) || get().isAuthenticated);
          }
        };

        // We already have a user in this tab — validate the cookie and refresh profile.
        const refreshSessionWithUser = async () => {
          try {
            const isValid = await get().verifyToken();
            if (!isValid) {
              set({ user: null, isAuthenticated: false, isInitialized: true });
              return;
            }
            const profile = await authApi.getProfile();
            if (profile.success && profile.data) {
              set({ user: profile.data, isAuthenticated: true, isInitialized: true });
            } else {
              set({ isInitialized: true });
            }
          } catch {
            set({
              user: null,
              isAuthenticated: false,
              isInitialized: true,
              initError: "Session could not be loaded. Please refresh the page.",
            });
            if (typeof window !== "undefined" && !window.location.pathname.includes("/login")) {
              redirectToLogin();
            }
          }
        };

        // If the persisted store says the user is authenticated (even though the
        // user object itself is not persisted), take the token-verify path so that
        // the profile is fetched with a valid session rather than probing blindly.
        if (get().user || get().isAuthenticated) {
          await refreshSessionWithUser();
        } else {
          await probeSessionWithoutUser();
        }
      },

      setLoading: (loading) => set({ isLoading: loading }),
    })) as StateCreator<AuthState, [], []>,
    {
      name: "orbitahr-auth",
      storage: createJSONStorage(() => {
        if (typeof window !== "undefined") return localStorage;
        return { getItem: () => null, setItem: () => {}, removeItem: () => {} };
      }),
      // Only persist the authenticated flag — never the user object (S009: limit
      // XSS blast radius; the profile is re-fetched on init).
      partialize: (state) => ({ isAuthenticated: state.isAuthenticated }),
      skipHydration: true,
    },
  ),
);

// Selectors (stable references avoid unnecessary re-renders).
export const useUser = () => useAuthStore((s) => s.user);
export const useIsAuthenticated = () => useAuthStore((s) => s.isAuthenticated);
export const useIsLoading = () => useAuthStore((s) => s.isLoading);
export const useIsInitialized = () => useAuthStore((s) => s.isInitialized);
export const useInitError = () => useAuthStore((s) => s.initError);

export const useLogin = () => useAuthStore((s) => s.login);
export const useLogout = () => useAuthStore((s) => s.logout);
export const useUpdateUser = () => useAuthStore((s) => s.updateUser);
export const useRefreshPermissions = () => useAuthStore((s) => s.refreshPermissions);
export const useVerifyToken = () => useAuthStore((s) => s.verifyToken);
export const useInitialize = () => useAuthStore((s) => s.initialize);
export const useSetLoading = () => useAuthStore((s) => s.setLoading);
