// EmployeeService unit tests — exercised against the real service surface
// (create / update / softDelete / duplicate / list / bulkImport), not the
// pre-workspace-schema API the previous version of this file assumed.
import { describe, it, expect, mock } from 'bun:test';
import {
  EmployeeService,
  validateEmployeeDates,
  type CreateEmployeeInput,
} from '../services/employeeService';

const WORKSPACE = 'ws-1';

/** A full Employee row as EMPLOYEE_INCLUDE returns it — toEmployeeRow() reads
 *  every one of these, so a partial object would blow up in the mapper. */
function employeeRecord(overrides: Record<string, any> = {}) {
  return {
    id: 'emp-1',
    employeeNumber: 'EMP-001',
    firstName: 'Sarah',
    lastName: 'Chen',
    email: 'sarah.chen@acme.com',
    phone: '+1 415 555 0100',
    avatarUrl: null,
    department: { id: 'dept-1', name: 'Engineering' },
    departmentId: 'dept-1',
    position: null,
    positionId: null,
    jobTitle: 'Senior Engineer',
    employmentType: 'FULL_TIME',
    jobType: 'HYBRID',
    status: 'ACTIVE',
    workingHours: 40,
    location: 'San Francisco, US',
    city: 'San Francisco',
    country: 'US',
    manager: null,
    managerId: null,
    startDate: new Date('2026-01-05'),
    endDate: null,
    probationEndDate: null,
    contractEndDate: null,
    dateOfBirth: null,
    salary: 12_000_000,
    currency: { id: 'cur-1', code: 'USD', symbol: '$' },
    currencyId: 'cur-1',
    bankAccountNumber: null,
    bankName: null,
    bankBranchCode: null,
    bio: null,
    linkedinUrl: null,
    githubUrl: null,
    websiteUrl: null,
    address: null,
    biometricId: null,
    emergencyContactName: null,
    emergencyContactPhone: null,
    emergencyContactRelation: null,
    userId: 'user-1',
    membershipId: 'mem-1',
    user: { id: 'user-1', email: 'sarah.chen@acme.com', status: 'ACTIVE', roleAssignments: [] },
    compensations: [],
    createdAt: new Date('2026-01-05'),
    updatedAt: new Date('2026-01-05'),
    deletedAt: null,
    ...overrides,
  };
}

/** Minimal fake tenant DB. Tests override only the models they care about.
 *  `$transaction` runs the callback against the same mock, so writes made
 *  inside a transaction are observable on these spies. */
function makeDb(overrides: Record<string, any> = {}) {
  const db: any = {
    employee: {
      findFirst: mock(async () => null),
      findMany: mock(async () => []),
      findUniqueOrThrow: mock(async () => employeeRecord()),
      count: mock(async () => 0),
      create: mock(async ({ data }: any) => employeeRecord(data)),
      update: mock(async ({ data }: any) => employeeRecord(data)),
      updateMany: mock(async () => ({ count: 0 })),
    },
    employeeCompensation: {
      // No open compensation row by default — the "create one" path.
      findFirst: mock(async () => null),
      create: mock(async ({ data }: any) => ({ id: 'comp-1', ...data })),
      update: mock(async ({ data }: any) => ({ id: 'comp-1', ...data })),
      updateMany: mock(async () => ({ count: 1 })),
    },
    department: { findFirst: mock(async () => ({ id: 'dept-1' })) },
    position: { findFirst: mock(async () => null) },
    currency: { findFirst: mock(async () => ({ id: 'cur-1' })) },
    user: {
      findFirst: mock(async () => null),
      create: mock(async () => ({ id: 'user-1', passwordHash: null })),
      update: mock(async () => ({ id: 'user-1' })),
    },
    workspaceMembership: { upsert: mock(async () => ({ id: 'mem-1' })) },
    ...overrides,
  };
  db.$transaction = mock(async (fn: any) => fn(db));
  return db;
}

