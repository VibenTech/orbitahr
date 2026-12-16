"use client";

import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Clock, LogIn, LogOut, Coffee, Play } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { attendanceApi, getPunchLocation, type TodayAttendance } from "@/lib/api/attendance";
import { usePlanFeatures } from "@/hooks/use-permission";
import { moduleInPlan } from "@/lib/orbita/feature-gate";
import { useActiveWorkspaceId, useAuthStore, useUser } from "@/lib/stores/auth-store";
import { resolvePermissions, type Permission } from "@/lib/orbita/rbac";

/**
 * Employee self-service punch widget.
 *
 * The backend has always exposed check-in / check-out / break endpoints; until
 * now nothing in the web app called them, so employees could not actually clock
 * in — attendance depended entirely on HR typing it in by hand.
 */

function fmtClock(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

/** Worked time so far: check-in → (check-out or now), minus break minutes. */
function elapsedLabel(today: TodayAttendance | null, now: number): string {
  if (!today?.checkIn) return "0h 00m";
  const start = new Date(today.checkIn).getTime();
  const end = today.checkOut ? new Date(today.checkOut).getTime() : now;
  const mins = Math.max(0, Math.round((end - start) / 60_000) - (today.breakMinutes ?? 0));
  return `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, "0")}m`;
}

/**
 * Whether the signed-in user has an explicit time-clock:create grant.
 *
 * Deliberately NOT useCan(): that short-circuits to `true` for Super Admins,
 * which is exactly how owners ended up with a punch clock they never asked for.
 * A Super Admin who does clock in enables Time Clock on their role in
 * Settings → Roles & Permissions, and it shows up here via permissionRules.
 */
function useHasTimeClock(): boolean {
  const rules = useAuthStore((s) => s.user?.permissionRules) as Permission[] | undefined;
  const features = usePlanFeatures();
  return React.useMemo(
    () => moduleInPlan("time-clock", features) && resolvePermissions(rules ?? [], "time-clock", "create").allowed,
    [rules, features],
  );
}

export function LivePunchCard({ className = "mt-4" }: { className?: string } = {}) {
  const queryClient = useQueryClient();
  const workspaceId = useActiveWorkspaceId();
  const user = useUser();
  const hasTimeClock = useHasTimeClock();
  // Punching needs both the grant and an employee record to punch against.
  const canPunch = hasTimeClock && !!user?.employeeId;
  const [busy, setBusy] = React.useState<string | null>(null);
  const [now, setNow] = React.useState(() => Date.now());

  const { data: today, isLoading } = useQuery({
    queryKey: ["attendance", workspaceId, "today"],
    queryFn: async () => (await attendanceApi.today()).data ?? null,
    enabled: canPunch,
  });

  // Drives the live elapsed-time counter while the employee is clocked in.
  React.useEffect(() => {
    if (!today?.checkIn || today?.checkOut) return;
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, [today?.checkIn, today?.checkOut]);

  // No grant, or a login with no employee profile (e.g. a platform-created
  // admin): render nothing rather than a card they can't act on.
  if (!canPunch) return null;

  const checkedIn = !!today?.checkIn;
  const checkedOut = !!today?.checkOut;
  const onBreak = !!today?.onBreak;

  const run = async (label: string, fn: () => Promise<{ success: boolean; message: string }>) => {
    setBusy(label);
    try {
      const res = await fn();
      if (!res.success) throw new Error(res.message);
      toast.success(res.message);
      // Refresh both the widget and every attendance list/KPI on the page.
      await queryClient.invalidateQueries({ queryKey: ["attendance"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : `Failed to ${label}`);
    } finally {
      setBusy(null);
    }
  };

  // The policy may require a geofence; send coordinates when the browser will
  // give them and let the server decide whether they were mandatory.
  const punchIn = () =>
    run("check in", async () => attendanceApi.checkIn({ ...(await getPunchLocation()) }));
  const punchOut = () =>
    run("check out", async () => attendanceApi.checkOut({ ...(await getPunchLocation()) }));

  const status = checkedOut
    ? { label: "Checked out", tone: "secondary" as const }
    : onBreak
      ? { label: "On break", tone: "warning" as const }
      : checkedIn
        ? { label: "Clocked in", tone: "success" as const }
        : { label: "Not clocked in", tone: "secondary" as const };

  return (
    <Card className={className}>
      <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
              checkedIn && !checkedOut ? "bg-success/10 text-success" : "bg-muted text-muted-foreground",
            )}
          >
            <Clock className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-foreground">My attendance today</p>
              <Badge variant={status.tone} size="sm" dot>{status.label}</Badge>
            </div>
            <p className="text-[12px] text-muted-foreground">
              {isLoading
                ? "Loading…"
                : `In ${fmtClock(today?.checkIn)} · Out ${fmtClock(today?.checkOut)} · Worked ${elapsedLabel(today ?? null, now)}${
                    today?.breakMinutes ? ` · Break ${today.breakMinutes}m` : ""
                  }`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!checkedIn && (
            <Button size="sm" className="gap-1.5" disabled={!!busy || isLoading} onClick={punchIn}>
              <LogIn className="h-4 w-4" /> {busy === "check in" ? "Checking in…" : "Clock in"}
            </Button>
          )}

          {checkedIn && !checkedOut && (
            <>
              {onBreak ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  disabled={!!busy}
                  onClick={() => run("end break", attendanceApi.endBreak)}
                >
                  <Play className="h-4 w-4" /> {busy === "end break" ? "Ending…" : "End break"}
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  disabled={!!busy}
                  onClick={() => run("start break", attendanceApi.startBreak)}
                >
                  <Coffee className="h-4 w-4" /> {busy === "start break" ? "Starting…" : "Start break"}
                </Button>
              )}
              <Button size="sm" variant="destructive" className="gap-1.5" disabled={!!busy || onBreak} onClick={punchOut}>
                <LogOut className="h-4 w-4" /> {busy === "check out" ? "Checking out…" : "Clock out"}
              </Button>
            </>
          )}

          {checkedOut && (
            <p className="text-[12px] text-muted-foreground">
              You're done for today — {elapsedLabel(today ?? null, now)} logged.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
