'use client';

import type { CmsTheme } from '@/lib/cms-theme';

export function CmsThemeFields({ theme, onChange }: { theme: CmsTheme; onChange: (update: (value: CmsTheme) => void) => void }) {
  return <>
    <fieldset className="cms-content-section cms-theme-settings"><legend>Brand colors</legend>
      <div className="cms-theme-color-grid">{([
        ['primary', 'Primary brand color'], ['accent', 'Accent / navy'], ['lightBackground', 'Light background'], ['lightSurface', 'Light cards and surfaces'], ['lightText', 'Light primary text'], ['lightMuted', 'Light secondary text'], ['lightBorder', 'Light borders'], ['darkPrimary', 'Dark mode primary'], ['darkBackground', 'Dark background'], ['darkSurface', 'Dark cards and surfaces'], ['darkText', 'Dark primary text'], ['darkMuted', 'Dark secondary text'], ['darkBorder', 'Dark borders'],
      ] as const).map(([key, label]) => <label className="cms-theme-color-field" key={key}><span>{label}</span><span className="cms-theme-color-control"><input aria-label={label} type="color" value={theme.colors[key]} onChange={(event) => onChange((value) => { value.colors[key] = event.target.value; })} /><code>{theme.colors[key]}</code></span></label>)}</div>
    </fieldset>
    <fieldset className="cms-content-section"><legend>Typography</legend><div className="cms-grid-2">
      <div className="cms-field"><label>Body font</label><select className="admin-input" value={theme.typography.bodyFont} onChange={(event) => onChange((value) => { value.typography.bodyFont = event.target.value as CmsTheme['typography']['bodyFont']; })}><option>Inter</option><option>Arial</option><option value="system-ui">System UI</option></select></div>
      <div className="cms-field"><label>Heading font</label><select className="admin-input" value={theme.typography.headingFont} onChange={(event) => onChange((value) => { value.typography.headingFont = event.target.value as CmsTheme['typography']['headingFont']; })}><option>DM Serif Display</option><option>Georgia</option><option>Inter</option></select></div>
      {([
        ['bodySize', 'Body size (px)', 12, 22, 1], ['bodyLineHeight', 'Body line height', 1.2, 2.2, 0.05], ['headingLineHeight', 'Heading line height', 0.9, 1.8, 0.05], ['h1Size', 'H1 maximum size (px)', 32, 88, 1], ['h2Size', 'H2 size (px)', 22, 56, 1],
      ] as const).map(([key, label, min, max, step]) => <div className="cms-field" key={key}><label>{label}</label><input className="admin-input" type="number" min={min} max={max} step={step} value={theme.typography[key]} onChange={(event) => onChange((value) => { value.typography[key] = Number(event.target.value) as never; })} /></div>)}
    </div></fieldset>
    <fieldset className="cms-content-section"><legend>Layout and component sizing</legend><div className="cms-grid-2">
      {([
        ['contentWidth', 'Content width (px)', 960, 1600, 16], ['sectionSpacing', 'Section spacing (px)', 32, 160, 4], ['cardPadding', 'Card padding (px)', 12, 48, 2], ['cardRadius', 'Card corner radius (px)', 0, 36, 1], ['buttonRadius', 'Button corner radius (px)', 0, 28, 1], ['buttonHeight', 'Button height (px)', 36, 64, 1],
      ] as const).map(([key, label, min, max, step]) => <div className="cms-field" key={key}><label>{label}</label><input className="admin-input" type="number" min={min} max={max} step={step} value={theme.layout[key]} onChange={(event) => onChange((value) => { value.layout[key] = Number(event.target.value) as never; })} /></div>)}
    </div></fieldset>
    <div className="cms-theme-preview"><div><span>Site-wide theme preview</span><strong>People, time, and payroll together.</strong><p>These tokens apply to every public website page after publishing.</p><button type="button" style={{ background: theme.colors.primary, borderRadius: `${theme.layout.buttonRadius}px`, minHeight: `${theme.layout.buttonHeight}px` }}>Primary button</button></div><div className="cms-theme-swatches"><i style={{ background: theme.colors.primary }} /><i style={{ background: theme.colors.accent }} /><i style={{ background: theme.colors.lightBackground }} /><i style={{ background: theme.colors.darkBackground }} /></div></div>
  </>;
}
