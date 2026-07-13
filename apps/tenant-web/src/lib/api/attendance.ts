// Self-service attendance calls. These don't fit the generic CRUD service —
// they're verbs on the signed-in employee's own day, not resource CRUD.
import { apiRequest, type ApiResponse } from "@/lib/api/client";
import type { Attendance } from "@/types";

/** Today's record for the signed-in employee. `onBreak` is derived server-side
 *  from the punch log, so a page reload still knows a break is open. */
export type TodayAttendance = Attendance & { onBreak: boolean };

export interface PunchOptions {
  isRemote?: boolean;
  latitude?: number;
  longitude?: number;
}

export const attendanceApi = {
  today(): Promise<ApiResponse<TodayAttendance | null>> {
    return apiRequest<TodayAttendance | null>("/api/attendance/today");
  },

  checkIn(opts: PunchOptions = {}): Promise<ApiResponse<Attendance>> {
    return apiRequest<Attendance>("/api/attendance/check-in", {
      method: "POST",
      body: JSON.stringify({ source: "WEB", ...opts }),
    });
  },

  checkOut(opts: PunchOptions = {}): Promise<ApiResponse<Attendance>> {
    return apiRequest<Attendance>("/api/attendance/check-out", {
      method: "POST",
      body: JSON.stringify(opts),
    });
  },

  startBreak(): Promise<ApiResponse<Attendance>> {
    return apiRequest<Attendance>("/api/attendance/break/start", { method: "POST" });
  },

  endBreak(): Promise<ApiResponse<Attendance>> {
    return apiRequest<Attendance>("/api/attendance/break/end", { method: "POST" });
  },
};

/**
 * Best-effort browser geolocation for a punch.
 *
 * Resolves to undefined rather than rejecting when the user denies permission
 * or the device has no fix: the workspace policy decides whether coordinates
 * are mandatory, and the server returns a clear error if they are. Blocking the
 * punch client-side would deny it for workspaces that don't geofence at all.
 */
export function getPunchLocation(timeoutMs = 8000): Promise<{ latitude: number; longitude: number } | undefined> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return Promise.resolve(undefined);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => resolve(undefined),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60_000 },
    );
  });
}
