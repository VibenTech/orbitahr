import { useCurrencies } from "./use-entities";

/**
 * The tenant's base currency symbol — fallback wherever a row doesn't carry
 * its own currency (replacing the old hardcoded "$"/"USD" default).
 */
export function useBaseCurrency(): { symbol: string; code: string } {
  const { items: currencies } = useCurrencies();
  const base = (currencies as any[]).find((c) => c.isBase);
  return { symbol: base?.symbol ?? "$", code: base?.code ?? "USD" };
}
