// Biometric sync logs — read-only, derived from PunchEvent rows tagged
// source=BIOMETRIC. Not a CRUD entity, so it doesn't go through crud.ts.
import { apiRequest, type ApiResponse } from "@/lib/api/client";

export interface BiometricSyncLog {
  id: string;
  deviceId: string | null;
  deviceName: string;
  employeeId: string | null;
  employeeName: string;
  punchType: string;
  punchMethod: string | null;
  punchState: string;
  punchTime: string;
  source: string;
}

export const biometricLogsApi = {
  list(limit = 50): Promise<ApiResponse<BiometricSyncLog[]>> {
    return apiRequest<BiometricSyncLog[]>(`/api/biometric/logs?limit=${limit}`);
  },
};
