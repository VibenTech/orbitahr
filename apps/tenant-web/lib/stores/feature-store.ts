import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

interface FeatureState {
  features: string[]
  isLoaded: boolean
  setFeatures: (features: string[]) => void
  hasFeature: (name: string) => boolean
  reset: () => void
}

export const useFeatureStore = create<FeatureState>()(
  persist(
    (set, get) => ({
      features: [],
      isLoaded: false,

      setFeatures: (features: string[]) => set({ features, isLoaded: true }),

      hasFeature: (name: string) => get().features.includes(name),

      reset: () => set({ features: [], isLoaded: false }),
    }),
    {
      name: 'tenant-features',
      storage: createJSONStorage(() => localStorage),
    }
  )
)
