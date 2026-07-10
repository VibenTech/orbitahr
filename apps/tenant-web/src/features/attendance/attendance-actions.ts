"use client";

/**
 * Attendance page actions — real, data-backed flows that replace the earlier
 * toast-only stubs:
 *   • openAttendanceExport  — asks the operator how much history to export,
 *                             then downloads a CSV from the backend export route.
 *   • exportAttendanceRowsCsv — client-side CSV of an explicit row selection
 *                             (used by table bulk-export).
 *   • openAttendanceRules   — loads the workspace clock-in rules (AttendancePolicy)
 *                             and saves edits back; these rules drive lateness,
 *                             half/full-day and allowed-source enforcement at check-in.
 */
import { Clock, Settings2, Download } from "lucide-react";
import { openAction } from "@/lib/orbita/modal-store";
import { apiRequest } from "@/lib/api/client";
import type { Attendance, AttendanceSource } from "@/types";

/* ── Export ─────────────────────────────────────────────────────────── */

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Turn a preset + optional custom dates into an inclusive [start, end] range (yyyy-mm-dd). */
function resolveRange(range: string, customStart?: string, customEnd?: string): { start: string; end: string } {
  const today = new Date();
  const end = ymd(today);
  const back = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() - days);
    return ymd(d);
  };
  switch (range) {
    case "last7":
      return { start: back(6), end };
    case "last30":
      return { start: back(29), end };
    case "last90":
      return { start: back(89), end };
    case "thisMonth":
      return { start: ymd(new Date(today.getFullYear(), today.getMonth(), 1)), end };
    case "lastMonth": {
      const first = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const last = new Date(today.getFullYear(), today.getMonth(), 0);
      return { start: ymd(first), end: ymd(last) };
    }
    case "ytd":
      return { start: ymd(new Date(today.getFullYear(), 0, 1)), end };
    case "custom": {
      const s = customStart ? customStart.slice(0, 10) : back(29);
      const e = customEnd ? customEnd.slice(0, 10) : end;
      return s <= e ? { start: s, end: e } : { start: e, end: s };
    }
    default:
      return { start: back(29), end };
  }
}

