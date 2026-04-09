'use client'

import { useState, useRef, useEffect } from 'react'
import { Palette, Check } from 'lucide-react'
import { themes } from '@/lib/themes'
import { useTheme } from './theme-provider'

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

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

  const active = themes.find(t => t.id === theme)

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
          <p style={{
            fontSize: '0.6875rem', fontWeight: 600, letterSpacing: '0.08em',
            textTransform: 'uppercase', color: 'var(--text-muted)',
            fontFamily: "'JetBrains Mono', monospace", marginBottom: '0.75rem',
          }}>
            Theme
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem' }}>
            {themes.map(t => {
              const isActive = t.id === theme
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
                  {/* Background swatch — top 60% */}
                  <div style={{ height: '2.25rem', background: t.preview.background }} />
                  {/* Two bars — bottom 40% */}
                  <div style={{ height: '1.25rem', background: t.preview.surface, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '2px', padding: '0 4px' }}>
                    <div style={{ height: '3px', borderRadius: '2px', background: t.preview.surface, border: '1px solid rgba(255,255,255,0.1)' }} />
                    <div style={{ height: '3px', borderRadius: '2px', background: t.preview.primary }} />
                  </div>
                  {/* Active check */}
                  {isActive && (
                    <span style={{
                      position: 'absolute', top: '3px', right: '3px',
                      width: '14px', height: '14px', borderRadius: '50%',
                      background: 'var(--primary)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <Check size={8} color={t.preview.background} strokeWidth={3} />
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
