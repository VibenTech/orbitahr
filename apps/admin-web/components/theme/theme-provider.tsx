'use client'

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from 'react'
import { type ThemeId, DEFAULT_THEME, THEME_STORAGE_KEY, VALID_THEMES } from '@/lib/themes'

interface ThemeContextValue {
  theme: ThemeId
  setTheme: (id: ThemeId) => void
}

export const ThemeContext = createContext<ThemeContextValue>({
  theme: DEFAULT_THEME,
  setTheme: () => {},
})

export function useTheme() {
  return useContext(ThemeContext)
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  /* Read the theme already set by the anti-flicker script — avoids a second flash */
  const [theme, setThemeState] = useState<ThemeId>(() => {
    if (typeof document !== 'undefined') {
      const attr = document.documentElement.getAttribute('data-theme') as ThemeId | null
      if (attr && VALID_THEMES.includes(attr)) return attr
    }
    return DEFAULT_THEME
  })

  /* Sync on mount in case the inline script ran before React */
  useEffect(() => {
    const attr = document.documentElement.getAttribute('data-theme') as ThemeId | null
    if (attr && VALID_THEMES.includes(attr) && attr !== theme) {
      setThemeState(attr)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const setTheme = useCallback((id: ThemeId) => {
    setThemeState(id)
    document.documentElement.setAttribute('data-theme', id)
    try { localStorage.setItem(THEME_STORAGE_KEY, id) } catch { /* ignore */ }
  }, [])

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

/** Injected into <head> before any stylesheet — eliminates theme flash */
export const themeInitScript = `(function(){try{var t=localStorage.getItem('app-theme');var v=['forest-ink','arctic-ink','ember-ink','violet-ink','rose-ink','sage-light','slate-light'];document.documentElement.setAttribute('data-theme',v.includes(t)?t:'forest-ink');}catch(e){document.documentElement.setAttribute('data-theme','forest-ink');}})();`
