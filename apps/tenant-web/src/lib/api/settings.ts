import { apiRequest, type ApiResponse } from "@/lib/api/client";

// General = the ACTIVE WORKSPACE (name/description/timezone; slug and
// isDefault are read-only context). Company identity and locale/date
// preferences are tenant-level and live on the organization payload.
export interface GeneralSettingsPayload {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  timezone: string | null;
  isDefault: boolean;
  counts?: { members: number; employees: number };
}

export type GeneralSettingsUpdate = Partial<
  Pick<GeneralSettingsPayload, "name" | "description" | "timezone">
>;

export interface OrganizationSettingsPayload {
  name: string;
  slug: string; // read-only: tenant subdomain is platform infrastructure
  logoUrl: string | null;
  timezone: string;
  locale: string;
  dateFormat: string;
  firstDayOfWeek: string;
  legalName: string | null;
  ein: string | null;
  industry: string | null;
  companySize: string | null;
  fiscalYearStart: string;
  holidayCalendar: string | null;
  workingDays: string;
  standardHours: number;
  probationMonths: number;
}

export type OrganizationSettingsUpdate = Partial<Omit<OrganizationSettingsPayload, "slug">>;

export const settingsApi = {
  getGeneralSettings(): Promise<ApiResponse<GeneralSettingsPayload>> {
    return apiRequest<GeneralSettingsPayload>("/api/settings/general");
  },

  updateGeneralSettings(data: GeneralSettingsUpdate): Promise<ApiResponse<GeneralSettingsPayload>> {
    return apiRequest<GeneralSettingsPayload>("/api/settings/general", {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  getOrganizationSettings(): Promise<ApiResponse<OrganizationSettingsPayload>> {
    return apiRequest<OrganizationSettingsPayload>("/api/settings/organization");
  },

  updateOrganizationSettings(data: OrganizationSettingsUpdate): Promise<ApiResponse<OrganizationSettingsPayload>> {
    return apiRequest<OrganizationSettingsPayload>("/api/settings/organization", {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },
};