function validInput(overrides: Partial<CreateEmployeeInput> = {}): CreateEmployeeInput {
  return {
    firstName: 'Sarah',
    lastName: 'Chen',
    email: 'sarah.chen@acme.com',
    jobTitle: 'Senior Engineer',
    phone: '+1 415 555 0100',
    departmentId: 'dept-1',
    location: 'San Francisco, US',
    salary: 120_000,
    createLogin: false,
    ...overrides,
  };
}

const service = new EmployeeService();

describe('validateEmployeeDates', () => {
  const today = new Date('2026-10-14T18:00:00.000Z');

  it('rejects a future date of birth and accepts today', () => {
    expect(() => validateEmployeeDates({ dateOfBirth: new Date('2026-10-15') }, today)).toThrow(
      'Date of birth cannot be in the future',
    );
    expect(() => validateEmployeeDates({ dateOfBirth: new Date('2026-10-14') }, today)).not.toThrow();
  });

  it('requires start date to be strictly after date of birth', () => {
    expect(() =>
      validateEmployeeDates(
        { dateOfBirth: new Date('2000-01-01'), startDate: new Date('2000-01-01') },
        today,
      ),
    ).toThrow('Start date must be after date of birth');
    expect(() =>
      validateEmployeeDates(
        { dateOfBirth: new Date('2000-01-01'), startDate: new Date('2000-01-02') },
        today,
      ),
    ).not.toThrow();
  });

  it('allows end dates on the start date and rejects dates before it', () => {
    expect(() =>
      validateEmployeeDates(
        { startDate: new Date('2027-01-10'), probationEndDate: new Date('2027-01-09') },
        today,
      ),
    ).toThrow('Probation end date must be on or after start date');
    expect(() =>
      validateEmployeeDates(
        { startDate: new Date('2027-01-10'), contractEndDate: new Date('2027-01-09') },
        today,
      ),
    ).toThrow('Contract end date must be on or after start date');
    expect(() =>
      validateEmployeeDates(
        {
          startDate: new Date('2027-01-10'),
          probationEndDate: new Date('2027-01-10'),
          contractEndDate: new Date('2027-01-10'),
        },
        today,
      ),
    ).not.toThrow();
  });

  it('does not impose a minimum age or probation-versus-contract rule', () => {
    expect(() =>
      validateEmployeeDates(
        {
          dateOfBirth: new Date('2026-10-13'),
          startDate: new Date('2026-10-14'),
          probationEndDate: new Date('2027-12-01'),
          contractEndDate: new Date('2027-01-01'),
        },
        today,
      ),
    ).not.toThrow();
  });
});

describe('EmployeeService.create — validation', () => {
  it('rejects a malformed email rather than storing it as a login identity', async () => {
    const db = makeDb();
    await expect(service.create(validInput({ email: 'not-an-email' }), WORKSPACE, db)).rejects.toThrow(
      'Email is not a valid address',
    );
    expect(db.employee.create).not.toHaveBeenCalled();
  });

  it('rejects a negative salary', async () => {
    const db = makeDb();
    await expect(service.create(validInput({ salary: -5000 }), WORKSPACE, db)).rejects.toThrow(
      'Salary cannot be negative',
    );
  });

  it('rejects a duplicate email with a friendly message', async () => {
    const db = makeDb();
    db.employee.findFirst = mock(async () => ({ id: 'emp-existing' }));
    await expect(service.create(validInput(), WORKSPACE, db)).rejects.toThrow(
      'An employee with this email already exists',
    );
  });

  it('rejects an unknown department', async () => {
    const db = makeDb({ department: { findFirst: mock(async () => null) } });
    await expect(service.create(validInput(), WORKSPACE, db)).rejects.toThrow('Department not found');
  });

  it('rejects an unparseable date', async () => {
    const db = makeDb();
    await expect(service.create(validInput({ startDate: 'yesterday' }), WORKSPACE, db)).rejects.toThrow(
      'Start date is not a valid date',
    );
  });

  it('validates date relationships before any database or login side effects', async () => {
    const db = makeDb();
    await expect(
      service.create(
        validInput({
          createLogin: true,
          dateOfBirth: '2030-01-01',
          startDate: '2030-01-02',
        }),
        WORKSPACE,
        db,
      ),
    ).rejects.toThrow('Date of birth cannot be in the future');
    expect(db.employee.findFirst).not.toHaveBeenCalled();
    expect(db.user.findFirst).not.toHaveBeenCalled();
    expect(db.employee.create).not.toHaveBeenCalled();
  });

  it('accepts a future start date when the date relationships are valid', async () => {
    const db = makeDb();
    await service.create(
      validInput({
        dateOfBirth: '2000-01-01',
        startDate: '2030-01-01',
        probationEndDate: '2030-01-01',
        contractEndDate: '2031-01-01',
      }),
      WORKSPACE,
      db,
    );
    expect(db.employee.create).toHaveBeenCalledTimes(1);
  });
});

