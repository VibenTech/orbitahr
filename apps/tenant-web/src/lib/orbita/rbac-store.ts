"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  type Role,
  type Position,
  type Permission,
  type ActionId,
  type Scope,
  type FieldMode,
  allPermissions,
  viewAllPermissions,
  noPermissions,
  MODULES,
  resolvePermissions,
  type EffectivePermission,
} from "./rbac";

/* ------------------------------------------------------------------ */
/* Default roles                                                       */
/* ------------------------------------------------------------------ */

function sensitiveFieldExclude(moduleId: string): Permission {
  return {
    module: moduleId,
    action: "view",
    scope: "all",
    fields: {
      mode: "exclude",
      list: ["value", "purchase_cost", "vendor", "depreciation", "salary", "bank_account", "tax_id", "amount", "salary_range", "score", "feedback", "rating", "content", "findings", "overtime", "phone", "address", "base_salary", "allowances", "bonus", "deductions", "net_pay"].filter((f) =>
        // only include fields that exist in this module
        MODULES.find((m) => m.id === moduleId)?.fields.some((fld) => fld.id === f && fld.sensitive),
      ),
    },
  };
}

const DEFAULT_ROLES: Role[] = [
  {
    id: "super-admin",
    name: "Super Admin",
    description: "Full access to everything",
    color: "from-rose-500 to-red-600",
    isSystem: true,
    permissions: allPermissions(),
  },
  {
    id: "hr-director",
    name: "HR Director",
    description: "Full HR access including sensitive compensation data",
    color: "from-blue-500 to-indigo-600",
    isSystem: true,
    permissions: allPermissions(),
  },
  {
    id: "hr-manager",
    name: "HR Manager",
    description: "Manage employees, leave, performance — no salary fields",
    color: "from-violet-500 to-purple-600",
    isSystem: true,
    permissions: [
      ...MODULES.flatMap((m) =>
        (["view", "create", "edit", "approve", "export"] as ActionId[]).map((a) => ({
          module: m.id,
          action: a,
          scope: "all" as Scope,
          fields: { mode: "all" as FieldMode, list: [] },
        })),
      ),
      // override: exclude sensitive fields on view for compensation modules
      sensitiveFieldExclude("asset"),
      sensitiveFieldExclude("employee"),
      sensitiveFieldExclude("payroll"),
      sensitiveFieldExclude("performance"),
    ],
  },
  {
    id: "manager",
    name: "People Manager",
    description: "View & approve for own team — no sensitive comp data",
    color: "from-emerald-500 to-teal-600",
    isSystem: true,
    permissions: [
      ...MODULES.filter((m) => ["employee", "leave", "attendance", "performance", "expense", "document"].includes(m.id)).flatMap((m) =>
        (["view", "approve"] as ActionId[]).map((a) => ({
          module: m.id,
          action: a,
          scope: "team" as Scope,
          fields: { mode: "all" as FieldMode, list: [] },
        })),
      ),
      sensitiveFieldExclude("employee"),
      sensitiveFieldExclude("performance"),
      sensitiveFieldExclude("expense"),
    ],
  },
  {
    id: "employee",
    name: "Employee",
    description: "View own records only — minimal access",
    color: "from-amber-500 to-orange-600",
    isSystem: true,
    permissions: [
      ...MODULES.filter((m) => ["employee", "leave", "attendance", "expense", "document"].includes(m.id)).flatMap((m) =>
        (["view", "create"] as ActionId[]).map((a) => ({
          module: m.id,
          action: a,
          scope: "own" as Scope,
          fields: { mode: "all" as FieldMode, list: [] },
        })),
      ),
    ],
  },
  {
    id: "finance",
    name: "Finance Lead",
    description: "Full payroll & expense access, limited HR",
    color: "from-cyan-500 to-blue-600",
    isSystem: true,
    permissions: [
      ...["payroll", "expense", "asset"].flatMap((mod) =>
        (["view", "create", "edit", "approve", "export"] as ActionId[]).map((a) => ({
          module: mod,
          action: a,
          scope: "all" as Scope,
          fields: { mode: "all" as FieldMode, list: [] },
        })),
      ),
      ...["employee", "attendance", "performance"].flatMap((mod) =>
        (["view"] as ActionId[]).map((a) => ({
          module: mod,
          action: a,
          scope: "all" as Scope,
          fields: { mode: "all" as FieldMode, list: [] },
        })),
      ),
    ],
  },
];

const DEFAULT_POSITIONS: Position[] = [
  {
    id: "ceo",
    name: "CEO",
    description: "Chief Executive Officer — strategic oversight",
    permissions: viewAllPermissions(),
  },
  {
    id: "vp-eng",
    name: "VP Engineering",
    description: "Engineering leadership — team view access",
    permissions: [
      ...["employee", "attendance", "performance", "leave"].flatMap((mod) =>
        (["view", "approve"] as ActionId[]).map((a) => ({
          module: mod,
          action: a,
          scope: "team" as Scope,
          fields: { mode: "all" as FieldMode, list: [] },
        })),
      ),
    ],
  },
  {
    id: "eng-lead",
    name: "Engineering Lead",
    description: "Team lead — view own team",
    permissions: [
      ...["employee", "attendance", "performance"].flatMap((mod) =>
        (["view"] as ActionId[]).map((a) => ({
          module: mod,
          action: a,
          scope: "team" as Scope,
          fields: { mode: "all" as FieldMode, list: [] },
        })),
      ),
    ],
  },
  {
    id: "ic",
    name: "Individual Contributor",
    description: "Standard employee — own records only",
    permissions: noPermissions(),
  },
];

