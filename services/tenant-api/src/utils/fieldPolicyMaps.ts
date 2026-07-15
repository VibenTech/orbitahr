/* ────────────────────────────────────────────────────────────────────
   Canonical field-policy registry (Phase 7, Task 4).

   Single source of truth for the hardcoded FIELD_MAPs that field-level
   enforcement uses. Each entry maps a module's catalog field id (the id the
   Role Builder's field picker uses, e.g. "base_salary") to the concrete
   response/body wire keys the controller reads/writes.

   These are the FALLBACK the loader (fieldPolicyLoader.ts) uses when the
   `field_policies` DB table has no row for a module, and the source the seed
   script (scripts/seedFieldPolicies.ts) copies into that table so it starts at
   parity with what's live. The per-controller inline maps mirror these exactly;
   Phase 8 switches the controllers to read through the loader so this registry
   (and eventually the DB) is the only definition.
──────────────────────────────────────────────────────────────────── */

export type FieldWireMap = Record<string, readonly string[]>;

export interface ModuleFieldPolicy {
  read: FieldWireMap;
  write: FieldWireMap;
}

/* `location` is the directory-visible work location (city/country level);
   `address` is the employee's private home address. They are separate catalog
   fields on purpose — restricting one must not be assumed to cover the other. */
const EMPLOYEE: ModuleFieldPolicy = {
  read: {
    name: ['name'],
    email: ['email'],
    department: ['department'],
    role: ['role', 'jobTitle', 'jobType'],
    status: ['status'],
    location: ['location', 'city', 'country'],
    manager: ['manager'],
    start_date: ['startDate', 'hireDate', 'probationEndDate', 'contractEndDate'],
    salary: ['salary', 'basicSalary', 'currency', 'currencySymbol'],
    bank_details: ['bankAccountNumber', 'bankName', 'bankBranchCode'],
    birthday: ['birthday'],
    phone: ['phone'],
    address: ['address'],
    emergency_contact: ['emergencyContactName', 'emergencyContactPhone', 'emergencyContactRelation'],
  },
  write: {
    name: ['firstName', 'lastName'],
    email: ['email'],
    department: ['departmentId', 'department'],
    role: ['jobTitle', 'role', 'positionId', 'jobType'],
    status: ['status'],
    location: ['location', 'city', 'country'],
    manager: ['managerId', 'manager'],
    start_date: ['startDate', 'hireDate', 'probationEndDate', 'contractEndDate'],
    salary: ['salary', 'basicSalary', 'currencyId', 'currency'],
    bank_details: ['bankAccountNumber', 'bankName', 'bankBranchCode'],
    birthday: ['dateOfBirth', 'birthday'],
    phone: ['phone'],
    address: ['address'],
    emergency_contact: ['emergencyContactName', 'emergencyContactPhone', 'emergencyContactRelation'],
  },
};

const PAYROLL: ModuleFieldPolicy = {
  read: {
    base_salary: ['grossTotal', 'grossPay'],
    deductions: ['deductionsTotal'],
    net_pay: ['netTotal', 'netPay'],
    bank_account: ['bankAccount'],
    period: ['period'],
    status: ['status'],
  },
  write: {
    base_salary: ['grossTotal', 'grossPay'],
    deductions: ['deductionsTotal'],
    net_pay: ['netTotal', 'netPay'],
    bank_account: ['bankAccount'],
    period: ['period'],
    status: ['status'],
  },
};

const DISCIPLINARY: ModuleFieldPolicy = {
  read: {
    case_id: ['caseId'],
    employee: ['employee'],
    type: ['type', 'description', 'notes', 'resolution'],
    severity: ['severity'],
    status: ['status'],
    investigator: ['investigatorId', 'investigator'],
  },
  write: {
    case_id: ['caseId'],
    employee: ['employeeId'],
    type: ['type', 'description', 'notes', 'resolution'],
    severity: ['severity'],
    status: ['status'],
    investigator: ['investigatorId', 'investigator'],
  },
};

const BENEFITS: ModuleFieldPolicy = {
  read: {
    plan_name: ['name', 'planName'],
    provider: ['provider'],
    tier: ['tier'],
    premium: ['premium'],
    coverage: ['coverage'],
    enrolled: ['enrolledCount'],
  },
  write: {
    plan_name: ['name', 'planName'],
    provider: ['provider'],
    tier: ['tier'],
    premium: ['premium'],
    coverage: ['coverage'],
    enrolled: ['enrolledCount'],
  },
};

const ASSET: ModuleFieldPolicy = {
  read: {
    name: ['name'],
    serial_no: ['serial', 'serialNumber'],
    assigned_date: ['assignedAt'],
    condition: ['condition'],
    value: ['value', 'currentValue'],
    purchase_cost: ['purchaseCost', 'purchasePrice'],
    vendor: ['vendor'],
    depreciation: ['depreciation'],
    location: ['location'],
    category: ['category', 'categoryId'],
  },
  write: {
    name: ['name'],
    serial_no: ['serialNumber', 'serial'],
    assigned_date: ['assignedAt'],
    condition: ['condition'],
    value: ['currentValue', 'value'],
    purchase_cost: ['purchasePrice', 'purchaseCost'],
    vendor: ['vendor'],
    depreciation: ['depreciation'],
    location: ['location'],
    category: ['category', 'categoryId'],
  },
};

/** Every module with field-level enforcement wired, keyed by RBAC module id. */
export const FIELD_POLICY_REGISTRY: Record<string, ModuleFieldPolicy> = {
  employee: EMPLOYEE,
  payroll: PAYROLL,
  disciplinary: DISCIPLINARY,
  benefits: BENEFITS,
  asset: ASSET,
};

export type FieldPolicyDirection = 'read' | 'write';

/** Hardcoded fallback map for a module/direction, or an empty map if the
 *  module has no field-level enforcement. */
export function fallbackFieldMap(module: string, direction: FieldPolicyDirection): FieldWireMap {
  const entry = FIELD_POLICY_REGISTRY[module];
  if (!entry) return {};
  return direction === 'read' ? entry.read : entry.write;
}