describe('EmployeeService.create — persistence', () => {
  it('writes the home address to `address`, never to the directory-visible `location`', async () => {
    const db = makeDb();
    await service.create(
      validInput({ address: '742 Evergreen Terrace', location: 'San Francisco, US' }),
      WORKSPACE,
      db,
    );
    const { data } = db.employee.create.mock.calls[0]![0];
    expect(data.address).toBe('742 Evergreen Terrace');
    expect(data.location).toBe('San Francisco, US');
  });

  it('persists the wizard fields that used to be silently discarded', async () => {
    const db = makeDb();
    await service.create(
      validInput({
        jobType: 'REMOTE',
        city: 'San Francisco',
        country: 'US',
        startDate: '2026-01-05',
        probationEndDate: '2026-04-05',
        contractEndDate: '2027-01-05',
        biometricId: '1001',
      }),
      WORKSPACE,
      db,
    );
    const { data } = db.employee.create.mock.calls[0]![0];
    expect(data.jobType).toBe('REMOTE');
    expect(data.city).toBe('San Francisco');
    expect(data.country).toBe('US');
    expect(data.probationEndDate).toEqual(new Date('2026-04-05'));
    expect(data.contractEndDate).toEqual(new Date('2027-01-05'));
    expect(data.biometricId).toBe('1001');
  });

  it('opens an EmployeeCompensation record so payroll can see the new hire', async () => {
    const db = makeDb();
    await service.create(validInput({ salary: 120_000 }), WORKSPACE, db);

    expect(db.employeeCompensation.create).toHaveBeenCalledTimes(1);
    const { data } = db.employeeCompensation.create.mock.calls[0]![0];
    // 120,000/yr → 10,000/month → 1,000,000 cents at MONTHLY frequency.
    expect(data.baseSalary).toBe(1_000_000);
    expect(data.payFrequency).toBe('MONTHLY');
    expect(data.employeeId).toBe('emp-1');
    expect(data.workspaceId).toBe(WORKSPACE);
  });

  it('creates an employee with no salary and no compensation row — payroll skips them', async () => {
    const db = makeDb();
    await service.create(validInput({ salary: undefined }), WORKSPACE, db);

    expect(db.employee.create.mock.calls[0]![0].data.salary).toBeNull();
    expect(db.employeeCompensation.create).not.toHaveBeenCalled();
  });

  it('writes the employee and its compensation in one transaction', async () => {
    const db = makeDb();
    await service.create(validInput(), WORKSPACE, db);
    expect(db.$transaction).toHaveBeenCalledTimes(1);
  });

  it('normalizes an unrecognized job type to null rather than guessing', async () => {
    const db = makeDb();
    await service.create(validInput({ jobType: 'somewhere-else' }), WORKSPACE, db);
    expect(db.employee.create.mock.calls[0]![0].data.jobType).toBeNull();
  });

  it('accepts ONBOARDING as a status', async () => {
    const db = makeDb();
    await service.create(validInput({ status: 'onboarding' }), WORKSPACE, db);
    expect(db.employee.create.mock.calls[0]![0].data.status).toBe('ONBOARDING');
  });

  it('errors on an unknown manager instead of silently assigning none', async () => {
    const db = makeDb();
    // No employee matches the manager id — the duplicate-email probe also
    // returns null here, which is what we want (no existing employee).
    db.employee.findFirst = mock(async () => null);
    await expect(service.create(validInput({ managerId: 'ghost' }), WORKSPACE, db)).rejects.toThrow(
      'Manager not found',
    );
  });
});

