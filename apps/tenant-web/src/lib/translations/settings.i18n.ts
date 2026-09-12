export const settingsTranslations = {
  title: "Settings",
  description: "Configure workspace parameters, permissions, integrations, and company profile.",
  tabGeneral: "General",
  tabOrganization: "Organization",
  tabRoles: "Roles & Permissions",
  tabWorkspaces: "Workspaces",
  tabDepartments: "Departments",
  tabPositions: "Positions",
  tabJobBoard: "Career Portal",
  tabIntegrations: "Connected Apps",
  tabSecurity: "Security",
  saveChanges: "Save changes",
  savedSuccess: "Settings saved successfully",
  companyName: "Company name",
  workspaceSlug: "Workspace slug",
  timezone: "Workspace timezone",
  currency: "Base currency",
  dateFormat: "Date format",
  weekStart: "Week starts on",
} as const;

export type SettingsTranslationKey = keyof typeof settingsTranslations;
