/** "Dec 14" for a calendar day stored as UTC midnight (Prisma `@db.Date`). */
export function shortDay(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}