describe('EmployeeService.update', () => {
  it('rejects an email that collides with another employee', async () => {
    const db = makeDb();
    db.employee.findFirst = mock(async ({ where }: any) =>
      where.id?.not ? { id: 'emp-2' } : { id: 'emp-1', deletedAt: null, email: 'old@acme.com', userId: 'user-1' },
    );
    await expect(service.update('emp-1', { email: 'taken@acme.com' }, WORKSPACE, db)).rejects.toThrow(
      'An employee with this email already exists',
    );
    expect(db.employee.update).not.toHaveBeenCalled();
  });

  it('keeps the login credential in sync when the email changes', async () => {
    const db = makeDb();
    db.employee.findFirst = mock(async ({ where }: any) =>
      where.id?.not ? null : { id: 'emp-1', deletedAt: null, email: 'old@acme.com', userId: 'user-1' },
    );
    await service.update('emp-1', { email: 'new@acme.com' }, WORKSPACE, db);

    expect(db.user.update).toHaveBeenCalledTimes(1);
    const call = db.user.update.mock.calls[0]![0];
    expect(call.where.id).toBe('user-1');
    expect(call.data.email).toBe('new@acme.com');
  });

  it('does not touch the login when the email is unchanged', async () => {
    const db = makeDb();
    db.employee.findFirst = mock(async () => ({
      id: 'emp-1', deletedAt: null, email: 'same@acme.com', userId: 'user-1',
    }));
    await service.update('emp-1', { email: 'same@acme.com', jobTitle: 'Staff Engineer' }, WORKSPACE, db);
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it('refuses an email already owned by a different login account', async () => {
    const db = makeDb();
    db.employee.findFirst = mock(async ({ where }: any) =>
      where.id?.not ? null : { id: 'emp-1', deletedAt: null, email: 'old@acme.com', userId: 'user-1' },
    );
    db.user.findFirst = mock(async () => ({ id: 'user-9' }));
    await expect(service.update('emp-1', { email: 'new@acme.com' }, WORKSPACE, db)).rejects.toThrow(
      'Another login account already uses this email',
    );
    expect(db.employee.update).not.toHaveBeenCalled();
  });

  it('rejects making an employee their own manager', async () => {
    const db = makeDb();
    db.employee.findFirst = mock(async () => ({
      id: 'emp-1', deletedAt: null, email: 'a@acme.com', userId: null,
    }));
    await expect(service.update('emp-1', { managerId: 'emp-1' }, WORKSPACE, db)).rejects.toThrow(
      'An employee cannot be their own manager',
    );
  });

  it('rejects a negative salary', async () => {
    const db = makeDb();
    db.employee.findFirst = mock(async () => ({
      id: 'emp-1', deletedAt: null, email: 'a@acme.com', userId: null,
      updatedAt: new Date(), startDate: new Date('2026-01-05'), dateOfBirth: null,
      probationEndDate: null, contractEndDate: null,
    }));
    await expect(service.update('emp-1', { salary: -1 }, WORKSPACE, db)).rejects.toThrow(
      'Salary cannot be negative',
    );
  });

  it('merges stored dates when validating a partial update', async () => {
    const db = makeDb();
    db.employee.findFirst = mock(async () => ({
      id: 'emp-1', deletedAt: null, email: 'a@acme.com', userId: null,
      updatedAt: new Date(), startDate: new Date('2026-01-05'),
      dateOfBirth: new Date('2000-01-01'), probationEndDate: new Date('2026-04-05'),
      contractEndDate: new Date('2027-01-05'),
    }));

    await expect(
      service.update('emp-1', { startDate: '1999-12-31' }, WORKSPACE, db),
    ).rejects.toThrow('Start date must be after date of birth');
    expect(db.employee.update).not.toHaveBeenCalled();
  });

  it('checks an updated date against an unchanged stored start date', async () => {
    const db = makeDb();
    db.employee.findFirst = mock(async () => ({
      id: 'emp-1', deletedAt: null, email: 'a@acme.com', userId: null,
      updatedAt: new Date(), startDate: new Date('2026-01-05'),
      dateOfBirth: new Date('2000-01-01'), probationEndDate: null, contractEndDate: null,
    }));

    await expect(
      service.update('emp-1', { contractEndDate: '2026-01-04' }, WORKSPACE, db),
    ).rejects.toThrow('Contract end date must be on or after start date');
    expect(db.employee.update).not.toHaveBeenCalled();
  });

  it('accepts a valid future start date during update', async () => {
    const db = makeDb();
    db.employee.findFirst = mock(async () => ({
      id: 'emp-1', deletedAt: null, email: 'a@acme.com', userId: null,
      updatedAt: new Date(), startDate: new Date('2026-01-05'),
      dateOfBirth: new Date('2000-01-01'), probationEndDate: null, contractEndDate: null,
    }));

    await service.update(
      'emp-1',
      { startDate: '2030-01-01', probationEndDate: '2030-01-01' },
      WORKSPACE,
      db,
    );
    expect(db.employee.update).toHaveBeenCalledTimes(1);
  });

  it('throws when the employee does not exist', async () => {
    const db = makeDb();
    await expect(service.update('nope', { jobTitle: 'x' }, WORKSPACE, db)).rejects.toThrow('Employee not found');
  });

  it('pushes a salary edit into the open compensation row, which is what payroll reads', async () => {
    const db = makeDb();
    db.employee.findFirst = mock(async () => ({
      id: 'emp-1', deletedAt: null, email: 'a@acme.com', userId: null, updatedAt: new Date(),
    }));
    db.employee.update = mock(async () => employeeRecord({ salary: 24_000_000, currencyId: 'cur-1' }));
    db.employeeCompensation.findFirst = mock(async () => ({ id: 'comp-1', payFrequency: 'MONTHLY' }));

    await service.update('emp-1', { salary: 240_000 }, WORKSPACE, db);

    expect(db.employeeCompensation.update).toHaveBeenCalledTimes(1);
    const call = db.employeeCompensation.update.mock.calls[0]![0];
    expect(call.where.id).toBe('comp-1');
    // 240,000/yr → 20,000/month → 2,000,000 cents.
    expect(call.data.baseSalary).toBe(2_000_000);
  });

  it('preserves a non-monthly pay frequency when syncing a salary edit', async () => {
    const db = makeDb();
    db.employee.findFirst = mock(async () => ({
      id: 'emp-1', deletedAt: null, email: 'a@acme.com', userId: null, updatedAt: new Date(),
    }));
    db.employee.update = mock(async () => employeeRecord());
    db.employeeCompensation.findFirst = mock(async () => ({ id: 'comp-1', payFrequency: 'BIWEEKLY' }));

    await service.update('emp-1', { salary: 260_000 }, WORKSPACE, db);

    // 260,000/yr over 26 biweekly periods → 10,000 → 1,000,000 cents.
    expect(db.employeeCompensation.update.mock.calls[0]![0].data.baseSalary).toBe(1_000_000);
  });

  it('opens a compensation row for a legacy employee that has none', async () => {
    const db = makeDb();
    db.employee.findFirst = mock(async () => ({
      id: 'emp-1', deletedAt: null, email: 'a@acme.com', userId: null, updatedAt: new Date(),
    }));
    db.employee.update = mock(async () => employeeRecord());
    db.employeeCompensation.findFirst = mock(async () => null);

    await service.update('emp-1', { salary: 120_000 }, WORKSPACE, db);

    expect(db.employeeCompensation.create).toHaveBeenCalledTimes(1);
    expect(db.employeeCompensation.update).not.toHaveBeenCalled();
  });

  it('clearing the salary closes the open compensation row so payroll skips the employee', async () => {
    const db = makeDb();
    db.employee.findFirst = mock(async () => ({
      id: 'emp-1', deletedAt: null, email: 'a@acme.com', userId: null, updatedAt: new Date(),
    }));
    db.employee.update = mock(async () => employeeRecord({ salary: null }));

    await service.update('emp-1', { salary: null }, WORKSPACE, db);

    expect(db.employee.update.mock.calls[0]![0].data.salary).toBeNull();
    expect(db.employeeCompensation.updateMany).toHaveBeenCalledTimes(1);
    const call = db.employeeCompensation.updateMany.mock.calls[0]![0];
    expect(call.where).toMatchObject({ employeeId: 'emp-1', workspaceId: WORKSPACE, effectiveTo: null });
    expect(call.data.effectiveTo).toBeInstanceOf(Date);
    expect(db.employeeCompensation.update).not.toHaveBeenCalled();
    expect(db.employeeCompensation.create).not.toHaveBeenCalled();
  });

  it('a currency-only edit on an employee with no salary does not invent a compensation row', async () => {
    const db = makeDb();
    db.employee.findFirst = mock(async () => ({
      id: 'emp-1', deletedAt: null, email: 'a@acme.com', userId: null, updatedAt: new Date(),
    }));
    db.employee.update = mock(async () => employeeRecord({ salary: null }));

    await service.update('emp-1', { currencyId: 'cur-1' }, WORKSPACE, db);

    expect(db.employeeCompensation.create).not.toHaveBeenCalled();
    expect(db.employeeCompensation.update).not.toHaveBeenCalled();
  });

  it('leaves compensation alone when the salary is not being edited', async () => {
    const db = makeDb();
    db.employee.findFirst = mock(async () => ({
      id: 'emp-1', deletedAt: null, email: 'a@acme.com', userId: null, updatedAt: new Date(),
    }));
    await service.update('emp-1', { jobTitle: 'Staff Engineer' }, WORKSPACE, db);

    expect(db.employeeCompensation.update).not.toHaveBeenCalled();
    expect(db.employeeCompensation.create).not.toHaveBeenCalled();
  });

  it('rejects a stale write when the record changed since the client read it', async () => {
    const db = makeDb();
    db.employee.findFirst = mock(async () => ({
      id: 'emp-1',
      deletedAt: null,
      email: 'a@acme.com',
      userId: null,
      updatedAt: new Date('2026-07-14T12:00:00Z'),
    }));
    await expect(
      service.update(
        'emp-1',
        { jobTitle: 'Staff Engineer', expectedUpdatedAt: '2026-07-14T11:00:00Z' },
        WORKSPACE,
        db,
      ),
    ).rejects.toThrow('changed by someone else');
    expect(db.employee.update).not.toHaveBeenCalled();
  });

  it('allows the write when the client has the current version', async () => {
    const db = makeDb();
    db.employee.findFirst = mock(async () => ({
      id: 'emp-1',
      deletedAt: null,
      email: 'a@acme.com',
      userId: null,
      updatedAt: new Date('2026-07-14T12:00:00Z'),
    }));
    await service.update(
      'emp-1',
      { jobTitle: 'Staff Engineer', expectedUpdatedAt: '2026-07-14T12:00:00Z' },
      WORKSPACE,
      db,
    );
    expect(db.employee.update).toHaveBeenCalledTimes(1);
    // The concurrency token is a guard, not a column — it must not be written.
    expect(db.employee.update.mock.calls[0]![0].data.expectedUpdatedAt).toBeUndefined();
  });
});

describe('EmployeeService.list', () => {
  it('returns pagination metadata so callers can tell when the page is partial', async () => {
    const db = makeDb();
    db.employee.count = mock(async () => 1200);
    db.employee.findMany = mock(async () => [employeeRecord()]);

    const result = await service.list(
      { page: 2, limit: 500 },
      { employeeId: null, departmentId: null, scope: 'all' },
      { employeeId: null, departmentId: null, scope: 'all' },
      WORKSPACE,
      db,
    );

    expect(result.pagination).toEqual({ page: 2, limit: 500, total: 1200, totalPages: 3 });
    expect(db.employee.findMany.mock.calls[0]![0].skip).toBe(500);
    expect(db.employee.findMany.mock.calls[0]![0].take).toBe(500);
  });

  it('clamps an oversized limit to the maximum page size', async () => {
    const db = makeDb();
    await service.list(
      { limit: 100_000 },
      { employeeId: null, departmentId: null, scope: 'all' },
      { employeeId: null, departmentId: null, scope: 'all' },
      WORKSPACE,
      db,
    );
    expect(db.employee.findMany.mock.calls[0]![0].take).toBe(500);
  });

  it('narrows rows to the viewer when their scope is "own"', async () => {
    const db = makeDb();
    await service.list(
      {},
      { employeeId: 'emp-7', departmentId: null, scope: 'own' },
      { employeeId: 'emp-7', departmentId: null, scope: 'own' },
      WORKSPACE,
      db,
    );
    expect(db.employee.findMany.mock.calls[0]![0].where.AND).toContainEqual({ id: 'emp-7' });
  });
});

describe('EmployeeService.duplicate', () => {
  it('produces a deliverable placeholder email and drops sensitive fields', async () => {
    const db = makeDb();
    db.employee.findFirst = mock(async () =>
      employeeRecord({ bankAccountNumber: '4521', emergencyContactName: 'Jane', address: '742 Evergreen' }),
    );
    await service.duplicate('emp-1', WORKSPACE, db);

    const { data } = db.employee.create.mock.calls[0]![0];
    expect(data.email).toMatch(/^sarah\.chen\+copy\d{6}@acme\.com$/);
    expect(data.lastName).toBe('Chen (copy)');
    expect(data.bankAccountNumber).toBeUndefined();
    expect(data.emergencyContactName).toBeUndefined();
    expect(data.address).toBeUndefined();
  });

  it('gives the copy its own compensation row so payroll can see it', async () => {
    const db = makeDb();
    db.employee.findFirst = mock(async () => employeeRecord({ salary: 12_000_000 }));
    await service.duplicate('emp-1', WORKSPACE, db);

    expect(db.employeeCompensation.create).toHaveBeenCalledTimes(1);
    expect(db.employeeCompensation.create.mock.calls[0]![0].data.baseSalary).toBe(1_000_000);
  });
});

describe('EmployeeService.bulkImport', () => {
  it('reports per-row failures without aborting the batch', async () => {
    const db = makeDb();
    const report = await service.bulkImport(
      [validInput({ email: 'ok@acme.com' }), validInput({ email: 'bad-email' })],
      {},
      WORKSPACE,
      db,
    );

    expect(report.created).toBe(1);
    expect(report.failed).toBe(1);
    // Row 1 is the spreadsheet header, so the first data row is row 2.
    expect(report.errors[0]).toMatchObject({ row: 3, email: 'bad-email' });
  });

  it('skips existing employees unless updateExisting is set', async () => {
    const db = makeDb();
    // The same lookup serves the duplicate-email probe and update()'s
    // existence check, so it must carry the columns update() selects.
    db.employee.findFirst = mock(async () => ({
      id: 'emp-existing', deletedAt: null, email: 'sarah.chen@acme.com', userId: null,
    }));

    const skipped = await service.bulkImport([validInput()], {}, WORKSPACE, db);
    expect(skipped).toMatchObject({ created: 0, updated: 0, skipped: 1 });

    const updated = await service.bulkImport([validInput()], { updateExisting: true }, WORKSPACE, db);
    expect(updated).toMatchObject({ created: 0, updated: 1, skipped: 0 });
  });
});
