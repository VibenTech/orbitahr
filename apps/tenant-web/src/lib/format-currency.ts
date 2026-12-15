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