/* ------------------------------------------------------------------ */
/* Store                                                               */
/* ------------------------------------------------------------------ */

type RbacState = {
  roles: Role[];
  positions: Position[];
  /** current preview user — role + position */
  currentRoleId: string;
  currentPositionId: string;

  setCurrentRole: (id: string) => void;
  setCurrentPosition: (id: string) => void;

  // role CRUD
  addRole: (role: Omit<Role, "id">) => void;
  updateRole: (id: string, patch: Partial<Role>) => void;
  deleteRole: (id: string) => void;
  duplicateRole: (id: string) => void;

  // position CRUD
  addPosition: (pos: Omit<Position, "id">) => void;
  updatePosition: (id: string, patch: Partial<Position>) => void;
  deletePosition: (id: string) => void;

  // permission management
  setPermission: (roleId: string, isRole: boolean, perm: Permission) => void;
  removePermission: (roleId: string, isRole: boolean, module: string, action: ActionId) => void;
  resetRole: (roleId: string) => void;
  resetAll: () => void;
};

function genId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export const useRbac = create<RbacState>()(
  persist(
    (set, get) => ({
      roles: DEFAULT_ROLES,
      positions: DEFAULT_POSITIONS,
      currentRoleId: "hr-director",
      currentPositionId: "ic",

      setCurrentRole: (id) => set({ currentRoleId: id }),
      setCurrentPosition: (id) => set({ currentPositionId: id }),

      addRole: (role) =>
        set((s) => ({
          roles: [...s.roles, { ...role, id: genId("role") }],
        })),

      updateRole: (id, patch) =>
        set((s) => ({
          roles: s.roles.map((r) => (r.id === id ? { ...r, ...patch } : r)),
        })),

      deleteRole: (id) =>
        set((s) => ({
          roles: s.roles.filter((r) => r.id !== id || r.isSystem),
        })),

      duplicateRole: (id) =>
        set((s) => {
          const r = s.roles.find((r) => r.id === id);
          if (!r) return s;
          const copy: Role = {
            ...r,
            id: genId("role"),
            name: `${r.name} (Copy)`,
            isSystem: false,
            permissions: r.permissions.map((p) => ({ ...p, fields: { ...p.fields, list: [...p.fields.list] } })),
          };
          return { roles: [...s.roles, copy] };
        }),

      addPosition: (pos) =>
        set((s) => ({
          positions: [...s.positions, { ...pos, id: genId("pos") }],
        })),

      updatePosition: (id, patch) =>
        set((s) => ({
          positions: s.positions.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        })),

      deletePosition: (id) =>
        set((s) => ({
          positions: s.positions.filter((p) => p.id !== id),
        })),

      setPermission: (entityId, isRole, perm) =>
        set((s) => {
          if (isRole) {
            return {
              roles: s.roles.map((r) => {
                if (r.id !== entityId) return r;
                const others = r.permissions.filter(
                  (p) => !(p.module === perm.module && p.action === perm.action),
                );
                return { ...r, permissions: [...others, perm] };
              }),
            };
          }
          return {
            positions: s.positions.map((p) => {
              if (p.id !== entityId) return p;
              const others = p.permissions.filter(
                (pp) => !(pp.module === perm.module && pp.action === perm.action),
              );
              return { ...p, permissions: [...others, perm] };
            }),
          };
        }),

      removePermission: (entityId, isRole, module, action) =>
        set((s) => {
          if (isRole) {
            return {
              roles: s.roles.map((r) =>
                r.id === entityId
                  ? { ...r, permissions: r.permissions.filter((p) => !(p.module === module && p.action === action)) }
                  : r,
              ),
            };
          }
          return {
            positions: s.positions.map((p) =>
              p.id === entityId
                ? { ...p, permissions: p.permissions.filter((pp) => !(pp.module === module && pp.action === action)) }
                : p,
            ),
          };
        }),

      resetRole: (roleId) =>
        set((s) => {
          const original = DEFAULT_ROLES.find((r) => r.id === roleId);
          if (!original) return s;
          return {
            roles: s.roles.map((r) =>
              r.id === roleId
                ? { ...original, permissions: original.permissions.map((p) => ({ ...p, fields: { ...p.fields, list: [...p.fields.list] } })) }
                : r,
            ),
          };
        }),

      resetAll: () =>
        set({
          roles: DEFAULT_ROLES.map((r) => ({ ...r, permissions: r.permissions.map((p) => ({ ...p, fields: { ...p.fields, list: [...p.fields.list] } })) })),
          positions: DEFAULT_POSITIONS.map((p) => ({ ...p, permissions: p.permissions.map((pp) => ({ ...pp, fields: { ...pp.fields, list: [...pp.fields.list] } })) })),
        }),
    }),
    { name: "orbitahr-rbac" },
  ),
);

/* ------------------------------------------------------------------ */
/* Effective permission for current user (role + position merged)      */
/* ------------------------------------------------------------------ */

export function getEffectivePermissions(
  roleId: string,
  positionId: string,
  roles: Role[],
  positions: Position[],
): Permission[] {
  const role = roles.find((r) => r.id === roleId);
  const pos = positions.find((p) => p.id === positionId);
  return [...(role?.permissions ?? []), ...(pos?.permissions ?? [])];
}

export function useCheckPermission(moduleId: string, action: ActionId): EffectivePermission {
  const { currentRoleId, currentPositionId, roles, positions } = useRbac();
  const all = getEffectivePermissions(currentRoleId, currentPositionId, roles, positions);
  return resolvePermissions(all, moduleId, action);
}
