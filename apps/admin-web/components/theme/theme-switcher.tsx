'use client'

import { themes } from '@/lib/themes'
import { Check, Moon, Palette, Sun } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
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
            width: '21rem',
            background: 'var(--surface-raised, var(--surface))',
            border: '1px solid var(--border)',
            borderRadius: '1rem',
            padding: '1rem',
            boxShadow: '0 24px 64px rgba(0,0,0,0.55), 0 0 0 1px color-mix(in srgb, var(--primary) 8%, transparent)',
            animation: 'scale-in 0.25s var(--ease-spring) both',
            transformOrigin: 'bottom right',
          }}
          role="dialog" aria-label="Theme picker"
        >
          {/* Animated accent bar at top */}
          <div
            style={{
              position: 'absolute', top: 0, left: '1rem', right: '1rem',
              height: '1.5px',
              backgroundImage: 'var(--beam-gradient)',
              backgroundSize: '200% 100%',
              animation: 'color-flow 6s ease-in-out infinite',
              borderRadius: '999px',
              pointerEvents: 'none',
            }}
          />

          {/* Header: label + dark/light toggle */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.875rem' }}>
            <p style={{
              fontSize: '0.6875rem', fontWeight: 600, letterSpacing: '0.08em',
              textTransform: 'uppercase', color: 'var(--text-muted)',
              fontFamily: "'JetBrains Mono', monospace", margin: 0,
            }}>
              Palette
            </p>

            {/* Mode toggle — segmented slider */}
            <div
              role="group"
              aria-label="Color mode"
              style={{
                display: 'flex',
                position: 'relative',
                padding: '2px',
                borderRadius: '999px',
                border: '1px solid var(--border)',
                background: 'var(--surface)',
                fontSize: '0.6875rem', fontWeight: 500,
                fontFamily: "'JetBrains Mono', monospace",
              }}
            >
              {/* Sliding pill */}
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  top: 2, bottom: 2,
                  left: mode === 'light' ? '2px' : 'calc(50% + 0px)',
                  width: 'calc(50% - 2px)',
                  borderRadius: '999px',
                  background: 'linear-gradient(135deg, var(--primary), var(--accent-secondary, var(--primary-hover)))',
                  boxShadow: '0 2px 8px var(--primary-glow)',
                  transition: 'left 0.3s var(--ease-spring)',
                }}
              />
              <button
                onClick={() => setMode('light')}
                aria-pressed={mode === 'light'}
                style={{
                  position: 'relative', zIndex: 1,
                  display: 'flex', alignItems: 'center', gap: '0.25rem',
                  padding: '0.25rem 0.5rem',
                  border: 'none', background: 'transparent',
                  color: mode === 'light' ? 'var(--background)' : 'var(--text-muted)',
                  cursor: 'pointer', outline: 'none',
                  transition: 'color 0.25s',
                  fontFamily: 'inherit', fontSize: 'inherit', fontWeight: 'inherit',
                }}
              >
                <Sun size={11} /> Light
              </button>
              <button
                onClick={() => setMode('dark')}
                aria-pressed={mode === 'dark'}
                style={{
                  position: 'relative', zIndex: 1,
                  display: 'flex', alignItems: 'center', gap: '0.25rem',
                  padding: '0.25rem 0.5rem',
                  border: 'none', background: 'transparent',
                  color: mode === 'dark' ? 'var(--background)' : 'var(--text-muted)',
                  cursor: 'pointer', outline: 'none',
                  transition: 'color 0.25s',
                  fontFamily: 'inherit', fontSize: 'inherit', fontWeight: 'inherit',
                }}
              >
                <Moon size={11} /> Dark
              </button>
            </div>
          </div>

          {/* Theme grid — 5 cols × 2 rows = 10 palettes */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.5rem' }}>
            {themes.map((t, idx) => {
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
                    boxShadow: isActive ? '0 0 0 3px var(--primary-glow)' : 'none',
                    transition: 'border-color 0.25s, transform 0.2s var(--ease-spring), box-shadow 0.25s',
                    animation: 'scale-in 0.35s var(--ease-spring) both',
                    animationDelay: `${idx * 25}ms`,
                  }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = 'translateY(-2px) scale(1.04)' }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = '' }}
                >
                  {/* Background swatch */}
                  <div style={{ height: '2.25rem', background: p.background }} />
                  {/* Surface row + gradient bar */}
                  <div style={{ height: '1.25rem', background: p.surface, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '2px', padding: '0 4px' }}>
                    <div style={{ height: '3px', borderRadius: '2px', background: 'rgba(128,128,128,0.18)' }} />
                    <div
                      style={{
                        height: '3px',
                        borderRadius: '2px',
                        backgroundImage: `linear-gradient(90deg, ${p.primary}, ${p.text})`,
                        backgroundSize: '200% 100%',
                      }}
                    />
                  </div>
                  {/* Active check */}
                  {isActive && (
                    <span style={{
                      position: 'absolute', top: '3px', right: '3px',
                      width: '14px', height: '14px', borderRadius: '50%',
                      background: 'var(--primary)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      boxShadow: '0 0 8px var(--primary-glow)',
                      animation: 'scale-in 0.25s var(--ease-spring)',
                    }}>
                      <Check size={8} color={activePreview?.background ?? '#000'} strokeWidth={3} />
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {/* Active label */}
          <div style={{ marginTop: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <p style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', fontFamily: "'JetBrains Mono', monospace", margin: 0 }}>
              {active?.name ?? theme}
            </p>
            <p style={{
              fontSize: '0.625rem',
              color: 'var(--primary)',
              fontFamily: "'JetBrains Mono', monospace",
              letterSpacing: '0.08em',
              margin: 0,
              textTransform: 'uppercase',
            }}>
              {themes.length} themes
            </p>
          </div>
        </div>
      )}

      {/* Trigger */}
      <button
        onClick={() => setOpen(v => !v)}
        aria-label={`Themes — ${active?.name ?? theme}`}
        aria-expanded={open}
        style={{
          width: '2.75rem', height: '2.75rem', borderRadius: '50%',
          background: open
            ? 'linear-gradient(135deg, var(--primary), var(--accent-secondary, var(--primary-hover)))'
            : 'var(--surface)',
          border: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'pointer', outline: 'none',
          boxShadow: open
            ? '0 0 0 3px var(--primary-glow), 0 8px 32px rgba(0,0,0,0.45)'
            : '0 4px 20px rgba(0,0,0,0.3), 0 0 0 1px color-mix(in srgb, var(--primary) 10%, transparent)',
          color: open ? 'var(--background)' : 'var(--primary)',
          transition: 'box-shadow 0.25s, color 0.25s, transform 0.2s var(--ease-spring), background 0.3s',
        }}
        onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = 'scale(1.08) rotate(15deg)' }}
        onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = '' }}
      >
        <Palette size={16} />
      </button>
    </div>
  )
}
