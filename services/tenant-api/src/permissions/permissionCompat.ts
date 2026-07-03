/**
 * Backward compatibility mapping for deprecated coarse permissions.
 * Maps deprecated permission keys to arrays of their replacement granular keys.
 * This is used for runtime dual-grant checks to avoid breaking any custom/legacy roles.
 */
export const permissionCompat: Record<string, string[]> = {
  'employees:manage': [
    'employees:view',
    'employees:view_details',
    'employees:create',
    'employees:edit',
    'employees:delete',
    'employees:import',
    'employees:export',
  ],
  'payroll:manage': [
    'payroll:view_own',
    'payroll:view_team',
    'payroll:view_all',
    'payroll:create',
    'payroll:edit',
    'payroll:delete',
    'payroll:generate',
    'payroll:process',
    'payroll:mark_paid',
    'payroll:send_emails',
    'payroll:export',
  ],
  'jobs:manage': [
    'jobs:view',
    'jobs:view_details',
    'jobs:create',
    'jobs:edit',
    'jobs:delete',
    'jobs:publish',
  ],
  'settings:manage': [
    'settings:view',
    'settings:edit',
  ],
  'projects:manage': [
    'projects:view',
    'projects:create',
    'projects:edit',
    'projects:delete',
  ],
  'assets:manage': [
    'assets:view',
    'assets:create',
    'assets:edit',
    'assets:delete',
  ],
  'roles:manage': [
    'roles:view',
    'roles:create',
    'roles:edit',
    'roles:delete',
    'roles:manage',
  ],
};

/**
 * Checks if a user holding `userPermissions` satisfies a check for `requiredPermission`,
 * respecting the compatibility map for deprecated coarse permissions (dual-grant).
 */
export function hasCompatPermission(userPermissions: string[], requiredPermission: string): boolean {
  if (userPermissions.includes(requiredPermission)) {
    return true;
  }

  // Check if any of the user's permissions maps to the required permission
  for (const userPerm of userPermissions) {
    const granular = permissionCompat[userPerm];
    if (granular && granular.includes(requiredPermission)) {
      return true;
    }
  }

  return false;
}
