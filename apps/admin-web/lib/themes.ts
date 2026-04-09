export type ThemeId =
  | 'forest-ink'
  | 'arctic-ink'
  | 'ember-ink'
  | 'violet-ink'
  | 'rose-ink'
  | 'sage-light'
  | 'slate-light'

export interface ThemeConfig {
  id: ThemeId
  name: string
  preview: {
    background: string
    surface: string
    primary: string
    text: string
  }
}

export const themes: ThemeConfig[] = [
  {
    id: 'forest-ink',
    name: 'Forest Ink',
    preview: { background: '#080e0a', surface: '#0d1810', primary: '#4ade80', text: '#edf4ef' },
  },
  {
    id: 'arctic-ink',
    name: 'Arctic Ink',
    preview: { background: '#07090f', surface: '#0d1117', primary: '#38bdf8', text: '#e8f4fd' },
  },
  {
    id: 'ember-ink',
    name: 'Ember Ink',
    preview: { background: '#0c0a07', surface: '#141109', primary: '#fb923c', text: '#fdf4ec' },
  },
  {
    id: 'violet-ink',
    name: 'Violet Ink',
    preview: { background: '#09070f', surface: '#100d1a', primary: '#a78bfa', text: '#f2effe' },
  },
  {
    id: 'rose-ink',
    name: 'Rose Ink',
    preview: { background: '#0f0709', surface: '#180c0f', primary: '#fb7185', text: '#fef1f3' },
  },
  {
    id: 'sage-light',
    name: 'Sage Light',
    preview: { background: '#f4f9f5', surface: '#ffffff', primary: '#16a34a', text: '#080e0a' },
  },
  {
    id: 'slate-light',
    name: 'Slate Light',
    preview: { background: '#f8f9fc', surface: '#ffffff', primary: '#4f46e5', text: '#0f172a' },
  },
]

export const DEFAULT_THEME: ThemeId = 'forest-ink'
export const THEME_STORAGE_KEY = 'app-theme'
export const VALID_THEMES: ThemeId[] = themes.map(t => t.id)
