'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { Palette, Check, Moon, Sun } from 'lucide-react'
import { themes } from '@/lib/themes'
import { useTheme } from './theme-provider'
import type { CSSProperties } from 'react'

export function ThemeSwitcher() {
  const { theme, mode, setTheme, setMode } = useTheme()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  const active = themes.find(t => t.id === theme)

  const closePanel = useCallback(() => {
    setOpen(false)
    queueMicrotask(() => triggerRef.current?.focus())
  }, [])

  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) closePanel()
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePanel()
    }
    document.addEventListener("mousedown", down)
    document.addEventListener("keydown", key)
    return () => {
      document.removeEventListener("mousedown", down)
      document.removeEventListener("keydown", key)
    }
  }, [open, closePanel])

  const toggleOpen = () => setOpen((v) => !v)

  return (
    <div ref={ref} className="fixed bottom-6 right-6 z-[9999]">
      {/* Panel */}
      {open && (
        <div
          className="absolute bottom-[calc(100%+0.75rem)] right-0 w-[21rem] bg-[var(--surface-raised,var(--card))] border border-border rounded-2xl p-4 shadow-[0_24px_64px_rgba(0,0,0,0.55)]"
          role="dialog"
          aria-label="Theme picker"
        >
          {/* Header: label + dark/light toggle */}
          <div className="flex items-center justify-between mb-3">
            <p className="m-0 font-mono text-[0.6875rem] font-semibold tracking-[0.08em] uppercase text-muted-foreground">
              Theme
            </p>

            {/* Mode toggle pill */}
            <button
              onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}
              aria-label={`Switch to ${mode === 'dark' ? 'light' : 'dark'} mode`}
              className="flex items-center gap-1 px-[0.625rem] py-1 rounded-full border border-border bg-card text-muted-foreground cursor-pointer outline-none font-mono text-[0.6875rem] font-medium transition-colors duration-200 hover:text-primary hover:border-primary"
            >
              {mode === 'dark'
                ? <><Moon size={11} /><span>Dark</span></>
                : <><Sun size={11} /><span>Light</span></>
              }
            </button>
          </div>

          {/* Theme grid — same palettes as admin-web (5×2) */}
          <div className="grid grid-cols-5 gap-2">
            {themes.map(t => {
              const isActive = t.id === theme
              // Determine preview mode for 'system'
              let previewMode: 'light' | 'dark' = mode === 'system' 
                ? (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
                : mode as 'light' | 'dark'
                
              const p = t.preview[previewMode]
              return (
                <button
                  key={t.id}
                  onClick={() => {
                    setTheme(t.id)
                    closePanel()
                  }}
                  aria-pressed={isActive}
                  title={t.name}
                  className={[
                    'relative flex flex-col rounded-[0.625rem] overflow-hidden cursor-pointer border-[1.5px] outline-none p-0',
                    'transition-[border-color,transform] duration-200 hover:scale-105',
                    isActive ? 'border-primary' : 'border-border',
                  ].join(' ')}
                >
                  {/* Background swatch — color set via CSS variable */}
                  <div
                    className="h-9 bg-[var(--swatch-bg)]"
                    style={{ '--swatch-bg': p.background } as CSSProperties}
                  />
                  {/* Surface + accent bars — colors set via CSS variables */}
                  <div
                    className="h-5 flex flex-col justify-center gap-[2px] px-1 bg-[var(--swatch-surface)]"
                    style={{ '--swatch-surface': p.surface } as CSSProperties}
                  >
                    <div className="h-[3px] rounded-sm bg-[var(--swatch-surface)] border border-black/[0.15]" />
                    <div
                      className="h-[3px] rounded-sm bg-[var(--swatch-primary)]"
                      style={{ '--swatch-primary': p.primary } as CSSProperties}
                    />
                  </div>
                  {/* Active check */}
                  {isActive && (
                    <span
                      className="absolute top-[3px] right-[3px] size-[14px] rounded-full bg-primary flex items-center justify-center text-[var(--swatch-check)]"
                      style={{ '--swatch-check': p.background } as CSSProperties}
                    >
                      <Check size={8} strokeWidth={3} />
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {/* Active theme label */}
          <p className="mt-[0.625rem] font-mono text-[0.6875rem] text-muted-foreground">
            {active?.name ?? theme}
          </p>
        </div>
      )}

      {/* Trigger */}
      <button
        ref={triggerRef}
        onClick={() => toggleOpen()}
        aria-label={`Themes — ${active?.name ?? theme}`}
        aria-expanded={open}
        className={[
          'size-11 rounded-full bg-card border border-border flex items-center justify-center cursor-pointer outline-none',
          'transition-[box-shadow,color,transform] duration-200 hover:scale-[1.08]',
          open
            ? 'text-primary shadow-[0_0_0_2px_var(--primary),0_8px_32px_rgba(0,0,0,0.45)]'
            : 'text-muted-foreground shadow-[0_4px_20px_rgba(0,0,0,0.4)]',
        ].join(' ')}
      >
        <Palette size={16} />
      </button>
    </div>
  )
}
