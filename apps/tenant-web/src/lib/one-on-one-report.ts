"use client";

/**
 * 1:1 cadence report — summarizes each team member's one-on-one history so a
 * manager can see who they're neglecting. Computed client-side from the already
 * loaded team + meetings, then handed to `downloadSheet` for CSV/Excel export.
 */
import type { OneOnOne } from "@/types";
import { downloadSheet } from "@/lib/spreadsheet";

/** Days after which a member with no upcoming 1:1 is considered overdue. */
const OVERDUE_DAYS = 30;

function fmtDate(d: Date | null): string {
  if (!d) return "";
  return d.toISOString().slice(0, 10);
}

function daysBetween(a: Date, b: Date): number {
  return Math.round(Math.abs(+a - +b) / 86_400_000);
}

export interface OneOnOneReportRow {
  Member: string;
  Role: string;
  "Total 1:1s": number;
  Completed: number;
  Upcoming: number;
  Cancelled: number;
  "Last 1:1": string;
  "Next 1:1": string;
  "Days since last": string;
  "Avg cadence (days)": string;
  Status: string;
}

/**
 * Build one report row per team member. `meetings` should be the full 1:1 set
 * (any status); rows are matched to members by `attendeeId`.
 */
export function buildOneOnOneReport(
  team: { id: string; name: string; role?: string | null }[],
  meetings: OneOnOne[],
): OneOnOneReportRow[] {
  const now = new Date();
  const byAttendee = new Map<string, OneOnOne[]>();
  for (const m of meetings) {
    const list = byAttendee.get(m.attendeeId) ?? [];
    list.push(m);
    byAttendee.set(m.attendeeId, list);
  }

  return team.map((member) => {
    const mine = (byAttendee.get(member.id) ?? []).filter((m) => m.status !== "CANCELLED");
    const cancelled = (byAttendee.get(member.id) ?? []).length - mine.length;
    const sorted = [...mine].sort((a, b) => +new Date(a.scheduledAt) - +new Date(b.scheduledAt));

    const past = sorted.filter((m) => new Date(m.scheduledAt) <= now);
    const future = sorted.filter((m) => new Date(m.scheduledAt) > now && m.status === "SCHEDULED");
    const completed = mine.filter((m) => m.status === "COMPLETED").length;

    const lastDate = past.length ? new Date(past[past.length - 1].scheduledAt) : null;
    const nextDate = future.length ? new Date(future[0].scheduledAt) : null;

    // Average gap between consecutive past 1:1s.
    let avgCadence = "";
    if (past.length >= 2) {
      let total = 0;
      for (let i = 1; i < past.length; i++) {
        total += daysBetween(new Date(past[i].scheduledAt), new Date(past[i - 1].scheduledAt));
      }
      avgCadence = String(Math.round(total / (past.length - 1)));
    }

    const daysSince = lastDate ? daysBetween(now, lastDate) : null;
    let status: string;
    if (nextDate) status = "On track";
    else if (mine.length === 0) status = "Never met";
    else if (daysSince !== null && daysSince > OVERDUE_DAYS) status = "Overdue";
    else status = "Needs scheduling";

    return {
      Member: member.name,
      Role: member.role ?? "",
      "Total 1:1s": mine.length,
      Completed: completed,
      Upcoming: future.length,
      Cancelled: cancelled,
      "Last 1:1": fmtDate(lastDate),
      "Next 1:1": fmtDate(nextDate),
      "Days since last": daysSince === null ? "" : String(daysSince),
      "Avg cadence (days)": avgCadence,
      Status: status,
    };
  });
}

const REPORT_HEADERS = [
  "Member", "Role", "Total 1:1s", "Completed", "Upcoming", "Cancelled",
  "Last 1:1", "Next 1:1", "Days since last", "Avg cadence (days)", "Status",
];

export function exportOneOnOneReport(
  team: { id: string; name: string; role?: string | null }[],
  meetings: OneOnOne[],
  format: "csv" | "xlsx",
): void {
  const rows = buildOneOnOneReport(team, meetings);
  downloadSheet(rows as unknown as Record<string, unknown>[], "one-on-one-report", format, {
    sheetName: "1-1 Report",
    headers: REPORT_HEADERS,
  });
}
