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
import { usePathname } from 'next/navigation'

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
  const pathname = usePathname()
  const [theme, setThemeState] = useState<ThemeId>(() => readInitialState().theme)
  const [mode, setModeState] = useState<ThemeMode>(() => readInitialState().mode)

  /* Marketing pages use one brand palette. Admin users keep their saved theme. */
  useEffect(() => {
    const isAdminRoute = /^\/(dashboard|demo-requests|dev-test|login|marketing|settings|tenants)(\/|$)/.test(pathname)
    let nextTheme: ThemeId = DEFAULT_THEME
    let nextMode: ThemeMode = DEFAULT_MODE

    if (isAdminRoute) {
      try {
        const storedTheme = localStorage.getItem(THEME_STORAGE_KEY) as ThemeId | null
        const storedMode = localStorage.getItem(MODE_STORAGE_KEY) as ThemeMode | null
        if (storedTheme && VALID_THEMES.includes(storedTheme)) nextTheme = storedTheme
        if (storedMode === 'dark' || storedMode === 'light') nextMode = storedMode
      } catch { /* use defaults when storage is unavailable */ }
    }

    document.documentElement.setAttribute('data-theme', nextTheme)
    document.documentElement.classList.toggle('dark', nextMode === 'dark')
    setThemeState(nextTheme)
    setModeState(nextMode)
  }, [pathname])

  const setTheme = useCallback((id: ThemeId) => {
    setThemeState(id)
    document.documentElement.setAttribute('data-theme', id)
    try { localStorage.setItem(THEME_STORAGE_KEY, id) } catch { /* ignore */ }
  }, [])

  const setMode = useCallback((m: ThemeMode) => {
    setModeState(m)
    if (m === 'dark') {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
    try { localStorage.setItem(MODE_STORAGE_KEY, m) } catch { /* ignore */ }
  }, [])

  return (
    <ThemeContext.Provider value={{ theme, mode, setTheme, setMode }}>
      {children}
    </ThemeContext.Provider>
  )
}

/** Injected into <head> before any stylesheet — eliminates theme + mode flash */
export const themeInitScript = `(function(){var p=location.pathname;var a=/^\\/(dashboard|demo-requests|dev-test|login|marketing|settings|tenants)(\\/|$)/.test(p);try{var t=a?localStorage.getItem('app-theme'):null;var m=a?localStorage.getItem('app-mode'):null;var v=['electric-indigo','obsidian-gold','midnight-rose','carbon-cyan','volcanic-slate','forest-ink','titanium-pearl','aurora-violet','sunset-coral','arctic-mint'];document.documentElement.setAttribute('data-theme',v.includes(t)?t:'electric-indigo');if(m==='dark'){document.documentElement.classList.add('dark');}else{document.documentElement.classList.remove('dark');}}catch(e){document.documentElement.setAttribute('data-theme','electric-indigo');document.documentElement.classList.remove('dark');}})();`
