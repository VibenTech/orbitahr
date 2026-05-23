export type ThemeId =
  | 'electric-indigo'
  | 'obsidian-gold'
  | 'midnight-rose'
  | 'carbon-cyan'
  | 'volcanic-slate'
  | 'forest-ink'
  | 'titanium-pearl'
  | 'aurora-violet'
  | 'sunset-coral'
  | 'arctic-mint'

export type ThemeMode = 'dark' | 'light' | 'system'

export interface ThemeConfig {
  id: ThemeId
  name: string
  preview: {
    dark:  { background: string; surface: string; primary: string; text: string }
    light: { background: string; surface: string; primary: string; text: string }
  }
}

export const themes: ThemeConfig[] = [
  {
    id: 'electric-indigo',
    name: 'Electric Indigo',
    preview: {
      dark:  { background: '#0a0f1e', surface: '#0f1629', primary: '#818cf8', text: '#e8edf8' },
      light: { background: '#f7f8fc', surface: '#ffffff', primary: '#6366f1', text: '#0a0f1e' },
    },
  },
  {
    id: 'obsidian-gold',
    name: 'Obsidian Gold',
    preview: {
      dark:  { background: '#0c0c0e', surface: '#141418', primary: '#f59e0b', text: '#f0ede8' },
      light: { background: '#faf8f4', surface: '#ffffff', primary: '#d97706', text: '#0c0c0e' },
    },
  },
  {
    id: 'midnight-rose',
    name: 'Midnight Rose',
    preview: {
      dark:  { background: '#0d0810', surface: '#150f1a', primary: '#e879a0', text: '#f2edf5' },
      light: { background: '#fdf6f9', surface: '#ffffff', primary: '#be185d', text: '#0d0810' },
    },
  },
  {
    id: 'carbon-cyan',
    name: 'Carbon Cyan',
    preview: {
      dark:  { background: '#080c10', surface: '#0d1520', primary: '#22d3ee', text: '#e8f4f8' },
      light: { background: '#f4f8fa', surface: '#ffffff', primary: '#0891b2', text: '#080c10' },
    },
  },
  {
    id: 'volcanic-slate',
    name: 'Volcanic Slate',
    preview: {
      dark:  { background: '#0e0c0b', surface: '#161310', primary: '#fb923c', text: '#f5f0eb' },
      light: { background: '#f9f6f2', surface: '#ffffff', primary: '#ea580c', text: '#0e0c0b' },
    },
  },
  {
    id: 'forest-ink',
    name: 'Forest Ink',
    preview: {
      dark:  { background: '#080e0a', surface: '#0d1810', primary: '#4ade80', text: '#edf4ef' },
      light: { background: '#f4f9f5', surface: '#ffffff', primary: '#16a34a', text: '#080e0a' },
    },
  },
  {
    id: 'titanium-pearl',
    name: 'Titanium Pearl',
    preview: {
      dark:  { background: '#09090f', surface: '#101018', primary: '#e2e8f0', text: '#f0f0f8' },
      light: { background: '#f8f9fb', surface: '#ffffff', primary: '#1e293b', text: '#09090f' },
    },
  },
  {
    id: 'aurora-violet',
    name: 'Aurora Violet',
    preview: {
      dark:  { background: '#0c0a18', surface: '#15102a', primary: '#a78bfa', text: '#ece8f8' },
      light: { background: '#f8f5ff', surface: '#ffffff', primary: '#7c3aed', text: '#0c0a18' },
    },
  },
  {
    id: 'sunset-coral',
    name: 'Sunset Coral',
    preview: {
      dark:  { background: '#100a0c', surface: '#1c1014', primary: '#fb7185', text: '#f8eaec' },
      light: { background: '#fff5f6', surface: '#ffffff', primary: '#e11d48', text: '#100a0c' },
    },
  },
  {
    id: 'arctic-mint',
    name: 'Arctic Mint',
    preview: {
      dark:  { background: '#06100e', surface: '#0a1a18', primary: '#5eead4', text: '#e6f5f2' },
      light: { background: '#f0fbf8', surface: '#ffffff', primary: '#0d9488', text: '#06100e' },
    },
  },
]

export const DEFAULT_THEME: ThemeId = 'electric-indigo'
export const DEFAULT_MODE: ThemeMode = 'light'
export const THEME_STORAGE_KEY = 'app-theme'
export const MODE_STORAGE_KEY  = 'app-mode'
export const VALID_THEMES: ThemeId[] = themes.map(t => t.id)
