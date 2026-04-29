import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import Cookies from 'js-cookie'
import { User } from '@/lib/api'
import { apiClient } from '@/lib/api'
import { redirectToLogin } from '@/lib/auth-redirect'
import { useFeatureStore } from '@/lib/stores/feature-store'

interface AuthState {
  // State
  tenantSlug: string | null
  user: User | null
  isLoading: boolean
  isAuthenticated: boolean
  isInitialized: boolean

  // Actions
  login: (email: string, password: string, slug?: string) => Promise<boolean>
  logout: () => Promise<void>
  updateUser: (updates: Partial<User>) => Promise<void>
  verifyToken: () => Promise<boolean>
  initialize: () => Promise<void>
  setLoading: (loading: boolean) => void
  getToken: () => string | null
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      // Initial state
      tenantSlug: null,
      user: null,
      isLoading: false,
      isAuthenticated: false,
      isInitialized: false,

      // Helper function to get token from cookies
      getToken: () => {
        if (typeof window !== 'undefined') {
          return Cookies.get('auth_token') || null
        }
        return null
      },

      // Actions
      login: async (email: string, password: string, slug?: string) => {
        set({ isLoading: true })

        try {
          // Store slug in cookie before request so api.ts includes X-Tenant-Slug
          if (slug && typeof window !== 'undefined') {
            Cookies.set('tenant_slug', slug, { expires: 30, sameSite: 'strict' })
          }

          const response = await apiClient.login(email, password)

          if (response.success && response.data) {
            const { user, token } = response.data

            // Clear any stale feature flags from a previous session so they
            // don't bleed into this user's sidebar before the fresh fetch lands
            useFeatureStore.getState().reset()
            useFeatureStore.persist.clearStorage()

            if (typeof window !== 'undefined') {
              Cookies.set('auth_token', token, {
                expires: 7,
                secure: process.env['NODE_ENV'] === 'production',
                sameSite: 'strict'
              })
            }

            set({
              tenantSlug: slug || null,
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
        const { getToken } = get()
        const token = getToken()
        
        try {
          // Call logout endpoint if authenticated
          if (token) {
            await apiClient.logout()
          }
        } catch (error) {
          console.error('Logout API call failed:', error)
        } finally {
          // Remove token from cookies
          if (typeof window !== 'undefined') {
            Cookies.remove('auth_token')
          }

          // Reset feature store and wipe localStorage so stale flags don't carry
          // over to the next login and don't re-persist isLoaded:false (which
          // would re-trigger the sidebar flicker on next page load)
          useFeatureStore.getState().reset()
          useFeatureStore.persist.clearStorage()

          // Clear state regardless of API call success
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

      verifyToken: async () => {
        const { getToken } = get()
        const token = getToken()
        
        if (!token) {
          set({ isAuthenticated: false, isInitialized: true })
          return false
        }

        try {
          await apiClient.verifyToken()
          set({ isAuthenticated: true, isInitialized: true })
          return true
        } catch (error) {
          console.error('Token verification failed:', error)
          // Remove invalid token from cookies
          if (typeof window !== 'undefined') {
            Cookies.remove('auth_token')
          }
          // Redirect to login page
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
        const { getToken, user } = get()
        const token = getToken()
        
        if (token) {
          try {
            // If we have a token but no user data, try to get user profile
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
            }
            
            // If we have both token and user, verify token is still valid
            if (user) {
              const isValid = await get().verifyToken()
              if (!isValid) {
                // Token is invalid, clear state
                set({
                  user: null,
                  isAuthenticated: false,
                  isInitialized: true,
                })
              }
            }
          } catch (error) {
            console.error('Initialization failed:', error)
            // If verification fails, clear state and mark as initialized
            // Only redirect if we're not already on login page
            if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
              redirectToLogin()
            }
            set({
              user: null,
              isAuthenticated: false,
              isInitialized: true,
            })
          }
        } else {
          set({ isInitialized: true })
        }
      },

      setLoading: (loading: boolean) => {
        set({ isLoading: loading })
      },
    }),
    {
      name: 'worksyncpro-auth',
      storage: createJSONStorage(() => {
        // Only use localStorage on client side
        if (typeof window !== 'undefined') {
          return localStorage
        }
        // Return a no-op storage for SSR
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
      skipHydration: true, // Skip automatic hydration
    }
  )
)

// Selectors for better performance
export const useUser = () => useAuthStore((state) => state.user)
export const useIsAuthenticated = () => useAuthStore((state) => state.isAuthenticated)
export const useIsLoading = () => useAuthStore((state) => state.isLoading)
export const useIsInitialized = () => useAuthStore((state) => state.isInitialized)

// Individual action selectors to avoid object recreation
export const useLogin = () => useAuthStore((state) => state.login)
export const useLogout = () => useAuthStore((state) => state.logout)
export const useUpdateUser = () => useAuthStore((state) => state.updateUser)
export const useVerifyToken = () => useAuthStore((state) => state.verifyToken)
export const useInitialize = () => useAuthStore((state) => state.initialize)
export const useSetLoading = () => useAuthStore((state) => state.setLoading)
export const useGetToken = () => useAuthStore((state) => state.getToken)

// Note: Use individual selectors instead of useAuthActions to avoid object recreation
// Example: const login = useLogin() instead of const { login } = useAuthActions()
