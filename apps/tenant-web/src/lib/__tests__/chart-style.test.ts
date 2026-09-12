/// <reference types="bun-types" />
import { describe, expect, it } from 'bun:test';
import { isSafeChartColor, isSafeChartToken } from '../chart-style';

describe('chart CSS configuration', () => {
  it('accepts existing theme variables, hex, named, RGB, HSL and OKLCH colors', () => {
    for (const color of ['#fff', '#11223344', 'red', 'transparent', 'rgb(1, 2, 3)', 'rgba(1, 2, 3, 0.5)', 'hsl(220 70% 50%)', 'oklch(0.55 0.18 255)', 'var(--chart-1)', 'hsl(var(--chart-1))']) {
      expect(isSafeChartColor(color)).toBe(true);
    }
  });
  it('rejects style breakout, extra declarations, URLs and escaped payloads', () => {
    for (const color of ['red; display:none', 'red} body{display:none}', '</style><script>alert(1)</script>', 'url(https://example.com)', 'expression(alert(1))', 'var(--x, url(x))', 'r\\65 d']) {
      expect(isSafeChartColor(color)).toBe(false);
    }
  });
  it('prevents selectors or declarations in chart IDs and series keys', () => {
    expect(isSafeChartToken('chart-revenue_2026')).toBe(true);
    for (const token of ['', 'id] body', 'x; color:red', '</style>', 'x\\]']) expect(isSafeChartToken(token)).toBe(false);
  });
});
