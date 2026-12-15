/**
 * Formats an amount using a currency's stored symbol directly, instead of
 * relying on Intl.NumberFormat's currency-code-based symbol guessing — so an
 * admin-edited custom symbol (Settings -> Currencies) is always respected.
 */
export function formatCurrency(amount: number | null | undefined, symbol: string = "$"): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return "—";
  const formatted = amount.toLocaleString("en-US", {
    // Whole amounts stay whole ($1,200); anything with cents shows both digits ($45.50, not $45.5).
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  });
  return `${symbol}${formatted}`;
}

/** Compact variant (e.g. $24.8K) for dashboard stat tiles. */
export function formatCurrencyCompact(amount: number | null | undefined, symbol: string = "$"): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return "—";
  const formatted = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(amount);
  return `${symbol}${formatted}`;
}

/**
 * Total of rows that may be in different currencies, one figure each: "$312 + ₨4,500".
 * Adding them into a single number would be meaningless. With `weight`, gives the
 * total divided by the summed weight instead (per hour, or an average with `() => 1`).
 */
export function formatTotals<T extends { currencySymbol: string | null }>(
  rows: T[],
  amount: (row: T) => number,
  baseSymbol: string,
  weight?: (row: T) => number,
): string {
  const bySymbol = new Map<string, { sum: number; weight: number }>();
  for (const row of rows) {
    const symbol = row.currencySymbol ?? baseSymbol;
    const entry = bySymbol.get(symbol) ?? { sum: 0, weight: 0 };
    entry.sum += amount(row);
    entry.weight += weight?.(row) ?? 0;
    bySymbol.set(symbol, entry);
  }
  if (bySymbol.size === 0) return formatCurrency(0, baseSymbol);
  return [...bySymbol]
    .map(([symbol, e]) => formatCurrency(Math.round(weight ? (e.weight > 0 ? e.sum / e.weight : 0) : e.sum), symbol))
    .join(" + ");
}
