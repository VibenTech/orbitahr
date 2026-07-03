import { create, StateCreator } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { User } from '@/lib/api'
import { apiClient } from '@/lib/api'
import { redirectToLogin } from '@/lib/auth-redirect'
import { toastErrorWithCause } from '@/lib/toast-errors'
import { useFeatureStore } from '@/lib/stores/feature-store'

/** Strip sensitive / bulky fields before persisting (S009 — limit XSS blast radius). */
function userForLocalStorage(user: User | null): User | null {
  if (!user) return null;
  const {
    basicSalary: _bs,
    salary: _s,
    salaryAllowances: _sa,
    allowances: _al,
    notes: _n,
    phone: _ph,
    address: _ad,
    city: _ct,
    country: _cy,
    dateOfBirth: _dob,
    company: _co,
    department: _de,
    position: _po,
    manager: _mg,
    ...rest
  } = user;
  return rest as User;
}

interface AuthState {
  // State
  user: User | null
  isLoading: boolean
  isAuthenticated: boolean
  isInitialized: boolean
  initError: string | null

  // Actions
  login: (email: string, password: string, slug?: string) => Promise<boolean>
  logout: () => Promise<void>
  updateUser: (updates: Partial<User>) => Promise<void>
  refreshPermissions: () => Promise<void>
  verifyToken: () => Promise<boolean>
  initialize: () => Promise<void>
  setLoading: (loading: boolean) => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    ((set, get) => ({
      user: null,
      isLoading: false,
      isAuthenticated: false,
      isInitialized: false,
      initError: null,

      login: async (email: string, password: string, slug?: string) => {
        // Clear stale probe errors from initialize() (e.g. 401 on /profile before login)
        set({ isLoading: true, initError: null })

        try {
          const response = await apiClient.login(email, password, slug)

          if (response.success && response.data) {
            const { user } = response.data

            // Clear any stale feature flags from a previous session so they
            // don't bleed into this user's sidebar before the fresh fetch lands
            useFeatureStore.getState().reset()
            useFeatureStore.persist.clearStorage()

            set({
              user,
              isLoading: false,
              isAuthenticated: true,
              initError: null,
            })
            return true
          } else {
            set({
              user: null,
              isLoading: false,
              isAuthenticated: false,
              initError: null,
            })
            throw new Error(response.message || 'Login failed')
          }
        } catch (error) {
          set({
            user: null,
            isLoading: false,
            isAuthenticated: false,
            initError: null,
          })
          if (error instanceof Error) {
            throw error
          }
          throw new Error('Login failed')
        }
      },

      logout: async () => {
        try {
          await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' })
        } catch {
          // Session is cleared locally; server notification is best-effort
        } finally {
          // Reset feature store and wipe localStorage so stale flags don't carry
          // over to the next login and don't re-persist isLoaded:false (which
          // would re-trigger the sidebar flicker on next page load)
          useFeatureStore.getState().reset()
          useFeatureStore.persist.clearStorage()

          set({
            user: null,
            isLoading: false,
            isAuthenticated: false,
            initError: null,
          })
        }
      },

      updateUser: async (updates: Partial<User>) => {
        const { user } = get()

        if (user) {
          try {
            const response = await apiClient.updateProfile(updates)
            if (response.success && response.data) {
              set({ user: response.data })
            }
          } catch (error) {
            toastErrorWithCause('Could not update your profile', error)
          }
        }
      },

      refreshPermissions: async () => {
        try {
          const response = await apiClient.getProfile()
          if (response.success && response.data) {
            set((state) => ({
              user: state.user ? { ...state.user, ...response.data } : state.user,
            }))
          }
        } catch (error) {
          toastErrorWithCause('Could not refresh your profile', error, 'refresh-profile')
        }
      },

      verifyToken: async () => {
        try {
          await apiClient.verifyToken()
          set({ isAuthenticated: true, isInitialized: true })
          return true
        } catch (error) {
          redirectToLogin()
          set({
            user: null,
            isAuthenticated: false,
            isInitialized: true,
          })
          return false
        }
      },

      initialize: async () => {
        set({ initError: null })

        const finishAnonymous = (authenticated: boolean) => {
          set({ isAuthenticated: authenticated, isInitialized: true })
        }

        /** Cookie/session probe when we have no user in memory yet. Never sets initError — 401 and network errors are expected here (e.g. on /login). */
        const probeSessionWithoutUser = async () => {
          try {
            const response = await apiClient.getProfile()
            if (get().user) {
              finishAnonymous(true)
              return
            }
            if (response.success && response.data) {
              set({
                user: response.data,
                isAuthenticated: true,
                isInitialized: true,
              })
              return
            }
            finishAnonymous(false)
          } catch {
            if (get().user) {
              finishAnonymous(true)
              return
            }
            finishAnonymous(false)
          }
        }

        /** We already have a user object (this tab); validate cookie and refresh profile. */
        const refreshSessionWithUser = async () => {
          try {
            const isValid = await get().verifyToken()
            if (!isValid) {
              set({
                user: null,
                isAuthenticated: false,
                isInitialized: true,
              })
              return
            }

            const profile = await apiClient.getProfile()
            if (profile.success && profile.data) {
              set({
                user: profile.data,
                isAuthenticated: true,
                isInitialized: true,
              })
            } else {
              set({ isInitialized: true })
            }
          } catch {
            set({
              user: null,
              isAuthenticated: false,
              isInitialized: true,
              initError: 'Session could not be loaded. Please refresh the page.',
            })
            if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
              redirectToLogin()
            }
          }
        }

        const { user } = get()
        if (!user) {
          await probeSessionWithoutUser()
        } else {
          await refreshSessionWithUser()
        }
      },

      setLoading: (loading: boolean) => {
        set({ isLoading: loading })
      },
    })) as StateCreator<AuthState, [], []>,
    {
      name: 'orbitahr-auth',
      storage: createJSONStorage(() => {
        if (typeof window !== 'undefined') {
          return localStorage
        }
        return {
          getItem: () => null,
          setItem: () => {},
          removeItem: () => {},
        }
      }),
      partialize: (state: AuthState) => ({
        isAuthenticated: state.isAuthenticated,
      }),
      skipHydration: true,
    }
  )
)

// Selectors for better performance
export const useUser = () => useAuthStore((state: AuthState) => state.user)
export const useIsAuthenticated = () => useAuthStore((state: AuthState) => state.isAuthenticated)
export const useIsLoading = () => useAuthStore((state: AuthState) => state.isLoading)
export const useIsInitialized = () => useAuthStore((state: AuthState) => state.isInitialized)
export const useInitError = () => useAuthStore((state: AuthState) => state.initError)

export const useLogin = () => useAuthStore((state: AuthState) => state.login)
export const useLogout = () => useAuthStore((state: AuthState) => state.logout)
export const useUpdateUser = () => useAuthStore((state: AuthState) => state.updateUser)
export const useRefreshPermissions = () => useAuthStore((state: AuthState) => state.refreshPermissions)
export const useVerifyToken = () => useAuthStore((state: AuthState) => state.verifyToken)
export const useInitialize = () => useAuthStore((state: AuthState) => state.initialize)
export const useSetLoading = () => useAuthStore((state: AuthState) => state.setLoading)
