'use client'

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from 'react'
import {
  type ThemeId,
  type ThemeMode,
  DEFAULT_THEME,
  DEFAULT_MODE,
  THEME_STORAGE_KEY,
  MODE_STORAGE_KEY,
  VALID_THEMES,
} from '@/lib/themes'

interface ThemeContextValue {
  theme: ThemeId
  mode: ThemeMode
  setTheme: (id: ThemeId) => void
  setMode: (mode: ThemeMode) => void
}

export const ThemeContext = createContext<ThemeContextValue>({
  theme: DEFAULT_THEME,
  mode: DEFAULT_MODE,
  setTheme: () => {},
  setMode: () => {},
})

export function useTheme() {
  return useContext(ThemeContext)
}

function readInitialState(): { theme: ThemeId; mode: ThemeMode } {
  if (typeof document === 'undefined') return { theme: DEFAULT_THEME, mode: DEFAULT_MODE }
  const attr = document.documentElement.getAttribute('data-theme') as ThemeId | null
  const theme = attr && VALID_THEMES.includes(attr) ? attr : DEFAULT_THEME
  const mode: ThemeMode = document.documentElement.classList.contains('dark') ? 'dark' : 'light'
  return { theme, mode }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(() => readInitialState().theme)
  const [mode, setModeState] = useState<ThemeMode>(() => readInitialState().mode)

  /* Sync on mount in case inline script ran before React hydration */
  useEffect(() => {
    const { theme: t, mode: m } = readInitialState()
    if (t !== theme) setThemeState(t)
    if (m !== mode) setModeState(m)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const setTheme = useCallback((id: ThemeId) => {
    setThemeState(id)
    document.documentElement.setAttribute('data-theme', id)
    try { localStorage.setItem(THEME_STORAGE_KEY, id) } catch { /* ignore */ }
  }, [])

  const setMode = useCallback((m: ThemeMode) => {
    setModeState(m)
    
    const applyMode = (actualMode: 'light' | 'dark') => {
      if (actualMode === 'dark') {
        document.documentElement.classList.add('dark')
      } else {
        document.documentElement.classList.remove('dark')
      }
    }

    if (m === 'system') {
      const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches
      applyMode(isDark ? 'dark' : 'light')
    } else {
      applyMode(m)
    }

    try { localStorage.setItem(MODE_STORAGE_KEY, m) } catch { /* ignore */ }
  }, [])

  /* Handle system preference changes */
  useEffect(() => {
    if (mode !== 'system') return

    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = (e: MediaQueryListEvent) => {
      if (e.matches) {
        document.documentElement.classList.add('dark')
      } else {
        document.documentElement.classList.remove('dark')
      }
    }

    media.addEventListener('change', handler)
    return () => media.removeEventListener('change', handler)
  }, [mode])

  return (
    <ThemeContext.Provider value={{ theme, mode, setTheme, setMode }}>
      {children}
    </ThemeContext.Provider>
  )
}

/** Injected into <head> before any stylesheet — eliminates theme + mode flash */
export const themeInitScript = `(function(){try{var t=localStorage.getItem('app-theme');var m=localStorage.getItem('app-mode');var v=['electric-indigo','obsidian-gold','midnight-rose','carbon-cyan','volcanic-slate','forest-ink','titanium-pearl','aurora-violet','sunset-coral','arctic-mint'];document.documentElement.setAttribute('data-theme',v.includes(t)?t:'electric-indigo');if(m==='dark'){document.documentElement.classList.add('dark');}else{document.documentElement.classList.remove('dark');}}catch(e){document.documentElement.setAttribute('data-theme','electric-indigo');document.documentElement.classList.remove('dark');}})();`
