"use client";

/**
 * Attendance page actions — real, data-backed flows:
 *   • openAttendanceExport  — asks the operator how much history to export,
 *                             then downloads a CSV from the backend export route.
 *   • exportAttendanceRowsCsv — client-side CSV of an explicit row selection
 *                             (used by table bulk-export).
 *
 * Clock-in rules (AttendancePolicy) are edited via the full AttendanceRulesSheet
 * in @/components/shell — see openAttendanceRulesSheet().
 */
import { Download } from "lucide-react";
import { openAction } from "@/lib/orbita/modal-store";
import type { Attendance } from "@/types";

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
 * Download a CSV for a resolved range straight from the backend export route.
 * Shared by the export sheet and the one-click report presets.
 *
 * The relative `/api/*` path goes through the Next BFF proxy, which injects the
 * auth token and tenant slug — hence no Authorization header here.
 */
export async function exportAttendanceRange(
  range: string,
  customStart?: string,
  customEnd?: string,
): Promise<string> {
  const { start, end } = resolveRange(range, customStart, customEnd);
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
    onSubmit: (v) => exportAttendanceRange(String(v.range ?? "last30"), typeof v.startDate === "string" ? v.startDate : undefined, typeof v.endDate === "string" ? v.endDate : undefined),
  });
}

/** One-click export presets shown in the Reports tab. Each is a real CSV pull
 *  over a real range — they replace a hardcoded list of fake saved files. */
export const ATTENDANCE_REPORT_PRESETS: { name: string; description: string; range: string }[] = [
  { name: "This month", description: "Every record from the 1st to today", range: "thisMonth" },
  { name: "Last month", description: "The previous calendar month in full", range: "lastMonth" },
  { name: "Last 90 days", description: "A quarter of attendance history", range: "last90" },
  { name: "Year to date", description: "January 1st through today", range: "ytd" },
];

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
