'use client'

import { useState, useRef, useEffect } from 'react'
import { Palette, Check, Moon, Sun } from 'lucide-react'
import { themes } from '@/lib/themes'
import { useTheme } from './theme-provider'

export function ThemeSwitcher() {
  const { theme, mode, setTheme, setMode } = useTheme()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const active = themes.find(t => t.id === theme)
  const activePreview = active?.preview[mode]

  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', down)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key) }
  }, [open])

  function toggleMode() {
    setMode(mode === 'dark' ? 'light' : 'dark')
  }

  return (
    <div ref={ref} style={{ position: 'fixed', bottom: '1.5rem', right: '1.5rem', zIndex: 9999 }}>
      {/* Panel */}
      {open && (
        <div
          style={{
            position: 'absolute', bottom: 'calc(100% + 0.75rem)', right: 0,
            width: '17.5rem',
            background: 'var(--surface-raised, var(--surface))',
            border: '1px solid var(--border)',
            borderRadius: '1rem',
            padding: '1rem',
            boxShadow: '0 24px 64px rgba(0,0,0,0.55)',
          }}
          role="dialog" aria-label="Theme picker"
        >
          {/* Header: label + dark/light toggle */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <p style={{
              fontSize: '0.6875rem', fontWeight: 600, letterSpacing: '0.08em',
              textTransform: 'uppercase', color: 'var(--text-muted)',
              fontFamily: "'JetBrains Mono', monospace", margin: 0,
            }}>
              Theme
            </p>

            {/* Mode toggle pill */}
            <button
              onClick={toggleMode}
              aria-label={`Switch to ${mode === 'dark' ? 'light' : 'dark'} mode`}
              style={{
                display: 'flex', alignItems: 'center', gap: '0.3rem',
                padding: '0.25rem 0.625rem',
                borderRadius: '999px',
                border: '1px solid var(--border)',
                background: 'var(--surface)',
                color: 'var(--text-muted)',
                cursor: 'pointer', outline: 'none',
                fontSize: '0.6875rem', fontWeight: 500,
                fontFamily: "'JetBrains Mono', monospace",
                transition: 'color 0.2s, border-color 0.2s',
              }}
              onMouseEnter={e => {
                const el = e.currentTarget as HTMLElement
                el.style.color = 'var(--primary)'
                el.style.borderColor = 'var(--primary)'
              }}
              onMouseLeave={e => {
                const el = e.currentTarget as HTMLElement
                el.style.color = 'var(--text-muted)'
                el.style.borderColor = 'var(--border)'
              }}
            >
              {mode === 'dark'
                ? <><Moon size={11} /><span>Dark</span></>
                : <><Sun size={11} /><span>Light</span></>
              }
            </button>
          </div>

          {/* Theme grid — all 7 palettes, preview reflects current mode */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem' }}>
            {themes.map(t => {
              const isActive = t.id === theme
              const p = t.preview[mode]
              return (
                <button
                  key={t.id}
                  onClick={() => { setTheme(t.id); setOpen(false) }}
                  aria-pressed={isActive}
                  title={t.name}
                  style={{
                    position: 'relative', display: 'flex', flexDirection: 'column',
                    borderRadius: '0.625rem', overflow: 'hidden', cursor: 'pointer',
                    border: `1.5px solid ${isActive ? 'var(--primary)' : 'var(--border)'}`,
                    outline: 'none', padding: 0,
                    transition: 'border-color 0.2s, transform 0.15s',
                  }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = 'scale(1.05)' }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = '' }}
                >
                  {/* Background swatch */}
                  <div style={{ height: '2.25rem', background: p.background }} />
                  {/* Surface + accent bars */}
                  <div style={{ height: '1.25rem', background: p.surface, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '2px', padding: '0 4px' }}>
                    <div style={{ height: '3px', borderRadius: '2px', background: p.surface, border: '1px solid rgba(128,128,128,0.15)' }} />
                    <div style={{ height: '3px', borderRadius: '2px', background: p.primary }} />
                  </div>
                  {/* Active check */}
                  {isActive && (
                    <span style={{
                      position: 'absolute', top: '3px', right: '3px',
                      width: '14px', height: '14px', borderRadius: '50%',
                      background: 'var(--primary)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <Check size={8} color={activePreview?.background ?? '#000'} strokeWidth={3} />
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {/* Active label */}
          <p style={{ marginTop: '0.625rem', fontSize: '0.6875rem', color: 'var(--text-muted)', fontFamily: "'JetBrains Mono', monospace" }}>
            {active?.name ?? theme}
          </p>
        </div>
      )}

      {/* Trigger */}
      <button
        onClick={() => setOpen(v => !v)}
        aria-label={`Themes — ${active?.name ?? theme}`}
        aria-expanded={open}
        style={{
          width: '2.75rem', height: '2.75rem', borderRadius: '50%',
          background: 'var(--surface)', border: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'pointer', outline: 'none',
          boxShadow: open
            ? '0 0 0 2px var(--primary), 0 8px 32px rgba(0,0,0,0.45)'
            : '0 4px 20px rgba(0,0,0,0.4)',
          color: open ? 'var(--primary)' : 'var(--text-muted)',
          transition: 'box-shadow 0.2s, color 0.2s, transform 0.2s',
        }}
        onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = 'scale(1.08)' }}
        onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = '' }}
      >
        <Palette size={16} />
      </button>
    </div>
  )
}
