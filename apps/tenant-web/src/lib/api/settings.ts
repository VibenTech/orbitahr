import { apiRequest, type ApiResponse } from "@/lib/api/client";

export interface GeneralSettingsPayload {
  name: string;
  slug: string;
  logoUrl: string | null;
  timezone: string;
  locale: string;
  dateFormat: string;
  firstDayOfWeek: string;
}

export interface OrganizationSettingsPayload {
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

export const settingsApi = {
  getGeneralSettings(): Promise<ApiResponse<GeneralSettingsPayload>> {
    return apiRequest<GeneralSettingsPayload>("/api/settings/general");
  },

  updateGeneralSettings(data: Partial<GeneralSettingsPayload>): Promise<ApiResponse<GeneralSettingsPayload>> {
    return apiRequest<GeneralSettingsPayload>("/api/settings/general", {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },

  getOrganizationSettings(): Promise<ApiResponse<OrganizationSettingsPayload>> {
    return apiRequest<OrganizationSettingsPayload>("/api/settings/organization");
  },

  updateOrganizationSettings(data: Partial<OrganizationSettingsPayload>): Promise<ApiResponse<OrganizationSettingsPayload>> {
    return apiRequest<OrganizationSettingsPayload>("/api/settings/organization", {
      method: "PUT",
      body: JSON.stringify(data),
    });
  },
};
