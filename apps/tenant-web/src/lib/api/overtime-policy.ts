// Overtime policy — read-only lookup, not a full CRUD entity (one active
// policy per workspace, resolved server-side). See dashboard.ts for the
// same pattern applied to other single-object endpoints.
import { apiRequest, type ApiResponse } from "@/lib/api/client";

export interface OvertimePolicy {
  id: string;
  name: string;
  description: string | null;
  dailyThresholdHours: number | null;
  weeklyThresholdHours: number | null;
  baseMultiplier: number;
  weekendMultiplier: number | null;
  holidayMultiplier: number | null;
  requiresApproval: boolean;
  autoApproveMaxHours: number | null;
  allowCompTime: boolean;
  compTimeRate: number | null;
  compTimeExpiryDays: number | null;
}

export const overtimePolicyApi = {
  get(): Promise<ApiResponse<OvertimePolicy | null>> {
    return apiRequest<OvertimePolicy | null>("/api/overtime/policy");
  },
};
