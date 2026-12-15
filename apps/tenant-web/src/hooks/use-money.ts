import * as React from "react";
import { formatCurrency } from "@/lib/format-currency";
import { useBaseCurrency } from "./use-base-currency";

/** Formats an amount in the workspace's base currency, or in the row's own when it has one. */
export function useMoney(): (amount: number | null | undefined, symbol?: string | null) => string {
  const { symbol: base } = useBaseCurrency();
  return React.useCallback((amount, symbol) => formatCurrency(amount, symbol ?? base), [base]);
}
