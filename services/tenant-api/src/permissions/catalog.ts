export interface PermissionDefinition {
  id: string;
  key: string;
  label: string;
  group: string;
}

export const CANONICAL_PERMISSIONS: PermissionDefinition[] = [
  // ── General ────────────────────────────────────────────────────────────────
  {
    id: '10000000-0000-0000-0000-000000000100',
    key: 'workspace:member',
    label: 'Workspace Member',
    group: 'General',
  },

  // ── Employees ──────────────────────────────────────────────────────────────
  {
    id: '10000000-0000-0000-0000-000000000101',
    key: 'employees:view',
    label: 'View Employees',
    group: 'Employees',
  },
  {
    id: '10000000-0000-0000-0000-000000000102',
    key: 'employees:view_details',
    label: 'View Employee Details',
    group: 'Employees',
  },
  {
    id: '10000000-0000-0000-0000-000000000103',
    key: 'employees:create',
    label: 'Create Employee',
    group: 'Employees',
  },
  {
    id: '10000000-0000-0000-0000-000000000104',
    key: 'employees:edit',
    label: 'Edit Employee',
    group: 'Employees',
  },
  {
    id: '10000000-0000-0000-0000-000000000105',
    key: 'employees:delete',
    label: 'Delete Employee',
    group: 'Employees',
  },
  {
    id: '10000000-0000-0000-0000-000000000106',
    key: 'employees:import',
    label: 'Import Employees',
    group: 'Employees',
  },
  {
    id: '10000000-0000-0000-0000-000000000107',
    key: 'employees:export',
    label: 'Export Employees',
    group: 'Employees',
  },

  // ── Attendance ─────────────────────────────────────────────────────────────
  {
    id: '10000000-0000-0000-0000-000000000002',
    key: 'attendance:view_own',
    label: 'View Own Attendance',
    group: 'Attendance',
  },
  {
    id: '10000000-0000-0000-0000-000000000003',
    key: 'attendance:view_team',
    label: 'View Team Attendance',
    group: 'Attendance',
  },
  {
    id: '10000000-0000-0000-0000-000000000004',
    key: 'attendance:view_all',
    label: 'View All Attendance',
    group: 'Attendance',
  },
  {
    id: '10000000-0000-0000-0000-000000000005',
    key: 'attendance:approve_team',
    label: 'Approve Team Attendance',
    group: 'Attendance',
  },
  {
    id: '10000000-0000-0000-0000-000000000006',
    key: 'attendance:approve_all',
    label: 'Approve All Attendance',
    group: 'Attendance',
  },
  {
    id: '10000000-0000-0000-0000-000000000110',
    key: 'attendance:create',
    label: 'Create Attendance Record',
    group: 'Attendance',
  },
  {
    id: '10000000-0000-0000-0000-000000000111',
    key: 'attendance:edit',
    label: 'Edit Attendance Record',
    group: 'Attendance',
  },
  {
    id: '10000000-0000-0000-0000-000000000112',
    key: 'attendance:delete',
    label: 'Delete Attendance Record',
    group: 'Attendance',
  },
  {
    id: '10000000-0000-0000-0000-000000000113',
    key: 'attendance:manage_rules',
    label: 'Manage Attendance Rules',
    group: 'Attendance',
  },

  // ── Leave ──────────────────────────────────────────────────────────────────
  {
    id: '10000000-0000-0000-0000-000000000007',
    key: 'leave:view_own',
    label: 'View Own Leave',
    group: 'Leave',
  },
  {
    id: '10000000-0000-0000-0000-000000000008',
    key: 'leave:view_team',
    label: 'View Team Leave',
    group: 'Leave',
  },
  {
    id: '10000000-0000-0000-0000-000000000009',
    key: 'leave:view_all',
    label: 'View All Leave',
    group: 'Leave',
  },
  {
    id: '10000000-0000-0000-0000-000000000010',
    key: 'leave:approve_team',
    label: 'Approve Team Leave',
    group: 'Leave',
  },
  {
    id: '10000000-0000-0000-0000-000000000011',
    key: 'leave:approve_all',
    label: 'Approve All Leave',
    group: 'Leave',
  },
  {
    id: '10000000-0000-0000-0000-000000000120',
    key: 'leave:create',
    label: 'Create Leave Request',
    group: 'Leave',
  },
  {
    id: '10000000-0000-0000-0000-000000000121',
    key: 'leave:edit',
    label: 'Edit Leave Request',
    group: 'Leave',
  },
  {
    id: '10000000-0000-0000-0000-000000000122',
    key: 'leave:delete',
    label: 'Delete Leave Request',
    group: 'Leave',
  },
  {
    id: '10000000-0000-0000-0000-000000000123',
    key: 'leave:manage_types',
    label: 'Manage Leave Types',
    group: 'Leave',
  },

  // ── Payroll ────────────────────────────────────────────────────────────────
  {
    id: '10000000-0000-0000-0000-000000000012',
    key: 'payroll:view_own',
    label: 'View Own Payroll',
    group: 'Payroll',
  },
  {
    id: '10000000-0000-0000-0000-000000000013',
    key: 'payroll:view_team',
    label: 'View Team Payroll',
    group: 'Payroll',
  },
  {
    id: '10000000-0000-0000-0000-000000000014',
    key: 'payroll:view_all',
    label: 'View All Payroll',
    group: 'Payroll',
  },
  {
    id: '10000000-0000-0000-0000-000000000130',
    key: 'payroll:create',
    label: 'Create Payroll',
    group: 'Payroll',
  },
  {
    id: '10000000-0000-0000-0000-000000000131',
    key: 'payroll:edit',
    label: 'Edit Payroll',
    group: 'Payroll',
  },
  {
    id: '10000000-0000-0000-0000-000000000132',
    key: 'payroll:delete',
    label: 'Delete Payroll',
    group: 'Payroll',
  },
  {
    id: '10000000-0000-0000-0000-000000000133',
    key: 'payroll:generate',
    label: 'Generate Payroll',
    group: 'Payroll',
  },
  {
    id: '10000000-0000-0000-0000-000000000134',
    key: 'payroll:process',
    label: 'Process Payroll',
    group: 'Payroll',
  },
  {
    id: '10000000-0000-0000-0000-000000000135',
    key: 'payroll:mark_paid',
    label: 'Mark Payroll Paid',
    group: 'Payroll',
  },
  {
    id: '10000000-0000-0000-0000-000000000136',
    key: 'payroll:send_emails',
    label: 'Send Payroll Emails',
    group: 'Payroll',
  },
  {
    id: '10000000-0000-0000-0000-000000000137',
    key: 'payroll:export',
    label: 'Export Payroll',
    group: 'Payroll',
  },

  // ── Jobs ───────────────────────────────────────────────────────────────────
  {
    id: '10000000-0000-0000-0000-000000000140',
    key: 'jobs:view',
    label: 'View Jobs',
    group: 'Jobs',
  },
  {
    id: '10000000-0000-0000-0000-000000000141',
    key: 'jobs:view_details',
    label: 'View Job Details',
    group: 'Jobs',
  },
  {
    id: '10000000-0000-0000-0000-000000000142',
    key: 'jobs:create',
    label: 'Create Job',
    group: 'Jobs',
  },
  {
    id: '10000000-0000-0000-0000-000000000143',
    key: 'jobs:edit',
    label: 'Edit Job',
    group: 'Jobs',
  },
  {
    id: '10000000-0000-0000-0000-000000000144',
    key: 'jobs:delete',
    label: 'Delete Job',
    group: 'Jobs',
  },
  {
    id: '10000000-0000-0000-0000-000000000145',
    key: 'jobs:publish',
    label: 'Publish Job',
    group: 'Jobs',
  },

  // ── Projects ───────────────────────────────────────────────────────────────
  {
    id: '10000000-0000-0000-0000-000000000018',
    key: 'projects:view',
    label: 'View Projects',
    group: 'Projects',
  },
  {
    id: '10000000-0000-0000-0000-000000000150',
    key: 'projects:create',
    label: 'Create Project',
    group: 'Projects',
  },
  {
    id: '10000000-0000-0000-0000-000000000151',
    key: 'projects:edit',
    label: 'Edit Project',
    group: 'Projects',
  },
  {
    id: '10000000-0000-0000-0000-000000000152',
    key: 'projects:delete',
    label: 'Delete Project',
    group: 'Projects',
  },

  // ── Assets ─────────────────────────────────────────────────────────────────
  {
    id: '10000000-0000-0000-0000-000000000020',
    key: 'assets:view',
    label: 'View Assets',
    group: 'Assets',
  },
  {
    id: '10000000-0000-0000-0000-000000000160',
    key: 'assets:create',
    label: 'Create Asset',
    group: 'Assets',
  },
  {
    id: '10000000-0000-0000-0000-000000000161',
    key: 'assets:edit',
    label: 'Edit Asset',
    group: 'Assets',
  },
  {
    id: '10000000-0000-0000-0000-000000000162',
    key: 'assets:delete',
    label: 'Delete Asset',
    group: 'Assets',
  },

  // ── Roles ──────────────────────────────────────────────────────────────────
  {
    id: '10000000-0000-0000-0000-000000000170',
    key: 'roles:view',
    label: 'View Roles',
    group: 'Roles',
  },
  {
    id: '10000000-0000-0000-0000-000000000171',
    key: 'roles:create',
    label: 'Create Role',
    group: 'Roles',
  },
  {
    id: '10000000-0000-0000-0000-000000000172',
    key: 'roles:edit',
    label: 'Edit Role',
    group: 'Roles',
  },
  {
    id: '10000000-0000-0000-0000-000000000173',
    key: 'roles:delete',
    label: 'Delete Role',
    group: 'Roles',
  },
  {
    id: '10000000-0000-0000-0000-000000000023',
    key: 'roles:manage',
    label: 'Manage Roles & Permissions',
    group: 'Roles',
  },

  // ── Settings ───────────────────────────────────────────────────────────────
  {
    id: '10000000-0000-0000-0000-000000000180',
    key: 'settings:view',
    label: 'View Settings',
    group: 'Settings',
  },
  {
    id: '10000000-0000-0000-0000-000000000181',
    key: 'settings:edit',
    label: 'Edit Settings',
    group: 'Settings',
  },

  // ── Offboarding ────────────────────────────────────────────────────────────
  {
    id: '10000000-0000-0000-0000-000000000190',
    key: 'offboarding:view',
    label: 'View Offboarding',
    group: 'Offboarding',
  },
  {
    id: '10000000-0000-0000-0000-000000000191',
    key: 'offboarding:create',
    label: 'Create Offboarding',
    group: 'Offboarding',
  },
  {
    id: '10000000-0000-0000-0000-000000000192',
    key: 'offboarding:edit',
    label: 'Edit Offboarding',
    group: 'Offboarding',
  },
  {
    id: '10000000-0000-0000-0000-000000000193',
    key: 'offboarding:delete',
    label: 'Delete Offboarding',
    group: 'Offboarding',
  },
  {
    id: '10000000-0000-0000-0000-000000000194',
    key: 'offboarding:process',
    label: 'Process Offboarding',
    group: 'Offboarding',
  },

  // ── Disciplinary ───────────────────────────────────────────────────────────
  {
    id: '10000000-0000-0000-0000-000000000200',
    key: 'disciplinary:view',
    label: 'View Disciplinary Actions',
    group: 'Disciplinary',
  },
  {
    id: '10000000-0000-0000-0000-000000000201',
    key: 'disciplinary:create',
    label: 'Create Disciplinary Action',
    group: 'Disciplinary',
  },
  {
    id: '10000000-0000-0000-0000-000000000202',
    key: 'disciplinary:edit',
    label: 'Edit Disciplinary Action',
    group: 'Disciplinary',
  },
  {
    id: '10000000-0000-0000-0000-000000000203',
    key: 'disciplinary:delete',
    label: 'Delete Disciplinary Action',
    group: 'Disciplinary',
  },

  // ── Expenses ───────────────────────────────────────────────────────────────
  {
    id: '10000000-0000-0000-0000-000000000210',
    key: 'expenses:view',
    label: 'View Expenses',
    group: 'Expenses',
  },
  {
    id: '10000000-0000-0000-0000-000000000211',
    key: 'expenses:create',
    label: 'Create Expense Claim',
    group: 'Expenses',
  },
  {
    id: '10000000-0000-0000-0000-000000000212',
    key: 'expenses:edit',
    label: 'Edit Expense Claim',
    group: 'Expenses',
  },
  {
    id: '10000000-0000-0000-0000-000000000213',
    key: 'expenses:delete',
    label: 'Delete Expense Claim',
    group: 'Expenses',
  },
  {
    id: '10000000-0000-0000-0000-000000000214',
    key: 'expenses:approve',
    label: 'Approve Expense Claim',
    group: 'Expenses',
  },

  // ── Compliance ─────────────────────────────────────────────────────────────
  {
    id: '10000000-0000-0000-0000-000000000220',
    key: 'compliance:view',
    label: 'View Compliance',
    group: 'Compliance',
  },
  {
    id: '10000000-0000-0000-0000-000000000221',
    key: 'compliance:create',
    label: 'Create Compliance Record',
    group: 'Compliance',
  },
  {
    id: '10000000-0000-0000-0000-000000000222',
    key: 'compliance:edit',
    label: 'Edit Compliance Record',
    group: 'Compliance',
  },
  {
    id: '10000000-0000-0000-0000-000000000223',
    key: 'compliance:delete',
    label: 'Delete Compliance Record',
    group: 'Compliance',
  },
];
