import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { User } from '@/lib/api'
import { apiClient } from '@/lib/api'
import { redirectToLogin } from '@/lib/auth-redirect'
import { useFeatureStore } from '@/lib/stores/feature-store'

interface AuthState {
  // State
  user: User | null
  isLoading: boolean
  isAuthenticated: boolean
  isInitialized: boolean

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
    (set, get) => ({
      user: null,
      isLoading: false,
      isAuthenticated: false,
      isInitialized: false,

      login: async (email: string, password: string, slug?: string) => {
        set({ isLoading: true })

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
            })
            return true
          } else {
            set({
              user: null,
              isLoading: false,
              isAuthenticated: false,
            })
            throw new Error(response.message || 'Login failed')
          }
        } catch (error) {
          console.error('Login failed:', error)
          set({
            user: null,
            isLoading: false,
            isAuthenticated: false,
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
        } catch (error) {
          console.error('Logout request failed:', error)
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
            console.error('Profile update failed:', error)
          }
        }
      },

      refreshPermissions: async () => {
        try {
          const response = await apiClient.getProfile()
          if (response.success && response.data) {
            set((state) => ({
              user: state.user ? { ...state.user, permissions: response.data!.permissions } : state.user,
            }))
          }
        } catch (error) {
          console.error('Permission refresh failed:', error)
        }
      },

      verifyToken: async () => {
        try {
          await apiClient.verifyToken()
          set({ isAuthenticated: true, isInitialized: true })
          return true
        } catch (error) {
          console.error('Token verification failed:', error)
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
        const { user } = get()

        try {
          // The httpOnly cookie is invisible to JS, so we always probe the
          // server for session validity. /api/auth/profile returns 401 when
          // unauthenticated and the proxy clears any stale state.
          if (!user) {
            const response = await apiClient.getProfile()
            if (response.success && response.data) {
              set({
                user: response.data,
                isAuthenticated: true,
                isInitialized: true,
              })
              return
            }
            set({ isAuthenticated: false, isInitialized: true })
            return
          }

          const isValid = await get().verifyToken()
          if (!isValid) {
            set({
              user: null,
              isAuthenticated: false,
              isInitialized: true,
            })
          }
        } catch (error) {
          console.error('Initialization failed:', error)
          if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
            redirectToLogin()
          }
          set({
            user: null,
            isAuthenticated: false,
            isInitialized: true,
          })
        }
      },

      setLoading: (loading: boolean) => {
        set({ isLoading: loading })
      },
    }),
    {
      name: 'worksyncpro-auth',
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
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
      skipHydration: true,
    }
  )
)

// Selectors for better performance
export const useUser = () => useAuthStore((state) => state.user)
export const useIsAuthenticated = () => useAuthStore((state) => state.isAuthenticated)
export const useIsLoading = () => useAuthStore((state) => state.isLoading)
export const useIsInitialized = () => useAuthStore((state) => state.isInitialized)

export const useLogin = () => useAuthStore((state) => state.login)
export const useLogout = () => useAuthStore((state) => state.logout)
export const useUpdateUser = () => useAuthStore((state) => state.updateUser)
export const useRefreshPermissions = () => useAuthStore((state) => state.refreshPermissions)
export const useVerifyToken = () => useAuthStore((state) => state.verifyToken)
export const useInitialize = () => useAuthStore((state) => state.initialize)
export const useSetLoading = () => useAuthStore((state) => state.setLoading)
