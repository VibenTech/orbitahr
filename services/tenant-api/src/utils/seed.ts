// Dev/demo seed for a tenant database on the enterprise schema
// (TenantConfig singleton + Workspace + WorkspaceMembership + RBAC v2 + Full Modules).
// Idempotent — safe to run repeatedly against the same DB.
//
// Usage:  cd services/tenant-api && bun run db:seed
// Target: DATABASE_URL (falls back to TENANT_DEV_DATABASE_URL for local dev)

import {
  PrismaClient,
  type PermissionAction,
  type PermissionScope,
  type RbacModule,
  JobLevel,
  AssetStatus,
  OnboardingStatus,
  OffboardingStatus,
  OffboardingReason,
  JobStatus,
  InterviewType,
  InterviewStatus,
  ProjectStatus,
  Priority,
  PolicyStatus,
  ChannelType,
  SurveyStatus,
  CaseSeverity,
  DisciplinaryStatus,
  OneOnOneStatus,
} from '@prisma/tenant-client';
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
import { seedFieldPolicies } from '../../scripts/seedFieldPolicies';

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

  // ── Field Policies Parity ──────────────────────────────────────────────
  await seedFieldPolicies(prisma);
  console.log('✅ Field policies seeded');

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

  // ── Positions (Job Titles / Roles hierarchy) ───────────────────────────
  const positionSpecs = [
    { name: 'System Administrator', description: 'System Operations & Infrastructure Administrator' },
    { name: 'HR Specialist', description: 'Human Resources Management & Compliance Specialist' },
    { name: 'Engineering Manager', description: 'Engineering Team Leader & Architect' },
    { name: 'Software Engineer', description: 'Full Stack & Software Systems Engineer' },
  ];
  const positionIdsByName = new Map<string, string>();
  for (const posSpec of positionSpecs) {
    const pos = await prisma.position.upsert({
      where: { name: posSpec.name },
      update: { description: posSpec.description },
      create: {
        name: posSpec.name,
        description: posSpec.description,
      },
    });
    positionIdsByName.set(posSpec.name, pos.id);
  }
  console.log('✅ Positions seeded');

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

  // ── Countries & cities ────────────────────────────────────────────────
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

  // ── Leave types + policies ─────────────────────────────────────────────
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

  // ── Overtime policy ───────────────────────────────────────────────────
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

  // ── Shift Templates & Schedules ────────────────────────────────────────
  const shiftTemplate = await prisma.shiftTemplate.upsert({
    where: { workspaceId_name: { workspaceId: workspace.id, name: 'Standard Day Shift' } },
    update: {},
    create: {
      workspaceId: workspace.id,
      name: 'Standard Day Shift',
      description: 'Standard 9 to 5 daytime work hours',
      icon: 'Sun',
      tone: 'primary',
      cycleWeeks: 1,
      slots: [{ name: 'Day Shift', startTime: '09:00', endTime: '17:00', headcount: 10 }],
      isActive: true,
    },
  });
  console.log('✅ Shift template seeded');

  // ── Users + memberships + employees + role assignments ────────────────
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const employeeIdsByEmail = new Map<string, string>();

  for (const spec of DEMO_USERS) {
    const roleId = roleIdsByName.get(spec.roleName);
    if (!roleId) throw new Error(`Role not seeded: ${spec.roleName}`);

    const departmentId = departmentIdsByName.get(spec.departmentName);
    if (!departmentId) throw new Error(`Department not seeded: ${spec.departmentName}`);

    const positionId = positionIdsByName.get(spec.jobTitle) ?? null;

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
        positionId,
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
        positionId,
        managerId: managerEmployeeId,
        status: 'ACTIVE',
        startDate: new Date('2025-01-06'),
        location: 'Karachi, Pakistan',
        salary: 500000,
      },
    });
    employeeIdsByEmail.set(spec.email, employee.id);
  }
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

  // ── Demo dashboard content + Attendance + Punch Events ─────────────────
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

    // Seed corresponding PunchEvent
    const punchTime = at(spec.checkIn[0], spec.checkIn[1]);
    const existingPunch = await prisma.punchEvent.findFirst({
      where: { workspaceId: workspace.id, employeeId, punchType: 'CHECK_IN', punchTime },
    });
    if (!existingPunch) {
      await prisma.punchEvent.create({
        data: {
          workspaceId: workspace.id,
          employeeId,
          punchTime,
          punchType: 'CHECK_IN',
          source: 'WEB',
          punchMethod: 'PIN',
          punchState: 'MATCHED',
        },
      });
    }
  }

  const managerEmployeeId = employeeIdsByEmail.get('manager@orbitahr.app');
  const employeeEmployeeId = employeeIdsByEmail.get('employee@orbitahr.app');
  const hrEmployeeId = employeeIdsByEmail.get('hr@orbitahr.app');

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
        status: 'PENDING_MANAGER',
        reason: 'Short trip',
      },
    });
  }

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
  console.log('✅ Demo dashboard + attendance data seeded');

  // ── Expenses ──────────────────────────────────────────────────────────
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

  // ── Leave encashment ──────────────────────────────────────────────────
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

  // ── Benefits ──────────────────────────────────────────────────────────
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

  // ── Payroll: components, structure, tax scheme, compensation ───────────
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

  // ── Asset Categories + Assets ──────────────────────────────────────────
  const assetCategoryIds = new Map<string, string>();
  let sortIdx = 1;
  for (const [code, name] of [
    ['laptops', 'Laptops & Workstations'],
    ['monitors', 'Monitors & Displays'],
    ['accessories', 'Peripherals & Accessories'],
  ] as const) {
    const cat = await prisma.assetCategory.upsert({
      where: { code },
      update: { name, sortOrder: sortIdx },
      create: { code, name, sortOrder: sortIdx },
    });
    assetCategoryIds.set(code, cat.id);
    sortIdx += 1;
  }

  if (employeeEmployeeId) {
    const laptopCatId = assetCategoryIds.get('laptops')!;
    const existingAsset = await prisma.asset.findUnique({
      where: { workspaceId_tag: { workspaceId: workspace.id, tag: 'AST-001' } },
    });
    if (!existingAsset) {
      await prisma.asset.create({
        data: {
          workspaceId: workspace.id,
          tag: 'AST-001',
          name: 'MacBook Pro M3 16"',
          categoryId: laptopCatId,
          serial: 'C02G1234MD6R',
          assignedToEmployeeId: employeeEmployeeId,
          status: 'ASSIGNED',
          value: 250000,
          purchaseCost: 250000,
          purchaseDate: new Date('2025-01-10'),
          assignedAt: new Date('2025-01-10'),
        },
      });
    }
  }
  console.log('✅ Asset categories & demo assets seeded');

  // ── Onboarding & Offboarding Templates & Processes ─────────────────────
  await prisma.onboardingTemplate.upsert({
    where: { workspaceId_name: { workspaceId: workspace.id, name: 'Engineering Onboarding' } },
    update: {},
    create: {
      workspaceId: workspace.id,
      name: 'Engineering Onboarding',
      description: 'Standard technical onboarding workflow',
      stagesCount: 3,
      duration: '2 weeks',
      tasksCount: 4,
    },
  });

  if (employeeEmployeeId) {
    const existingProc = await prisma.onboardingProcess.findUnique({
      where: { userId: employeeEmployeeId },
    });
    if (!existingProc) {
      const proc = await prisma.onboardingProcess.create({
        data: {
          workspaceId: workspace.id,
          userId: employeeEmployeeId,
          initiatedById: hrEmployeeId,
          startDate: new Date('2025-01-06'),
          status: 'COMPLETED',
          notes: 'Successfully completed initial onboarding',
        },
      });
      await prisma.onboardingTask.createMany({
        data: [
          { processId: proc.id, title: 'Setup Work Laptop & SSH Keys', category: 'IT', completedAt: new Date('2025-01-06') },
          { processId: proc.id, title: 'Complete Compliance Training', category: 'HR', completedAt: new Date('2025-01-07') },
        ],
      });
    }
  }

  await prisma.offboardingTemplate.upsert({
    where: { workspaceId_name: { workspaceId: workspace.id, name: 'Standard Offboarding' } },
    update: {},
    create: {
      workspaceId: workspace.id,
      name: 'Standard Offboarding',
      description: 'Offboarding tasks checklist',
      stagesCount: 2,
      duration: '2 weeks',
      tasksCount: 3,
    },
  });
  console.log('✅ Onboarding & Offboarding templates and processes seeded');

  // ── Recruitment (Jobs, Applications, Interviews, 1:1 Meetings) ────────
  const engDeptId = departmentIdsByName.get('Engineering');
  const engManagerEmpId = employeeIdsByEmail.get('manager@orbitahr.app');

  let devJob = await prisma.job.findFirst({ where: { workspaceId: workspace.id, title: 'Senior Full Stack Engineer' } });
  if (!devJob) {
    devJob = await prisma.job.create({
      data: {
        workspaceId: workspace.id,
        departmentId: engDeptId,
        hiringManagerId: engManagerEmpId,
        title: 'Senior Full Stack Engineer',
        description: 'We are hiring a Senior Full Stack Engineer to lead web platform architecture.',
        location: 'Karachi, Pakistan',
        employmentType: 'FULL_TIME',
        level: 'SENIOR',
        openings: 2,
        salaryMin: 600000,
        salaryMax: 900000,
        skills: ['TypeScript', 'Node.js', 'React', 'PostgreSQL'],
        status: 'OPEN',
        isRemote: true,
      },
    });
  }

  const existingApp = await prisma.jobApplication.findFirst({ where: { workspaceId: workspace.id, jobId: devJob.id } });
  if (!existingApp) {
    const app = await prisma.jobApplication.create({
      data: {
        workspaceId: workspace.id,
        jobId: devJob.id,
        candidateName: 'Zain Ahmed',
        candidateEmail: 'zain.candidate@example.com',
        candidatePhone: '+92 300 9876543',
        source: 'LinkedIn',
        stage: 'INTERVIEW',
        score: 88,
      },
    });
    await prisma.interview.create({
      data: {
        workspaceId: workspace.id,
        jobId: devJob.id,
        applicationId: app.id,
        candidateName: 'Zain Ahmed',
        candidateEmail: 'zain.candidate@example.com',
        role: 'Senior Full Stack Engineer',
        type: 'TECHNICAL',
        scheduledDate: new Date(today.getTime() + 2 * 86_400_000),
        durationMinutes: 60,
        status: 'SCHEDULED',
        interviewerId: engManagerEmpId,
        interviewerNames: ['Marcus Lee'],
      },
    });
  }

  if (engManagerEmpId && employeeEmployeeId) {
    const existing1on1 = await prisma.oneOnOneMeeting.findFirst({ where: { workspaceId: workspace.id, organizerId: engManagerEmpId, attendeeId: employeeEmployeeId } });
    if (!existing1on1) {
      await prisma.oneOnOneMeeting.create({
        data: {
          workspaceId: workspace.id,
          organizerId: engManagerEmpId,
          attendeeId: employeeEmployeeId,
          scheduledAt: new Date(today.getTime() + 1 * 86_400_000),
          durationMinutes: 30,
          agenda: 'Weekly sync on sprint roadmap and career growth',
          status: 'SCHEDULED',
        },
      });
    }
  }
  console.log('✅ Recruitment jobs, applications, interviews & 1:1 meetings seeded');

  // ── Performance & Goals ────────────────────────────────────────────────
  const currentYearStr = today.getFullYear().toString();
  let perfCycle = await prisma.performanceCycle.findFirst({ where: { workspaceId: workspace.id, name: `Q3 ${currentYearStr} Performance Cycle` } });
  if (!perfCycle) {
    perfCycle = await prisma.performanceCycle.create({
      data: {
        workspaceId: workspace.id,
        name: `Q3 ${currentYearStr} Performance Cycle`,
        type: 'QUARTERLY',
        status: 'ACTIVE',
        startDate: new Date(`${currentYearStr}-07-01`),
        endDate: new Date(`${currentYearStr}-09-30`),
      },
    });
  }

  if (employeeEmployeeId) {
    const existingObj = await prisma.performanceObjective.findFirst({ where: { workspaceId: workspace.id, ownerId: employeeEmployeeId } });
    if (!existingObj) {
      const obj = await prisma.performanceObjective.create({
        data: {
          workspaceId: workspace.id,
          ownerId: employeeEmployeeId,
          cycleId: perfCycle.id,
          title: 'Deliver Core Platform Enterprise Features',
          confidence: 'HIGH',
          status: 'ON_TRACK',
        },
      });
      await prisma.performanceKeyResult.create({
        data: {
          objectiveId: obj.id,
          title: 'Complete test coverage for API endpoints',
          targetValue: 90,
          currentValue: 85,
          unit: '%',
        },
      });
    }
  }
  console.log('✅ Performance cycle, objectives & key results seeded');

  // ── Documents & Legal Dossier ─────────────────────────────────────────
  await prisma.documentFolder.upsert({
    where: { workspaceId_name: { workspaceId: workspace.id, name: 'Company Policies' } },
    update: {},
    create: { workspaceId: workspace.id, name: 'Company Policies', description: 'Official organization policies' },
  });

  const docTpl = await prisma.documentTemplate.findFirst({ where: { workspaceId: workspace.id, name: 'Standard Offer Letter' } });
  if (!docTpl) {
    await prisma.documentTemplate.create({
      data: {
        workspaceId: workspace.id,
        name: 'Standard Offer Letter',
        category: 'Recruitment',
        body: 'Dear {{employee_name}}, We are pleased to offer you the position of {{job_title}} at OrbitaHR.',
      },
    });
  }

  if (employeeEmployeeId) {
    const existingEmpDoc = await prisma.employeeDocument.findFirst({ where: { workspaceId: workspace.id, employeeId: employeeEmployeeId } });
    if (!existingEmpDoc) {
      await prisma.employeeDocument.create({
        data: {
          workspaceId: workspace.id,
          employeeId: employeeEmployeeId,
          category: 'CONTRACT',
          title: 'Employment Contract - Emma Jones',
          fileUrl: 'https://storage.orbitahr.app/docs/contract-emma-jones.pdf',
          isVerified: true,
        },
      });
    }
  }
  console.log('✅ Document folders, templates & employee documents seeded');

  // ── Spaces, Projects & Tasks ──────────────────────────────────────────
  let defaultSpace = await prisma.space.findFirst({ where: { workspaceId: workspace.id, name: 'Engineering Space' } });
  if (!defaultSpace) {
    defaultSpace = await prisma.space.create({
      data: { workspaceId: workspace.id, name: 'Engineering Space', description: 'Engineering and product development projects', icon: 'code', color: 'blue' },
    });
  }

  let orbitaProject = await prisma.project.findFirst({ where: { workspaceId: workspace.id, name: 'OrbitaHR v2 Launch' } });
  if (!orbitaProject) {
    orbitaProject = await prisma.project.create({
      data: {
        workspaceId: workspace.id,
        spaceId: defaultSpace.id,
        name: 'OrbitaHR v2 Launch',
        client: 'Internal',
        ownerEmployeeId: engManagerEmpId,
        status: 'ON_TRACK',
        progress: 75,
        priority: 'HIGH',
        startDate: new Date('2025-01-01'),
        dueDate: new Date('2026-12-31'),
        description: 'Enterprise HRMS Refactor and Feature Delivery',
      },
    });
  }

  if (employeeEmployeeId) {
    const existingMember = await prisma.projectMember.findUnique({
      where: { projectId_employeeId: { projectId: orbitaProject.id, employeeId: employeeEmployeeId } },
    });
    if (!existingMember) {
      await prisma.projectMember.create({
        data: { projectId: orbitaProject.id, employeeId: employeeEmployeeId, roleInProject: 'lead_developer' },
      });
    }

    const existingTask = await prisma.task.findFirst({ where: { workspaceId: workspace.id, projectId: orbitaProject.id } });
    if (!existingTask) {
      await prisma.task.create({
        data: {
          workspaceId: workspace.id,
          projectId: orbitaProject.id,
          title: 'Implement enterprise seed schema alignment',
          description: 'Ensure seed script populates all database entities for integration testing.',
          status: 'IN_PROGRESS',
          priority: 'HIGH',
          assigneeIds: [employeeEmployeeId],
          isComplete: false,
        },
      });
    }
  }
  console.log('✅ Spaces, projects & project tasks seeded');

  // ── Channels & Messaging ──────────────────────────────────────────────
  await prisma.channel.upsert({
    where: { workspaceId_name: { workspaceId: workspace.id, name: 'general' } },
    update: {},
    create: { workspaceId: workspace.id, name: 'general', type: 'PUBLIC', description: 'Company-wide announcements & discussion' },
  });
  await prisma.channel.upsert({
    where: { workspaceId_name: { workspaceId: workspace.id, name: 'engineering' } },
    update: {},
    create: { workspaceId: workspace.id, name: 'engineering', type: 'PUBLIC', description: 'Engineering team discussions' },
  });
  console.log('✅ Communication channels seeded');

  // ── Compliance, Requirements & Policies ────────────────────────────────
  let compPolicy = await prisma.compliancePolicy.findFirst({ where: { workspaceId: workspace.id, name: 'Information Security Policy' } });
  if (!compPolicy) {
    compPolicy = await prisma.compliancePolicy.create({
      data: {
        workspaceId: workspace.id,
        name: 'Information Security Policy',
        category: 'Security',
        version: '1.0',
        effectiveDate: new Date('2025-01-01'),
        status: 'ACTIVE',
        acknowledgedPercent: 100,
        requireAck: true,
        description: 'Mandatory information security standards and procedures.',
      },
    });
  }

  let reqDoc = await prisma.documentRequirement.findFirst({ where: { workspaceId: workspace.id, countryCode: 'PK', name: 'National Identity Card (CNIC)' } });
  if (!reqDoc) {
    reqDoc = await prisma.documentRequirement.create({
      data: {
        workspaceId: workspace.id,
        countryCode: 'PK',
        name: 'National Identity Card (CNIC)',
        category: 'IDENTITY',
        description: 'Official Pakistani Computerized National Identity Card',
        isMandatory: true,
        requiresExpiry: true,
      },
    });
  }

  if (employeeEmployeeId) {
    const existingDoc = await prisma.employeeComplianceDoc.findFirst({ where: { workspaceId: workspace.id, employeeId: employeeEmployeeId } });
    if (!existingDoc) {
      await prisma.employeeComplianceDoc.create({
        data: {
          workspaceId: workspace.id,
          employeeId: employeeEmployeeId,
          requirementId: reqDoc.id,
          name: 'CNIC - Emma Jones',
          category: 'IDENTITY',
          documentNumber: '42101-1234567-1',
          verificationStatus: 'VERIFIED',
        },
      });
    }
  }
  console.log('✅ Compliance policies & document requirements seeded');

  // ── Recognition & Awards ──────────────────────────────────────────────
  const award = await prisma.award.findFirst({ where: { workspaceId: workspace.id, name: 'Excellence Award' } });
  if (!award) {
    await prisma.award.create({
      data: {
        workspaceId: workspace.id,
        name: 'Excellence Award',
        description: 'Awarded for outstanding contribution to product delivery',
        criteria: 'Consistently high quality code and peer support',
        tone: 'primary',
      },
    });
  }

  const rewardItem = await prisma.rewardItem.findFirst({ where: { workspaceId: workspace.id, name: 'Gift Card $50' } });
  if (!rewardItem) {
    await prisma.rewardItem.create({
      data: {
        workspaceId: workspace.id,
        name: 'Gift Card $50',
        description: 'Redeemable digital gift card',
        pointsCost: 500,
      },
    });
  }

  if (engManagerEmpId && employeeEmployeeId) {
    const existingRec = await prisma.recognition.findFirst({ where: { workspaceId: workspace.id, recipientEmployeeId: employeeEmployeeId } });
    if (!existingRec) {
      await prisma.recognition.create({
        data: {
          workspaceId: workspace.id,
          giverEmployeeId: engManagerEmpId,
          recipientEmployeeId: employeeEmployeeId,
          badge: 'Problem Solver',
          message: 'Great job delivering the architecture changes on schedule!',
          points: 100,
          isPublic: true,
        },
      });
    }
  }
  console.log('✅ Awards, reward items & recognition seeded');

  // ── Approval Engine Workflows ──────────────────────────────────────────
  let leaveWorkflow = await prisma.approvalWorkflow.findFirst({ where: { workspaceId: workspace.id, module: 'leave' } });
  if (!leaveWorkflow) {
    leaveWorkflow = await prisma.approvalWorkflow.create({
      data: {
        workspaceId: workspace.id,
        module: 'leave',
        name: 'Standard Leave Approval',
        isActive: true,
      },
    });
    await prisma.approvalWorkflowStep.createMany({
      data: [
        { workflowId: leaveWorkflow.id, stepOrder: 1, approverType: 'MANAGER' },
        { workflowId: leaveWorkflow.id, stepOrder: 2, approverType: 'ROLE', roleId: roleIdsByName.get('HR Manager') },
      ],
    });
  }
  console.log('✅ Approval workflows seeded');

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
