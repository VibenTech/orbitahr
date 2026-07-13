// Dev/demo seed for a tenant database on the enterprise schema
// (TenantConfig singleton + Workspace + WorkspaceMembership + RBAC v2).
// Idempotent — safe to run repeatedly against the same DB.
//
// Usage:  cd services/tenant-api && bun run db:seed
// Target: DATABASE_URL (falls back to TENANT_DEV_DATABASE_URL for local dev)

import { PrismaClient, type PermissionAction, type PermissionScope, type RbacModule } from '@prisma/tenant-client';
import {
  buildSystemRoles,
  SUPER_ADMIN_ROLE_NAME,
  type SeedRole,
  seedCurrencies,
  COUNTRY_SEED,
  CITY_SEED,
} from '@orbitahr/shared-types';
import bcrypt from 'bcryptjs';
import { payrollService } from '../services/payrollService';

if (!process.env.DATABASE_URL && process.env.TENANT_DEV_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TENANT_DEV_DATABASE_URL;
}

const prisma = new PrismaClient();

const TENANT_SLUG = process.env.TENANT_SLUG ?? 'dev';
const TENANT_NAME = process.env.TENANT_NAME ?? 'OrbitaHR Dev';
const WORKSPACE_SLUG = 'main';
const WORKSPACE_NAME = 'Main Workspace';
const DEMO_PASSWORD = 'password';

// ── Catalog → schema enum mapping ─────────────────────────────────────────
// The shared seed catalog still speaks lowercase ('view', 'own'|'team'|'all');
// the new schema stores enums. 'all' maps to WORKSPACE for regular roles —
// the Super Admin role gets ALL (and bypasses checks anyway).

function toAction(action: string): PermissionAction {
  return action.toUpperCase() as PermissionAction;
}

function toModule(module: string): RbacModule {
  return module.replace(/-/g, '_') as RbacModule;
}

function toScope(scope: string, roleName: string): PermissionScope {
  if (scope === 'own') return 'OWN';
  if (scope === 'team') return 'TEAM';
  return roleName === SUPER_ADMIN_ROLE_NAME ? 'ALL' : 'WORKSPACE';
}

function toFieldMode(mode: SeedRole['permissions'][number]['fieldMode']): 'ALL' | 'INCLUDE' | 'EXCLUDE' {
  if (mode === 'include') return 'INCLUDE';
  if (mode === 'exclude') return 'EXCLUDE';
  return 'ALL';
}

async function upsertRole(roleDef: SeedRole): Promise<string> {
  // System roles are ORGANIZATION-kind (workspaceId null → org-wide).
  let role = await prisma.role.findFirst({
    where: { workspaceId: null, name: roleDef.name },
    select: { id: true },
  });
  if (!role) {
    role = await prisma.role.create({
      data: {
        name: roleDef.name,
        kind: 'ORGANIZATION',
        description: roleDef.description,
        color: roleDef.color,
        isSystem: roleDef.isSystem,
      },
      select: { id: true },
    });
  }
  for (const p of roleDef.permissions) {
    const action = toAction(p.action);
    const module = toModule(p.module);
    const fieldMode = toFieldMode(p.fieldMode);
    const fieldList = p.fieldList ?? [];
    await prisma.permission.upsert({
      where: { roleId_module_action: { roleId: role.id, module, action } },
      update: { scope: toScope(p.scope, roleDef.name), fieldMode, fieldList },
      create: {
        roleId: role.id,
        module,
        action,
        scope: toScope(p.scope, roleDef.name),
        fieldMode,
        fieldList,
      },
    });
  }
  // Prune permissions that are no longer part of the catalog for this role
  await prisma.permission.deleteMany({
    where: {
      roleId: role.id,
      NOT: {
        OR: roleDef.permissions.map((p) => ({ module: toModule(p.module), action: toAction(p.action) })),
      },
    },
  });
  return role.id;
}

interface DemoUserSpec {
  email: string;
  name: string;
  firstName: string;
  lastName: string;
  roleName: string;
  jobTitle: string;
  departmentName: string;
  /** email of the manager's user (must be seeded earlier in the list) */
  managerEmail?: string;
}

