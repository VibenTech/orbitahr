"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { PANEL_REGISTRY } from "./panel-registry";

/* ------------------------------------------------------------------ */
/* Roles / positions catalog                                           */
/* ------------------------------------------------------------------ */

export type RoleDef = {
  id: string;
  label: string;
  description: string;
  level: "exec" | "manager" | "individual" | "admin";
  /** default panel ids shown for this role */
  defaultPanels: string[];
};

export const ROLES: RoleDef[] = [
  {
    id: "hr-director",
    label: "HR Director",
    description: "Full org visibility — health, payroll, compliance, approvals",
    level: "exec",
    defaultPanels: [
      "greeting",
      "kpi-org-health", "kpi-attendance", "kpi-payroll", "kpi-approvals",
      "headcount-trend", "ai-insights",
      "department-overview", "attendance-today",
      "recent-activity",
      "todays-meetings", "birthdays", "announcement",
      "quick-actions",
    ],
  },
  {
    id: "manager",
    label: "People Manager",
    description: "Team-focused — attendance, approvals, 1:1s, recognition",
    level: "manager",
    defaultPanels: [
      "greeting",
      "kpi-attendance", "kpi-approvals",
      "recent-activity", "todays-meetings",
      "ai-insights", "birthdays",
      "announcement", "quick-actions",
    ],
  },
  {
    id: "employee",
    label: "Employee",
    description: "Personal — meetings, birthdays, announcements, quick actions",
    level: "individual",
    defaultPanels: [
      "greeting",
      "todays-meetings", "birthdays", "announcement", "quick-actions",
    ],
  },
  {
    id: "finance",
    label: "Finance Lead",
    description: "Compensation focus — payroll, expenses, headcount cost",
    level: "exec",
    defaultPanels: [
      "greeting",
      "kpi-payroll", "kpi-approvals",
      "headcount-trend", "department-overview",
      "recent-activity", "ai-insights",
      "announcement", "quick-actions",
    ],
  },
  {
    id: "executive",
    label: "C-Suite Executive",
    description: "Strategic — org health, trends, AI insights, announcements",
    level: "exec",
    defaultPanels: [
      "greeting",
      "kpi-org-health", "kpi-attendance", "kpi-payroll",
      "headcount-trend", "ai-insights",
      "department-overview",
      "announcement", "quick-actions",
    ],
  },
  {
    id: "recruiter",
    label: "Recruiter",
    description: "Hiring focus — headcount, approvals, activity, quick actions",
    level: "individual",
    defaultPanels: [
      "greeting",
      "kpi-approvals",
      "headcount-trend", "department-overview",
      "recent-activity",
      "announcement", "quick-actions",
    ],
  },
];

export const ROLE_MAP: Record<string, RoleDef> = Object.fromEntries(
  ROLES.map((r) => [r.id, r]),
);

/* ------------------------------------------------------------------ */
/* Panel config store                                                  */
/* ------------------------------------------------------------------ */

export type RolePanelConfig = {
  /** ordered list of enabled panel ids */
  panels: string[];
};

type PanelConfigState = {
  /** per-role configs */
  configs: Record<string, RolePanelConfig>;
  /** the role currently being previewed on the dashboard */
  activeRole: string;
  /** the role currently being edited in the configurator */
  editingRole: string;

  setActiveRole: (roleId: string) => void;
  setEditingRole: (roleId: string) => void;

  /** get the ordered panel ids for a role (falls back to role defaults) */
  getPanels: (roleId: string) => string[];

  /** enable a panel for a role (append to end) */
  enablePanel: (roleId: string, panelId: string) => void;
  /** disable a panel for a role */
  disablePanel: (roleId: string, panelId: string) => void;
  /** toggle a panel */
  togglePanel: (roleId: string, panelId: string) => void;
  /** move a panel to a new index */
  movePanel: (roleId: string, panelId: string, toIndex: number) => void;
  /** reorder: move up */
  moveUp: (roleId: string, panelId: string) => void;
  /** reorder: move down */
  moveDown: (roleId: string, panelId: string) => void;
  /** reset a role to its default config */
  resetRole: (roleId: string) => void;
  /** reset all roles */
  resetAll: () => void;
};

function defaultConfigs(): Record<string, RolePanelConfig> {
  return Object.fromEntries(
    ROLES.map((r) => [r.id, { panels: [...r.defaultPanels] }]),
  );
}

export const usePanelConfig = create<PanelConfigState>()(
  persist(
    (set, get) => ({
      configs: defaultConfigs(),
      activeRole: "hr-director",
      editingRole: "hr-director",

      setActiveRole: (roleId) => set({ activeRole: roleId }),
      setEditingRole: (roleId) => set({ editingRole: roleId }),

      getPanels: (roleId) => {
        const cfg = get().configs[roleId];
        if (cfg) return cfg.panels;
        const role = ROLE_MAP[roleId];
        return role ? role.defaultPanels : [];
      },

      enablePanel: (roleId, panelId) =>
        set((s) => {
          const cur = s.configs[roleId]?.panels ?? [];
          if (cur.includes(panelId)) return s;
          return {
            configs: { ...s.configs, [roleId]: { panels: [...cur, panelId] } },
          };
        }),

      disablePanel: (roleId, panelId) =>
        set((s) => {
          const cur = s.configs[roleId]?.panels ?? [];
          const def = PANEL_REGISTRY.find((p) => p.id === panelId);
          // locked panels can't be disabled
          if (def?.locked) return s;
          return {
            configs: { ...s.configs, [roleId]: { panels: cur.filter((p) => p !== panelId) } },
          };
        }),

      togglePanel: (roleId, panelId) => {
        const cur = get().configs[roleId]?.panels ?? [];
        if (cur.includes(panelId)) get().disablePanel(roleId, panelId);
        else get().enablePanel(roleId, panelId);
      },

      movePanel: (roleId, panelId, toIndex) =>
        set((s) => {
          const cur = [...(s.configs[roleId]?.panels ?? [])];
          const from = cur.indexOf(panelId);
          if (from === -1) return s;
          cur.splice(from, 1);
          cur.splice(Math.max(0, Math.min(toIndex, cur.length)), 0, panelId);
          return { configs: { ...s.configs, [roleId]: { panels: cur } } };
        }),

      moveUp: (roleId, panelId) =>
        set((s) => {
          const cur = [...(s.configs[roleId]?.panels ?? [])];
          const i = cur.indexOf(panelId);
          if (i <= 0) return s;
          [cur[i - 1], cur[i]] = [cur[i], cur[i - 1]];
          return { configs: { ...s.configs, [roleId]: { panels: cur } } };
        }),

      moveDown: (roleId, panelId) =>
        set((s) => {
          const cur = [...(s.configs[roleId]?.panels ?? [])];
          const i = cur.indexOf(panelId);
          if (i === -1 || i >= cur.length - 1) return s;
          [cur[i + 1], cur[i]] = [cur[i], cur[i + 1]];
          return { configs: { ...s.configs, [roleId]: { panels: cur } } };
        }),

      resetRole: (roleId) =>
        set((s) => {
          const role = ROLE_MAP[roleId];
          if (!role) return s;
          return { configs: { ...s.configs, [roleId]: { panels: [...role.defaultPanels] } } };
        }),

      resetAll: () => set({ configs: defaultConfigs() }),
    }),
    { name: "orbitahr-panel-config" },
  ),
);
