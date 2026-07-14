"use client";

/**
 * One-on-one calendar — a month-grid view of scheduled 1:1s, opened from the
 * Team module's "Calendar" button. Reads live meetings via useOneOnOnes and
 * lets the user jump straight into scheduling from any day.
 *
 * Opened imperatively via `openOneOnOneCalendar()`; mounted once by the layout.
 */
import * as React from "react";
import { create } from "zustand";
import {
  OrbitaSheet,
  OrbitaSheetContent,
  OrbitaSheetHeader,
  OrbitaSheetBody,
  OrbitaSheetFooter,
} from "@/components/ui/orbita-sheet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Clock, ExternalLink, CheckCircle2, XCircle, Pencil } from "lucide-react";
import { useOneOnOnes } from "@/hooks/use-entities";
import { openActionById, openEditSheet } from "@/lib/orbita/action-registry";
import { performStatusChange, performDelete } from "@/services/crud-dispatcher";
import { toast } from "sonner";
import type { OneOnOne } from "@/types";

type CalendarStore = { open: boolean; openCalendar: () => void; close: () => void };
export const useOneOnOneCalendarStore = create<CalendarStore>((set) => ({
  open: false,
  openCalendar: () => set({ open: true }),
  close: () => set({ open: false }),
}));

export function openOneOnOneCalendar() {
  useOneOnOneCalendarStore.getState().openCalendar();
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const STATUS_TONE: Record<string, string> = {
  SCHEDULED: "bg-primary/10 text-primary ring-primary/20",
  COMPLETED: "bg-success/10 text-success ring-success/20",
  CANCELLED: "bg-muted text-muted-foreground line-through ring-border",
};

export function OneOnOneCalendarSheet() {
  const { open, close } = useOneOnOneCalendarStore();
  const { items: meetings, isLoading } = useOneOnOnes(undefined, { enabled: open });
  const [cursor, setCursor] = React.useState(() => new Date());
  const [selectedMeeting, setSelectedMeeting] = React.useState<OneOnOne | null>(null);
  const [actionLoading, setActionLoading] = React.useState(false);

  // Group meetings by local YYYY-MM-DD for quick day lookups.
  const byDay = React.useMemo(() => {
    const map = new Map<string, OneOnOne[]>();
    for (const m of meetings) {
      const key = ymd(new Date(m.scheduledAt));
      const list = map.get(key) ?? [];
      list.push(m);
      map.set(key, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => +new Date(a.scheduledAt) - +new Date(b.scheduledAt));
    }
    return map;
  }, [meetings]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const startOffset = firstOfMonth.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = ymd(new Date());

  // Build a 6-row grid (42 cells) covering the month plus leading/trailing padding.
  const cells: (Date | null)[] = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);

  const monthCount = meetings.filter((m) => {
    const d = new Date(m.scheduledAt);
    return d.getFullYear() === year && d.getMonth() === month;
  }).length;

  const scheduleOn = (date?: Date) =>
    openActionById("create-one-on-one", date ? { initialValues: { date: ymd(date) } } : undefined);

  const handleMarkComplete = async (m: OneOnOne) => {
    setActionLoading(true);
    try {
      await performStatusChange("oneOnOnes", m.id, "COMPLETED");
      toast.success("1:1 marked as completed");
      setSelectedMeeting(null);
    } catch {
      toast.error("Failed to update status");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelMeeting = async (m: OneOnOne) => {
    setActionLoading(true);
    try {
      await performDelete("oneOnOnes", m.id);
      toast.success("1:1 cancelled");
      setSelectedMeeting(null);
    } catch {
      toast.error("Failed to cancel meeting");
    } finally {
      setActionLoading(false);
    }
  };

  const handleReschedule = (m: OneOnOne) => {
    setSelectedMeeting(null);
    openEditSheet("create-one-on-one", m.id, "oneOnOnes", {
      title: `Reschedule 1:1 with ${m.attendeeName}`,
    });
  };

  return (
    <>
      <OrbitaSheet open={open} onOpenChange={(v) => !v && close()}>
        <OrbitaSheetContent side="right" size="xl" className="flex flex-col">
          <OrbitaSheetHeader
            title="1:1 Calendar"
            description="Your scheduled one-on-ones across the month."
            icon={<CalendarDays className="h-5 w-5" />}
          />
          <OrbitaSheetBody>
            {/* Month navigator */}
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-[15px] font-semibold text-foreground">
                  {MONTHS[month]} {year}
                </h3>
                <Badge variant="secondary" size="sm">{monthCount} this month</Badge>
              </div>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="icon-sm" onClick={() => setCursor(new Date(year, month - 1, 1))}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button variant="outline" size="sm" onClick={() => setCursor(new Date())}>Today</Button>
                <Button variant="outline" size="icon-sm" onClick={() => setCursor(new Date(year, month + 1, 1))}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {isLoading ? (
              <div className="flex items-center justify-center py-16">
                <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-border">
                {/* Weekday header */}
                <div className="grid grid-cols-7 border-b border-border bg-muted/40">
                  {WEEKDAYS.map((w) => (
                    <div key={w} className="px-2 py-1.5 text-center text-[11px] font-medium text-muted-foreground">{w}</div>
                  ))}
                </div>
                {/* Day grid */}
                <div className="grid grid-cols-7">
                  {cells.map((date, i) => {
                    const key = date ? ymd(date) : `pad-${i}`;
                    const dayMeetings = date ? byDay.get(key) ?? [] : [];
                    const isToday = date && key === todayKey;
                    return (
                      <div
                        key={key}
                        className={cn(
                          "group relative min-h-[92px] border-b border-r border-border p-1.5 last:border-r-0",
                          !date && "bg-muted/20",
                          (i + 1) % 7 === 0 && "border-r-0",
                        )}
                      >
                        {date && (
                          <>
                            <div className="mb-1 flex items-center justify-between">
                              <span
                                className={cn(
                                  "flex h-5 w-5 items-center justify-center rounded-full text-[11px] tabular-nums",
                                  isToday ? "bg-primary font-semibold text-primary-foreground" : "text-muted-foreground",
                                )}
                              >
                                {date.getDate()}
                              </span>
                              <button
                                onClick={() => scheduleOn(date)}
                                className="opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
                                title="Schedule a 1:1"
                                aria-label={`Schedule a 1:1 on ${date.toLocaleDateString()}`}
                              >
                                <Plus className="h-3.5 w-3.5 text-muted-foreground hover:text-primary" />
                              </button>
                            </div>
                            <div className="space-y-1">
                              {dayMeetings.slice(0, 3).map((m) => (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => setSelectedMeeting(m)}
                                  className={cn("w-full text-left truncate rounded px-1 py-0.5 text-[10px] ring-1 transition-opacity hover:opacity-80 focus:outline-none focus:ring-2", STATUS_TONE[m.status] ?? STATUS_TONE.SCHEDULED)}
                                  title={`${m.attendeeName} · ${new Date(m.scheduledAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`}
                                >
                                  {new Date(m.scheduledAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} {m.attendeeName}
                                </button>
                              ))}
                              {dayMeetings.length > 3 && (
                                <div className="px-1 text-[10px] text-muted-foreground">+{dayMeetings.length - 3} more</div>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Upcoming list under the grid */}
            {!isLoading && (
              <div className="mt-5">
                <p className="mb-2 text-[13px] font-medium text-foreground">Next up</p>
                {meetings.filter((m) => new Date(m.scheduledAt) >= new Date() && m.status === "SCHEDULED").length === 0 ? (
                  <p className="text-[13px] text-muted-foreground">No upcoming 1:1s scheduled.</p>
                ) : (
                  <div className="space-y-1.5">
                    {meetings
                      .filter((m) => new Date(m.scheduledAt) >= new Date() && m.status === "SCHEDULED")
                      .sort((a, b) => +new Date(a.scheduledAt) - +new Date(b.scheduledAt))
                      .slice(0, 5)
                      .map((m) => (
                        <div
                          key={m.id}
                          onClick={() => setSelectedMeeting(m)}
                          className="flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-[13px] transition-colors hover:bg-muted/50"
                        >
                          <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="font-medium text-foreground">{m.attendeeName}</span>
                          <span className="text-muted-foreground">
                            {new Date(m.scheduledAt).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                          </span>
                          <span className="ml-auto text-[11px] text-muted-foreground">{m.durationMinutes}m</span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}
          </OrbitaSheetBody>
          <OrbitaSheetFooter>
            <Button variant="outline" onClick={close}>Close</Button>
            <div className="flex-1" />
            <Button className="gap-1.5" onClick={() => scheduleOn()}>
              <Plus className="h-4 w-4" /> Schedule 1:1
            </Button>
          </OrbitaSheetFooter>
        </OrbitaSheetContent>
      </OrbitaSheet>

      {/* Meeting Detail & Management Modal */}
      {selectedMeeting && (
        <Dialog open={!!selectedMeeting} onOpenChange={(v) => !v && setSelectedMeeting(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <div className="flex items-center justify-between">
                <DialogTitle>1:1 Meeting Details</DialogTitle>
                <Badge variant="outline" className={STATUS_TONE[selectedMeeting.status]}>
                  {selectedMeeting.status}
                </Badge>
              </div>
              <DialogDescription>
                Between {selectedMeeting.organizerName} and {selectedMeeting.attendeeName}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-2 text-sm">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Clock className="h-4 w-4" />
                <span>
                  {new Date(selectedMeeting.scheduledAt).toLocaleString("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}{" "}
                  ({selectedMeeting.durationMinutes} minutes)
                </span>
              </div>

              {selectedMeeting.location && (
                <div className="text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">Location:</span> {selectedMeeting.location}
                </div>
              )}

              {selectedMeeting.meetingLink && (
                <div className="flex items-center gap-1 text-xs">
                  <span className="font-medium text-foreground">Join link:</span>
                  <a
                    href={selectedMeeting.meetingLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-primary underline"
                  >
                    {selectedMeeting.meetingLink} <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}

              {selectedMeeting.agenda && (
                <div className="rounded-md bg-muted/40 p-2.5">
                  <p className="text-xs font-semibold text-foreground">Agenda</p>
                  <p className="mt-1 text-xs text-muted-foreground whitespace-pre-wrap">{selectedMeeting.agenda}</p>
                </div>
              )}

              {selectedMeeting.notes && (
                <div className="rounded-md bg-muted/40 p-2.5">
                  <p className="text-xs font-semibold text-foreground">Notes</p>
                  <p className="mt-1 text-xs text-muted-foreground whitespace-pre-wrap">{selectedMeeting.notes}</p>
                </div>
              )}
            </div>
            <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
              <div className="flex gap-2">
                {selectedMeeting.status === "SCHEDULED" && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={actionLoading}
                    onClick={() => handleMarkComplete(selectedMeeting)}
                    className="gap-1 text-success"
                  >
                    <CheckCircle2 className="h-4 w-4" /> Mark Complete
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={actionLoading}
                  onClick={() => handleReschedule(selectedMeeting)}
                  className="gap-1"
                >
                  <Pencil className="h-4 w-4" /> Reschedule
                </Button>
              </div>
              <Button
                variant="destructive"
                size="sm"
                disabled={actionLoading}
                onClick={() => handleCancelMeeting(selectedMeeting)}
                className="gap-1"
              >
                <XCircle className="h-4 w-4" /> Cancel Meeting
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