function triggerDownload(filename: string, content: string, mime = "text/csv;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Open the "Export attendance" sheet. The operator picks how much history to
 * export (the required range prompt), then we stream a CSV from the backend.
 */
export function openAttendanceExport() {
  openAction({
    id: "export-attendance",
    title: "Export Attendance",
    description: "Choose how much attendance history to export as a CSV.",
    icon: Download,
    iconTone: "info",
    submitLabel: "Export CSV",
    size: "default",
    fields: [
      {
        name: "range",
        label: "Time range",
        type: "select",
        required: true,
        default: "last30",
        helper: "How much data to export",
        options: [
          { label: "Last 7 days", value: "last7" },
          { label: "Last 30 days", value: "last30" },
          { label: "Last 90 days", value: "last90" },
          { label: "This month", value: "thisMonth" },
          { label: "Last month", value: "lastMonth" },
          { label: "Year to date", value: "ytd" },
          { label: "Custom range…", value: "custom" },
        ],
      },
      { name: "startDate", label: "From (custom only)", type: "date", helper: "Used when range is Custom" },
      { name: "endDate", label: "To (custom only)", type: "date", helper: "Used when range is Custom" },
    ],
    onSubmit: async (v) => {
      const { start, end } = resolveRange(v.range, v.startDate, v.endDate);
      const qs = new URLSearchParams({ startDate: start, endDate: end });
      const res = await fetch(`/api/attendance/export?${qs.toString()}`, {
        method: "GET",
        credentials: "same-origin",
        headers: { Accept: "text/csv" },
      });
      if (!res.ok) {
        let message = "Export failed";
        try {
          const body = await res.json();
          if (body?.message) message = body.message;
        } catch {
          /* non-JSON error body */
        }
        throw new Error(message);
      }
      const text = await res.text();
      triggerDownload(`attendance-${start}_to_${end}.csv`, text);
      const count = text.trim() ? Math.max(0, text.trim().split(/\r?\n/).length - 1) : 0;
      return count > 0
        ? `Exported ${count} attendance record${count === 1 ? "" : "s"} (${start} → ${end})`
        : `No attendance records found for ${start} → ${end}`;
    },
  });
}

/** Build and download a CSV for an explicit set of already-loaded rows (bulk export). */
export function exportAttendanceRowsCsv(
  rows: Attendance[],
  displayName: (userId: string) => string,
  displayDept: (userId: string) => string,
  filename = "attendance-selection.csv",
): number {
  const headers = [
    "Date", "Employee", "Department", "Check In", "Check Out", "Status",
    "Total Hours", "Overtime Hours", "Break (min)", "Late", "Early Leave", "Remote", "Source", "Approval", "Notes",
  ];
  const esc = (val: unknown): string => {
    const s = val === null || val === undefined ? "" : String(val);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const time = (iso?: string | null) =>
    iso ? new Date(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false }) : "";
  const yn = (b: boolean) => (b ? "Yes" : "");
  const lines = [headers.join(",")];
  for (const r of rows) {
    lines.push(
      [
        r.date.slice(0, 10),
        r.employeeName || displayName(r.userId),
        r.department || displayDept(r.userId),
        time(r.checkIn),
        time(r.checkOut),
        r.status,
        (r.totalHours ?? 0).toFixed(2),
        (r.overtimeHours ?? 0).toFixed(2),
        r.breakMinutes,
        yn(r.isLate),
        yn(r.isEarly),
        yn(r.isRemote),
        r.source,
        r.approvalStatus,
        r.notes ?? "",
      ]
        .map(esc)
        .join(","),
    );
  }
  triggerDownload(filename, lines.join("\r\n"));
  return rows.length;
}

/* ── Clock-in rules (AttendancePolicy) ──────────────────────────────── */

type AttendancePolicy = {
  id: string;
  name: string;
  standardCheckIn: string;
  standardCheckOut: string;
  graceLateMinutes: number;
  graceEarlyLeaveMinutes: number;
  fullDayHours: number;
  halfDayUnderHours: number;
  autoCheckoutAfterHours: number | null;
  allowedSources: AttendanceSource[];
  requireGeofence: boolean;
  geofenceRadiusM: number | null;
  weekendDays: string;
};

/**
 * Load the workspace clock-in rules and open an editor. Saving PUTs the policy
 * back to tenant-api, which then applies it to every check-in / check-out.
 */
export async function openAttendanceRules() {
  let policy: AttendancePolicy | null = null;
  try {
    const res = await apiRequest<AttendancePolicy>("/api/attendance/policy");
    policy = res.data ?? null;
  } catch {
    policy = null;
  }

  const sources = policy?.allowedSources ?? ["WEB", "BIOMETRIC", "MOBILE", "MANUAL"];
  const has = (s: AttendanceSource) => sources.includes(s);

  openAction({
    id: "attendance-rules",
    title: "Clock-in Rules",
    description: "Define the standard workday and how attendance is derived. These rules apply to every check-in.",
    icon: Settings2,
    iconTone: "primary",
    submitLabel: "Save rules",
    size: "lg",
    initialValues: policy
      ? {
          standardCheckIn: policy.standardCheckIn,
          standardCheckOut: policy.standardCheckOut,
          graceLateMinutes: policy.graceLateMinutes,
          graceEarlyLeaveMinutes: policy.graceEarlyLeaveMinutes,
          fullDayHours: policy.fullDayHours,
          halfDayUnderHours: policy.halfDayUnderHours,
          weekendDays: policy.weekendDays,
          requireGeofence: policy.requireGeofence,
          geofenceRadiusM: policy.geofenceRadiusM ?? "",
          allowWeb: has("WEB"),
          allowBiometric: has("BIOMETRIC"),
          allowMobile: has("MOBILE"),
          allowManual: has("MANUAL"),
        }
      : undefined,
    fields: [
      { name: "standardCheckIn", label: "Standard check-in", type: "text", placeholder: "09:00", required: true, helper: "HH:mm", colSpan: 1 },
      { name: "standardCheckOut", label: "Standard check-out", type: "text", placeholder: "17:00", required: true, helper: "HH:mm", colSpan: 1 },
      { name: "graceLateMinutes", label: "Late grace (min)", type: "number", default: 10, min: 0, colSpan: 1 },
      { name: "graceEarlyLeaveMinutes", label: "Early-leave grace (min)", type: "number", default: 10, min: 0, colSpan: 1 },
      { name: "fullDayHours", label: "Full-day hours", type: "number", default: 8, min: 1, colSpan: 1 },
      { name: "halfDayUnderHours", label: "Half-day under (hours)", type: "number", default: 4, min: 0, colSpan: 1 },
      { name: "weekendDays", label: "Weekend days", type: "text", placeholder: "sat,sun", helper: "Comma-separated", colSpan: 2 },
      { name: "allowWeb", label: "Allow web check-in", type: "toggle", default: true, colSpan: 1 },
      { name: "allowBiometric", label: "Allow biometric check-in", type: "toggle", default: true, colSpan: 1 },
      { name: "allowMobile", label: "Allow mobile check-in", type: "toggle", default: true, colSpan: 1 },
      { name: "allowManual", label: "Allow manual entry", type: "toggle", default: true, colSpan: 1 },
      { name: "requireGeofence", label: "Require location (geofence)", type: "toggle", default: false, colSpan: 1 },
      { name: "geofenceRadiusM", label: "Geofence radius (m)", type: "number", min: 0, colSpan: 1 },
    ],
    onSubmit: async (v) => {
      const allowedSources = [
        v.allowWeb ? "WEB" : null,
        v.allowBiometric ? "BIOMETRIC" : null,
        v.allowMobile ? "MOBILE" : null,
        v.allowManual ? "MANUAL" : null,
      ].filter(Boolean) as string[];

      const timeOk = (t: unknown) => typeof t === "string" && /^([01]?\d|2[0-3]):[0-5]\d$/.test(t.trim());
      if (!timeOk(v.standardCheckIn) || !timeOk(v.standardCheckOut)) {
        throw new Error("Check-in and check-out must be valid HH:mm times");
      }

      const body: Record<string, unknown> = {
        standardCheckIn: v.standardCheckIn,
        standardCheckOut: v.standardCheckOut,
        graceLateMinutes: Number(v.graceLateMinutes) || 0,
        graceEarlyLeaveMinutes: Number(v.graceEarlyLeaveMinutes) || 0,
        fullDayHours: Number(v.fullDayHours) || 8,
        halfDayUnderHours: Number(v.halfDayUnderHours) || 0,
        weekendDays: String(v.weekendDays ?? "").trim() || "sat,sun",
        allowedSources,
        requireGeofence: !!v.requireGeofence,
        geofenceRadiusM: v.geofenceRadiusM === "" || v.geofenceRadiusM === undefined ? null : Number(v.geofenceRadiusM),
      };

      const res = await apiRequest<AttendancePolicy>("/api/attendance/policy", {
        method: "PUT",
        body: JSON.stringify(body),
      });
      if (!res.success) throw new Error(res.message || "Failed to save rules");
      return "Clock-in rules saved — they now apply to all check-ins";
    },
  });
}
