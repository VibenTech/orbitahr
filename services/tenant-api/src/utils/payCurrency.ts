import type { Prisma } from '@prisma/tenant-client';

/**
 * Select on Employee to learn which currency the person is paid in. Overtime and
 * leave payouts are worked out from salary, so they are in this currency, which
 * isn't always the workspace's base currency.
 */
export const PAY_CURRENCY_SELECT = {
  currency: { select: { symbol: true } },
  compensations: {
    where: { effectiveTo: null },
    orderBy: { effectiveFrom: 'desc' },
    take: 1,
    select: { currency: { select: { symbol: true } } },
  },
} satisfies Prisma.EmployeeSelect;

type WithPayCurrency = Prisma.EmployeeGetPayload<{ select: typeof PAY_CURRENCY_SELECT }>;

/** Null when neither the compensation record nor the employee names one: the base currency applies. */
export function payCurrencySymbol(employee: WithPayCurrency): string | null {
  return employee.compensations[0]?.currency?.symbol ?? employee.currency?.symbol ?? null;
}
