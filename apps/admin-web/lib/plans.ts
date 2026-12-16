/** Workspaces per package. Mirrors PLAN_WORKSPACE_LIMITS in packages/shared-types/src/index.ts. */
const PLAN_WORKSPACES = { FREE: 1, STARTER: 1, PROFESSIONAL: 2, GROWTH: 2, ENTERPRISE: 3 } as const;

/** Every package, for editing a company that may be on any of them. */
export const ALL_PLANS = Object.keys(PLAN_WORKSPACES) as (keyof typeof PLAN_WORKSPACES)[];

/** "GROWTH (2 workspaces)" */
export function planLabel(plan: string): string {
  const n = PLAN_WORKSPACES[plan as keyof typeof PLAN_WORKSPACES];
  return n === undefined ? plan : `${plan} (${n} workspace${n === 1 ? '' : 's'})`;
}