const DEMO_USERS: DemoUserSpec[] = [
  {
    email: 'admin@orbitahr.app',
    name: 'Alex Admin',
    firstName: 'Alex',
    lastName: 'Admin',
    roleName: SUPER_ADMIN_ROLE_NAME,
    jobTitle: 'System Administrator',
    departmentName: 'Operations',
  },
  {
    email: 'hr@orbitahr.app',
    name: 'Hannah Reyes',
    firstName: 'Hannah',
    lastName: 'Reyes',
    roleName: 'HR Manager',
    jobTitle: 'HR Specialist',
    departmentName: 'HR',
  },
  {
    email: 'manager@orbitahr.app',
    name: 'Marcus Lee',
    firstName: 'Marcus',
    lastName: 'Lee',
    roleName: 'People Manager',
    jobTitle: 'Engineering Manager',
    departmentName: 'Engineering',
  },
  {
    email: 'employee@orbitahr.app',
    name: 'Emma Jones',
    firstName: 'Emma',
    lastName: 'Jones',
    roleName: 'Employee',
    jobTitle: 'Software Engineer',
    departmentName: 'Engineering',
    managerEmail: 'manager@orbitahr.app',
  },
];

async function main() {
  console.log('🌱 Seeding tenant database (enterprise schema)...');

  // ── TenantConfig (singleton, id = 1) ──────────────────────────────────
  await prisma.tenantConfig.upsert({
    where: { id: 1 },
    update: { name: TENANT_NAME, slug: TENANT_SLUG },
    create: { id: 1, name: TENANT_NAME, slug: TENANT_SLUG },
  });
  console.log(`✅ TenantConfig: ${TENANT_NAME} (${TENANT_SLUG})`);

  // ── Default workspace ─────────────────────────────────────────────────
  const workspace = await prisma.workspace.upsert({
    where: { slug: WORKSPACE_SLUG },
    update: { name: WORKSPACE_NAME, isDefault: true },
    create: { slug: WORKSPACE_SLUG, name: WORKSPACE_NAME, isDefault: true },
  });
  console.log(`✅ Workspace: ${workspace.name} (${workspace.slug})`);

  // ── Roles + permissions (org-wide system roles) ───────────────────────
  const roleIdsByName = new Map<string, string>();
  for (const roleDef of buildSystemRoles()) {
    roleIdsByName.set(roleDef.name, await upsertRole(roleDef));
  }
  console.log(`✅ Roles: ${[...roleIdsByName.keys()].join(', ')}`);

  // ── Departments ───────────────────────────────────────────────────────
  const departmentIdsByName = new Map<string, string>();
  for (const name of ['Engineering', 'HR', 'Finance', 'Operations']) {
    const dept = await prisma.department.upsert({
      where: { workspaceId_name: { workspaceId: workspace.id, name } },
      update: {},
      create: { workspaceId: workspace.id, name },
      select: { id: true },
    });
    departmentIdsByName.set(name, dept.id);
  }
  console.log('✅ Departments seeded');

  // ── Office ────────────────────────────────────────────────────────────
  await prisma.office.upsert({
    where: { workspaceId_name: { workspaceId: workspace.id, name: 'Headquarters' } },
    update: {},
    create: {
      workspaceId: workspace.id,
      name: 'Headquarters',
      city: 'Karachi',
      country: 'Pakistan',
      timezone: 'Asia/Karachi',
    },
  });

  // ── Currencies (tenant-global master data) ────────────────────────────
  await seedCurrencies(prisma);
  console.log('✅ Currencies seeded');

  // ── Countries & cities (tenant-global lookup data for address dropdowns)
  const countryIdByCode = new Map<string, string>();
  for (const c of COUNTRY_SEED) {
    const country = await prisma.country.upsert({
      where: { code: c.code },
      update: { name: c.name, phoneCode: c.phoneCode },
      create: { code: c.code, name: c.name, phoneCode: c.phoneCode },
    });
    countryIdByCode.set(c.code, country.id);
  }
  for (const c of CITY_SEED) {
    const countryId = countryIdByCode.get(c.countryCode);
    if (!countryId) continue;
    await prisma.city.upsert({
      where: { countryId_name: { countryId, name: c.name } },
      update: {},
      create: { name: c.name, countryId },
    });
  }
  console.log('✅ Countries & cities seeded');

  // ── Leave types (master data — rules live on LeavePolicy) ─────────────
  const annualLeave = await prisma.leaveType.upsert({
    where: { code: 'annual' },
    update: {},
    create: { code: 'annual', name: 'Annual Leave', isPaid: true, color: 'blue', sortOrder: 1 },
  });
  await prisma.leaveType.upsert({
    where: { code: 'sick' },
    update: {},
    create: { code: 'sick', name: 'Sick Leave', isPaid: true, color: 'red', sortOrder: 2 },
  });
  const annualPolicyExists = await prisma.leavePolicy.findFirst({
    where: { leaveTypeId: annualLeave.id, workspaceId: null, isActive: true },
    select: { id: true },
  });
  if (!annualPolicyExists) {
    await prisma.leavePolicy.create({
      data: {
        leaveTypeId: annualLeave.id,
        name: 'Annual Leave Policy',
        accrualBasis: 'MONTHLY',
        accrualRate: 2.08,
        carryOverLimit: 5,
        advanceNoticeDays: 7,
      },
    });
  }
  console.log('✅ Leave types + default policy seeded');

  // ── Overtime policy (tenant-wide default) ──────────────────────────────
  const overtimePolicyExists = await prisma.overtimePolicy.findFirst({
    where: { workspaceId: null, isActive: true },
    select: { id: true },
  });
  if (!overtimePolicyExists) {
    await prisma.overtimePolicy.create({
      data: {
        name: 'Standard Overtime Policy',
        dailyThresholdHours: 8,
        weeklyThresholdHours: 40,
        baseMultiplier: 1.5,
        weekendMultiplier: 2.0,
        holidayMultiplier: 2.5,
        requiresApproval: true,
        autoApproveMaxHours: 2,
        allowCompTime: true,
        compTimeRate: 1.5,
        compTimeExpiryDays: 90,
      },
    });
  }
  console.log('✅ Overtime policy seeded');

  // ── Users + memberships + employees + role assignments ────────────────
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const employeeIdsByEmail = new Map<string, string>();

  for (const spec of DEMO_USERS) {
    const roleId = roleIdsByName.get(spec.roleName);
    if (!roleId) throw new Error(`Role not seeded: ${spec.roleName}`);

    const departmentId = departmentIdsByName.get(spec.departmentName);
    if (!departmentId) throw new Error(`Department not seeded: ${spec.departmentName}`);

    const user = await prisma.user.upsert({
      where: { email: spec.email },
      update: { name: spec.name, status: 'ACTIVE', passwordHash },
      create: {
        email: spec.email,
        passwordHash,
        name: spec.name,
        status: 'ACTIVE',
      },
    });

    const membership = await prisma.workspaceMembership.upsert({
      where: { userId_workspaceId: { userId: user.id, workspaceId: workspace.id } },
      update: { status: 'ACTIVE', isDefault: true },
      create: { userId: user.id, workspaceId: workspace.id, status: 'ACTIVE', isDefault: true },
    });

    // Org-wide assignment (workspaceId null) — compound unique with null
    // can't be upserted, so find-then-create.
    const existingAssignment = await prisma.roleAssignment.findFirst({
      where: { userId: user.id, roleId, workspaceId: null },
      select: { id: true },
    });
    if (!existingAssignment) {
      await prisma.roleAssignment.create({ data: { userId: user.id, roleId } });
    }

    const managerEmployeeId = spec.managerEmail
      ? employeeIdsByEmail.get(spec.managerEmail)
      : undefined;

    const employee = await prisma.employee.upsert({
      where: { workspaceId_userId: { workspaceId: workspace.id, userId: user.id } },
      update: {
        firstName: spec.firstName,
        lastName: spec.lastName,
        jobTitle: spec.jobTitle,
        departmentId,
        managerId: managerEmployeeId ?? null,
        membershipId: membership.id,
      },
      create: {
        workspaceId: workspace.id,
        userId: user.id,
        membershipId: membership.id,
        firstName: spec.firstName,
        lastName: spec.lastName,
        email: spec.email,
        phone: '+92 300 1234567',
        jobTitle: spec.jobTitle,
        departmentId,
        managerId: managerEmployeeId,
        status: 'ACTIVE',
        startDate: new Date('2025-01-06'),
        location: 'Karachi, Pakistan',
        salary: 500000,
      },
    });
    employeeIdsByEmail.set(spec.email, employee.id);
  }
  // Permission caches may be stale after role re-seeding
  await prisma.effectivePermissionCache.deleteMany({});
  console.log('✅ Users + memberships + employees seeded');

  // ── Sample holidays ───────────────────────────────────────────────────
  const holidayCount = await prisma.holiday.count({ where: { workspaceId: workspace.id } });
  if (holidayCount === 0) {
    await prisma.holiday.createMany({
      data: [
        { workspaceId: workspace.id, name: 'New Year', date: new Date('2026-01-01'), type: 'PUBLIC' },
        { workspaceId: workspace.id, name: 'Independence Day', date: new Date('2026-08-14'), type: 'PUBLIC' },
      ],
    });
  }

  // ── Demo dashboard content ────────────────────────────────────────────
  // Birthdays within the next 30 days (year part is irrelevant for birthdays)
  const today = new Date();
  const dobIn = (daysFromNow: number, yearsOld: number) => {
    const d = new Date(today.getTime() + daysFromNow * 86_400_000);
    return new Date(Date.UTC(d.getFullYear() - yearsOld, d.getMonth(), d.getDate()));
  };
  await prisma.employee.updateMany({
    where: { workspaceId: workspace.id, email: 'hr@orbitahr.app' },
    data: { dateOfBirth: dobIn(5, 31) },
  });
  await prisma.employee.updateMany({
    where: { workspaceId: workspace.id, email: 'employee@orbitahr.app' },
    data: { dateOfBirth: dobIn(12, 27) },
  });

  // Today's attendance: admin + employee present, hr late, manager on approved leave
  const dayStart = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
  const at = (h: number, m: number) => new Date(dayStart.getTime() + (h * 60 + m) * 60_000);
  const attendanceSpecs: Array<{ email: string; status: 'PRESENT' | 'LATE'; checkIn: [number, number] }> = [
    { email: 'admin@orbitahr.app', status: 'PRESENT', checkIn: [8, 55] },
    { email: 'hr@orbitahr.app', status: 'LATE', checkIn: [9, 40] },
    { email: 'employee@orbitahr.app', status: 'PRESENT', checkIn: [9, 2] },
  ];
  for (const spec of attendanceSpecs) {
    const employeeId = employeeIdsByEmail.get(spec.email);
    if (!employeeId) continue;
    await prisma.attendance.upsert({
      where: { employeeId_date: { employeeId, date: dayStart } },
      update: { status: spec.status },
      create: {
        workspaceId: workspace.id,
        employeeId,
        date: dayStart,
        status: spec.status,
        checkIn: at(spec.checkIn[0], spec.checkIn[1]),
        source: 'WEB',
        isLate: spec.status === 'LATE',
      },
    });
  }

  const managerEmployeeId = employeeIdsByEmail.get('manager@orbitahr.app');
  const employeeEmployeeId = employeeIdsByEmail.get('employee@orbitahr.app');
  if (managerEmployeeId && (await prisma.leaveRequest.count({ where: { employeeId: managerEmployeeId } })) === 0) {
    await prisma.leaveRequest.create({
      data: {
        workspaceId: workspace.id,
        employeeId: managerEmployeeId,
        leaveTypeId: annualLeave.id,
        startDate: dayStart,
        endDate: new Date(dayStart.getTime() + 86_400_000),
        days: 2,
        status: 'APPROVED',
        reason: 'Family time',
      },
    });
  }
  // One pending request so the approvals KPI has something to show
  if (
    employeeEmployeeId &&
    (await prisma.leaveRequest.count({ where: { employeeId: employeeEmployeeId, status: { in: ['PENDING', 'PENDING_MANAGER', 'PENDING_HR'] } } })) === 0
  ) {
    await prisma.leaveRequest.create({
      data: {
        workspaceId: workspace.id,
        employeeId: employeeEmployeeId,
        leaveTypeId: annualLeave.id,
        startDate: new Date(dayStart.getTime() + 7 * 86_400_000),
        endDate: new Date(dayStart.getTime() + 9 * 86_400_000),
        days: 3,
        // Demo employee reports to the demo manager (see managerId above) — starts awaiting manager sign-off.
        status: 'PENDING_MANAGER',
        reason: 'Short trip',
      },
    });
  }

  // Latest payroll run + a published announcement
  if ((await prisma.payrollRun.count({ where: { workspaceId: workspace.id } })) === 0) {
    await prisma.payrollRun.create({
      data: {
        workspaceId: workspace.id,
        period: today.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        status: 'DRAFT',
        runDate: new Date(today.getFullYear(), today.getMonth(), 28),
        employeeCount: DEMO_USERS.length,
      },
    });
  }
  if ((await prisma.announcement.count({ where: { workspaceId: workspace.id } })) === 0) {
    await prisma.announcement.create({
      data: {
        workspaceId: workspace.id,
        title: 'Welcome to the new OrbitaHR',
        category: 'news',
        body: 'The new dashboard is live — panels are configurable per role under Settings → Configure panels.',
        status: 'PUBLISHED',
        pinToTop: true,
      },
    });
  }
  console.log('✅ Demo dashboard data seeded');

  // ── Expenses (categories + demo rows) ─────────────────────────────────
  const expenseCategoryIds = new Map<string, string>();
  for (const [code, name] of [
    ['travel', 'Travel'], ['meals', 'Meals & Entertainment'], ['equipment', 'Equipment'],
    ['software', 'Software & Subscriptions'], ['training', 'Training'], ['other', 'Other'],
  ] as const) {
    const category = await prisma.expenseCategory.upsert({
      where: { code },
      update: {},
      create: { code, name },
      select: { id: true },
    });
    expenseCategoryIds.set(code, category.id);
  }
  if (employeeEmployeeId && (await prisma.expense.count({ where: { employeeId: employeeEmployeeId } })) === 0) {
    await prisma.expense.create({
      data: {
        workspaceId: workspace.id,
        employeeId: employeeEmployeeId,
        categoryId: expenseCategoryIds.get('software')!,
        amount: 4999,
        date: dayStart,
        merchant: 'Figma',
        description: 'Design tool subscription',
        hasReceipt: true,
        status: 'PENDING',
      },
    });
  }
  if (managerEmployeeId && (await prisma.expense.count({ where: { employeeId: managerEmployeeId } })) === 0) {
    await prisma.expense.create({
      data: {
        workspaceId: workspace.id,
        employeeId: managerEmployeeId,
        categoryId: expenseCategoryIds.get('travel')!,
        amount: 32000,
        date: new Date(dayStart.getTime() - 3 * 86_400_000),
        merchant: 'Delta Airlines',
        description: 'Client site visit',
        hasReceipt: true,
        status: 'APPROVED',
      },
    });
  }
  console.log('✅ Expense categories + demo expenses seeded');

  // ── Leave encashment (needs a funded balance for the requester) ───────
  const currentYear = today.getFullYear();
  if (employeeEmployeeId) {
    const balance = await prisma.leaveBalance.upsert({
      where: { employeeId_leaveTypeId_year: { employeeId: employeeEmployeeId, leaveTypeId: annualLeave.id, year: currentYear } },
      update: {},
      create: {
        workspaceId: workspace.id, employeeId: employeeEmployeeId, leaveTypeId: annualLeave.id, year: currentYear,
        allocated: 12, used: 0, carryOver: 0, remaining: 12,
      },
    });
    if (Number(balance.remaining) < 5) {
      await prisma.leaveBalance.update({ where: { id: balance.id }, data: { remaining: 12, allocated: 12, used: 0 } });
    }
    if ((await prisma.leaveEncashment.count({ where: { employeeId: employeeEmployeeId } })) === 0) {
      await prisma.leaveEncashment.create({
        data: {
          workspaceId: workspace.id, employeeId: employeeEmployeeId, leaveTypeId: annualLeave.id,
          days: 3, ratePerDay: 15000, amount: 45000, status: 'PENDING',
        },
      });
    }
  }
  console.log('✅ Leave encashment demo request seeded');

  // ── Benefits ────────────────────────────────────────────────────────
  const healthPlan = await prisma.benefitPlan.upsert({
    where: { workspaceId_name: { workspaceId: workspace.id, name: 'Standard Health Plan' } },
    update: {},
    create: { workspaceId: workspace.id, name: 'Standard Health Plan', type: 'HEALTH', provider: 'Acme Insurance', tier: 'standard', premium: 25000, coverage: 5000000 },
  });
  await prisma.benefitPlan.upsert({
    where: { workspaceId_name: { workspaceId: workspace.id, name: 'Dental Care' } },
    update: {},
    create: { workspaceId: workspace.id, name: 'Dental Care', type: 'DENTAL', provider: 'Acme Insurance', tier: 'standard', premium: 8000, coverage: 500000 },
  });
  await prisma.benefitPlan.upsert({
    where: { workspaceId_name: { workspaceId: workspace.id, name: '401(k) Retirement' } },
    update: {},
    create: { workspaceId: workspace.id, name: '401(k) Retirement', type: 'RETIREMENT_401K', provider: 'Fidelity', tier: 'standard', premium: 0, coverage: 0 },
  });
  if (employeeEmployeeId) {
    await prisma.benefitEnrollment.upsert({
      where: { benefitPlanId_employeeId_effectiveDate: { benefitPlanId: healthPlan.id, employeeId: employeeEmployeeId, effectiveDate: dayStart } },
      update: {},
      create: { benefitPlanId: healthPlan.id, employeeId: employeeEmployeeId, dependents: 0, effectiveDate: dayStart, status: 'ACTIVE' },
    });
  }
  console.log('✅ Benefit plans + demo enrollment seeded');

  // ── Payroll: components, structure, tax scheme, compensation, one run ─
  const componentDefs = [
    { code: 'basic', name: 'Basic Salary', type: 'EARNING', calcType: 'FIXED' as const },
    { code: 'hra', name: 'HRA', type: 'EARNING', calcType: 'PERCENT_OF_BASE' as const, defaultPercent: 40 },
    { code: 'transport', name: 'Transport Allowance', type: 'EARNING', calcType: 'FIXED' as const, defaultAmount: 22000 },
    { code: 'income_tax', name: 'Income Tax', type: 'TAX', calcType: 'PROGRESSIVE' as const },
  ] as const;
  const taxScheme = await prisma.taxScheme.upsert({
    where: { workspaceId_name: { workspaceId: workspace.id, name: 'Standard Income Tax' } },
    update: {},
    create: { workspaceId: workspace.id, name: 'Standard Income Tax' },
  });
  if ((await prisma.taxBracket.count({ where: { schemeId: taxScheme.id } })) === 0) {
    await prisma.taxBracket.createMany({
      data: [
        { schemeId: taxScheme.id, lowerBound: 0, upperBound: 60000_00, ratePercent: 0 },
        { schemeId: taxScheme.id, lowerBound: 60000_00, upperBound: 120000_00, ratePercent: 10 },
        { schemeId: taxScheme.id, lowerBound: 120000_00, upperBound: null, ratePercent: 22 },
      ],
    });
  }
  const componentIds = new Map<string, string>();
  for (const c of componentDefs) {
    const component = await prisma.payrollComponent.upsert({
      where: { code: c.code },
      update: {},
      create: {
        code: c.code, name: c.name, type: c.type, calcType: c.calcType,
        defaultAmount: 'defaultAmount' in c ? c.defaultAmount : undefined,
        defaultPercent: 'defaultPercent' in c ? c.defaultPercent : undefined,
        taxSchemeId: c.calcType === 'PROGRESSIVE' ? taxScheme.id : undefined,
        taxable: c.type !== 'TAX',
      },
      select: { id: true },
    });
    componentIds.set(c.code, component.id);
  }
  const structure = await prisma.salaryStructure.upsert({
    where: { workspaceId_name: { workspaceId: workspace.id, name: 'Standard Structure' } },
    update: {},
    create: { workspaceId: workspace.id, name: 'Standard Structure' },
  });
  if ((await prisma.salaryStructureComponent.count({ where: { structureId: structure.id } })) === 0) {
    await prisma.salaryStructureComponent.createMany({
      data: componentDefs.map((c, i) => ({ structureId: structure.id, componentId: componentIds.get(c.code)!, sortOrder: i })),
    });
  }
  const compensationSpecs: Array<{ email: string; baseSalary: number }> = [
    { email: 'admin@orbitahr.app', baseSalary: 900000 },
    { email: 'hr@orbitahr.app', baseSalary: 650000 },
    { email: 'manager@orbitahr.app', baseSalary: 750000 },
    { email: 'employee@orbitahr.app', baseSalary: 500000 },
  ];
  for (const spec of compensationSpecs) {
    const employeeId = employeeIdsByEmail.get(spec.email);
    if (!employeeId) continue;
    const hasOpenComp = await prisma.employeeCompensation.findFirst({ where: { employeeId, effectiveTo: null }, select: { id: true } });
    if (!hasOpenComp) {
      await prisma.employeeCompensation.create({
        data: {
          workspaceId: workspace.id, employeeId, structureId: structure.id,
          baseSalary: spec.baseSalary, payFrequency: 'MONTHLY', effectiveFrom: new Date('2025-01-06'),
        },
      });
    }
  }
  console.log('✅ Payroll components + structure + tax scheme + compensation seeded');

  const existingRun = await prisma.payrollRun.findFirst({ where: { workspaceId: workspace.id }, select: { id: true, status: true } });
  if (existingRun && existingRun.status === 'DRAFT') {
    await payrollService.generate(existingRun.id, workspace.id, prisma);
    console.log('✅ Demo payroll run generated with payslip line items');
  }

  console.log('\n🎉 Seeding complete. Demo logins (password for all: "password"):');
  for (const spec of DEMO_USERS) {
    console.log(`   ${spec.roleName.padEnd(14)} ${spec.email}`);
  }
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
