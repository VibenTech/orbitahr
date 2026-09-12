/** Only emit CSS declarations, never selectors or arbitrary styles from config. */
export function isSafeChartToken(value: string): boolean {
  return /^[a-zA-Z0-9_-]+$/.test(value);
}

export function isSafeChartColor(value: string): boolean {
  const color = value.trim();
  return /^#[\da-f]{3,4}$/i.test(color) || /^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(color) ||
    /^[a-z]+$/i.test(color) || /^var\(--[a-zA-Z0-9_-]+\)$/.test(color) ||
    /^(?:rgb|rgba|hsl|hsla|oklch|oklab|lab|lch)\((?:[\d\s.,%/+\-]+|var\(--[a-zA-Z0-9_-]+\))\)$/.test(color);
}
