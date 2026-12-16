"use client";

import { create, type StateCreator } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { toast } from "sonner";
import { authApi, type User, type WorkspaceSummary } from "@/lib/api";
import { setSubscriptionBlockedHandler, setWorkspaceAccessRevokedHandler, type SubscriptionBlock } from "@/lib/api/client";
import { redirectToLogin } from "@/lib/auth-redirect";
import { clearAllQueries } from "@/services/crud-dispatcher";

interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isInitialized: boolean;
  initError: string | null;
  /** Set while the company is suspended or its trial is over; cleared once its profile loads again. */
  subscriptionBlock: SubscriptionBlock | null;

  login: (email: string, password: string, slug?: string) => Promise<boolean>;
  switchWorkspace: (workspaceId: string) => Promise<boolean>;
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
      subscriptionBlock: null,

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
              subscriptionBlock: null,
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

      switchWorkspace: async (workspaceId) => {
        const { user } = get();
        if (!user || user.workspaceId === workspaceId) return false;
        set({ isLoading: true });
        try {
          const response = await authApi.switchWorkspace(workspaceId);
          if (response.success && response.data?.user) {
            set({ user: response.data.user, isLoading: false });
            // Every cached list/dashboard was scoped to the old workspace —
            // wipe it so the app refetches everything against the new one.
            clearAllQueries();
            return true;
          }
          set({ isLoading: false });
          toast.error(response.message || "Could not switch workspace");
          return false;
        } catch (error) {
          set({ isLoading: false });
          toast.error(error instanceof Error ? error.message : "Could not switch workspace");
          return false;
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
        } catch (error) {
          // Don't call redirectToLogin() here — let the caller decide.
          // Forcibly redirecting on any error (network, 500, etc.) causes
          // a flicker back to /login right after a successful login.
          set({
            user: null,
            isAuthenticated: false,
            isInitialized: true,
            initError: error instanceof Error ? error.message : "Initialization failed",
          });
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
              set({ user: response.data, isAuthenticated: true, isInitialized: true, subscriptionBlock: null });
              return;
            }
            finishAnonymous(false);
          } catch (error) {
            // On a non-auth error (e.g. 400 from missing tenant slug on first load
            // right after login), fall back to the persisted isAuthenticated flag
            // rather than unconditionally marking the session as unauthenticated.
            set({ initError: error instanceof Error ? error.message : "Initialization failed" });
            finishAnonymous(Boolean(get().user) || get().isAuthenticated);
          }
        };

        // We already have a user in the persisted store — fetch the profile to
        // validate the session and hydrate the user object. This avoids an extra
        // round-trip to /verify-token and prevents any aggressive redirect on
        // transient errors (network blips, 500s) right after login.
        const refreshSessionWithUser = async () => {
          try {
            const profile = await authApi.getProfile();
            if (profile.success && profile.data) {
              set({ user: profile.data, isAuthenticated: true, isInitialized: true, subscriptionBlock: null });
            } else {
              // Profile call succeeded (2xx) but returned unexpected shape — stay authenticated.
              set({ isInitialized: true });
            }
          } catch (err: unknown) {
            // Only hard-redirect to login if the session is definitely invalid (401).
            // A transient 400/500/network error should NOT kick the user out.
            const is401 =
              err instanceof Error &&
              (err.message.includes("401") || err.message.toLowerCase().includes("unauthorized") || err.message.toLowerCase().includes("session expired"));
            if (is401) {
              set({ user: null, isAuthenticated: false, isInitialized: true, initError: null });
              if (typeof window !== "undefined" && !window.location.pathname.includes("/login")) {
                redirectToLogin();
              }
            } else {
              // Transient error — preserve auth state, mark initialized.
              set({ isInitialized: true });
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

// Recovery for a session whose workspace was deleted out from under it
// (another admin removed it): every authenticated call 403s — including
// /api/auth/profile — so the only way back is a token refresh, which
// re-anchors the session on the user's default membership, then a profile
// refetch against the fresh token. Registered on the transport hook to
// avoid a client → store circular import.
let revokedRecoveryInFlight = false;
setWorkspaceAccessRevokedHandler(() => {
  if (revokedRecoveryInFlight) return;
  revokedRecoveryInFlight = true;
  void (async () => {
    try {
      const refreshed = await fetch("/api/auth/refresh", { method: "POST", credentials: "same-origin" })
        .then((r) => r.ok)
        .catch(() => false);
      if (!refreshed) {
        await useAuthStore.getState().logout();
        redirectToLogin();
        return;
      }
      const profile = await authApi.getProfile();
      const user = profile.success ? profile.data : null;
      if (!user) {
        await useAuthStore.getState().logout();
        redirectToLogin();
        return;
      }
      useAuthStore.setState({ user, isAuthenticated: true });
      clearAllQueries();
      const landed = user.workspaces?.find((w) => w.id === user.workspaceId)?.name;
      toast.error(
        landed
          ? `Your workspace was removed — you were switched to ${landed}.`
          : "Your workspace was removed — you were switched to another workspace.",
      );
    } catch {
      await useAuthStore.getState().logout();
      redirectToLogin();
    } finally {
      revokedRecoveryInFlight = false;
    }
  })();
});

setSubscriptionBlockedHandler((subscriptionBlock) => useAuthStore.setState({ subscriptionBlock }));

// Selectors (stable references avoid unnecessary re-renders).
export const useUser = () => useAuthStore((s) => s.user);
export const useIsAuthenticated = () => useAuthStore((s) => s.isAuthenticated);
export const useIsLoading = () => useAuthStore((s) => s.isLoading);
export const useIsInitialized = () => useAuthStore((s) => s.isInitialized);
export const useInitError = () => useAuthStore((s) => s.initError);

export const useLogin = () => useAuthStore((s) => s.login);
export const useLogout = () => useAuthStore((s) => s.logout);
export const useSwitchWorkspace = () => useAuthStore((s) => s.switchWorkspace);

// Stable reference so the selector below doesn't return a new array on every
// render when `workspaces` is undefined — a fresh `[]` fallback would fail
// Zustand's reference-equality check and cause an infinite re-render loop.
const EMPTY_WORKSPACES: WorkspaceSummary[] = [];
export const useWorkspaces = () => useAuthStore((s) => s.user?.workspaces ?? EMPTY_WORKSPACES);
export const useActiveWorkspaceId = () => useAuthStore((s) => s.user?.workspaceId ?? null);
export const useUpdateUser = () => useAuthStore((s) => s.updateUser);
export const useRefreshPermissions = () => useAuthStore((s) => s.refreshPermissions);
export const useVerifyToken = () => useAuthStore((s) => s.verifyToken);
export const useInitialize = () => useAuthStore((s) => s.initialize);
export const useSetLoading = () => useAuthStore((s) => s.setLoading);
