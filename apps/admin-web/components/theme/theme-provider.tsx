'use client'

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { DEFAULT_THEME, DEFAULT_MODE, MODE_STORAGE_KEY, THEME_STORAGE_KEY, type ThemeMode } from '@/lib/themes'

const ThemeContext = createContext({ mode: DEFAULT_MODE, setMode: (_mode: ThemeMode) => {} })
export function useTheme() { return useContext(ThemeContext) }

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(DEFAULT_MODE)
  useEffect(() => {
    setModeState(document.documentElement.classList.contains('dark') ? 'dark' : 'light')
    // Retire saved alternate palettes while preserving the user's color mode.
    try { localStorage.setItem(THEME_STORAGE_KEY, DEFAULT_THEME) } catch { /* storage may be unavailable */ }
  }, [])
  const setMode = useCallback((value: ThemeMode) => {
    setModeState(value)
    document.documentElement.classList.toggle('dark', value === 'dark')
    try { localStorage.setItem(MODE_STORAGE_KEY, value) } catch { /* storage may be unavailable */ }
  }, [])
  return <ThemeContext.Provider value={{ mode, setMode }}>{children}</ThemeContext.Provider>
}

/** Apply the saved mode before first paint on both public and admin routes. */
export const themeInitScript = `(function(){document.documentElement.setAttribute('data-theme','orbitahr');try{document.documentElement.classList.toggle('dark',localStorage.getItem('app-mode')==='dark');}catch(e){document.documentElement.classList.remove('dark');}})();`
