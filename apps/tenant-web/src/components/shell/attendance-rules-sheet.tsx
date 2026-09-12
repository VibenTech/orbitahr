"use client";

/**
 * Full clock-in rules editor — replaces the earlier small generic-form sheet.
 * Loads the workspace's AttendancePolicy on open and PUTs the whole thing back
 * to tenant-api on save; these rules drive lateness, half/full-day, overtime,
 * allowed check-in sources and geofence enforcement at check-in.
 */
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import {
  OrbitaSheet,
  OrbitaSheetContent,
  OrbitaSheetHeader,
  OrbitaSheetBody,
  OrbitaSheetFooter,
} from "@/components/ui/orbita-sheet";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Clock,
  MapPin,
  Save,
  RefreshCw,
  Globe,
  Zap,
  Calendar,
  Coffee,
  ArrowUpRight,
  Calculator,
  BellRing,
  Settings2,
  LocateFixed,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api/client";
import { useActiveWorkspaceId } from "@/lib/stores/auth-store";
import type { AttendancePolicy, AttendanceSource } from "@/types";

type RulesSheetState = {
  open: boolean;
  openSheet: () => void;
  close: () => void;
};

const useRulesSheetStore = create<RulesSheetState>((set) => ({
  open: false,
  openSheet: () => set({ open: true }),
  close: () => set({ open: false }),
}));

export function openAttendanceRulesSheet() {
  useRulesSheetStore.getState().openSheet();
}

const DAYS_OF_WEEK = [
  { key: "mon", label: "Mon" },
  { key: "tue", label: "Tue" },
  { key: "wed", label: "Wed" },
  { key: "thu", label: "Thu" },
  { key: "fri", label: "Fri" },
  { key: "sat", label: "Sat" },
  { key: "sun", label: "Sun" },
];

const TIME_RE = /^([01]?\d|2[0-3]):[0-5]\d$/;

type FormState = {
  standardCheckIn: string;
  standardCheckOut: string;
  flexibleTimings: boolean;
  graceLateMinutes: number;
  graceEarlyLeaveMinutes: number;
  fullDayHours: number;
  halfDayUnderHours: number;
  accessWindowStart: string;
  accessWindowEnd: string;
  autoAbsentHours: string;
  workingDays: string[];
  allowWeekendWork: boolean;
  allowHolidayWork: boolean;
  remoteWorkAllowed: boolean;
  standardBreakMinutes: number;
  overtimeTriggerHours: number;
  overtimeMultiplier: number;
  allowWeb: boolean;
  allowBiometric: boolean;
  allowMobile: boolean;
  allowManual: boolean;
  requireGeofence: boolean;
  officeLatitude: string;
  officeLongitude: string;
  geofenceRadiusM: string;
  lateNotifications: boolean;
  overtimeAlerts: boolean;
  autoCheckoutEnabled: boolean;
  autoCheckoutTime: string;
};

const DEFAULT_FORM: FormState = {
  standardCheckIn: "09:00",
  standardCheckOut: "17:00",
  flexibleTimings: false,
  graceLateMinutes: 10,
  graceEarlyLeaveMinutes: 10,
  fullDayHours: 8,
  halfDayUnderHours: 4,
  accessWindowStart: "",
  accessWindowEnd: "",
  autoAbsentHours: "",
  workingDays: ["mon", "tue", "wed", "thu", "fri"],
  allowWeekendWork: false,
  allowHolidayWork: false,
  remoteWorkAllowed: false,
  standardBreakMinutes: 60,
  overtimeTriggerHours: 8,
  overtimeMultiplier: 1.5,
  allowWeb: true,
  allowBiometric: true,
  allowMobile: true,
  allowManual: true,
  requireGeofence: false,
  officeLatitude: "",
  officeLongitude: "",
  geofenceRadiusM: "",
  lateNotifications: true,
  overtimeAlerts: true,
  autoCheckoutEnabled: false,
  autoCheckoutTime: "19:00",
};

function policyToForm(p: AttendancePolicy): FormState {
  const sources = p.allowedSources ?? [];
  const has = (s: AttendanceSource) => sources.includes(s);
  const days = (p.workingDays || "").split(",").map((d) => d.trim().toLowerCase()).filter(Boolean);
  return {
    standardCheckIn: p.standardCheckIn || "09:00",
    standardCheckOut: p.standardCheckOut || "17:00",
    flexibleTimings: !!p.flexibleTimings,
    graceLateMinutes: p.graceLateMinutes ?? 10,
    graceEarlyLeaveMinutes: p.graceEarlyLeaveMinutes ?? 10,
    fullDayHours: p.fullDayHours ?? 8,
    halfDayUnderHours: p.halfDayUnderHours ?? 4,
    accessWindowStart: p.accessWindowStart ?? "",
    accessWindowEnd: p.accessWindowEnd ?? "",
    autoAbsentHours: p.autoAbsentHours === null || p.autoAbsentHours === undefined ? "" : String(p.autoAbsentHours),
    workingDays: days.length > 0 ? days : DEFAULT_FORM.workingDays,
    allowWeekendWork: !!p.allowWeekendWork,
    allowHolidayWork: !!p.allowHolidayWork,
    remoteWorkAllowed: !!p.remoteWorkAllowed,
    standardBreakMinutes: p.standardBreakMinutes ?? 60,
    overtimeTriggerHours: p.overtimeTriggerHours ?? 8,
    overtimeMultiplier: p.overtimeMultiplier ?? 1.5,
    allowWeb: has("WEB"),
    allowBiometric: has("BIOMETRIC"),
    allowMobile: has("MOBILE"),
    allowManual: has("MANUAL"),
    requireGeofence: !!p.requireGeofence,
    officeLatitude: p.officeLatitude === null || p.officeLatitude === undefined ? "" : String(p.officeLatitude),
    officeLongitude: p.officeLongitude === null || p.officeLongitude === undefined ? "" : String(p.officeLongitude),
    geofenceRadiusM: p.geofenceRadiusM === null || p.geofenceRadiusM === undefined ? "" : String(p.geofenceRadiusM),
    lateNotifications: p.lateNotifications ?? true,
    overtimeAlerts: p.overtimeAlerts ?? true,
    autoCheckoutEnabled: !!p.autoCheckoutEnabled,
    autoCheckoutTime: p.autoCheckoutTime ?? "19:00",
  };
}

export function AttendanceRulesSheet() {
  const { open, close } = useRulesSheetStore();
  const workspaceId = useActiveWorkspaceId();
  const queryClient = useQueryClient();
  const [saving, setSaving] = React.useState(false);
  const [locating, setLocating] = React.useState(false);
  const [formOverride, setFormOverride] = React.useState<FormState | null>(null);

  const policyQuery = useQuery({
    queryKey: ["attendance-policy", workspaceId],
    queryFn: async () => {
      const response = await apiRequest<AttendancePolicy>("/api/attendance/policy");
      if (!response.success || !response.data) {
        throw new Error(response.error || response.message || "Failed to load attendance rules");
      }
      return response.data;
    },
    enabled: open && Boolean(workspaceId),
  });
  const loading = policyQuery.isLoading;
  const serverForm = policyQuery.data ? policyToForm(policyQuery.data) : DEFAULT_FORM;
  const form = formOverride ?? serverForm;
  const setForm: React.Dispatch<React.SetStateAction<FormState>> = (next) => {
    setFormOverride((current) => {
      const previous = current ?? serverForm;
      return typeof next === "function" ? next(previous) : next;
    });
  };

  React.useEffect(() => {
    if (open && policyQuery.error) toast.error("Failed to load attendance rules");
  }, [open, policyQuery.error]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((p) => ({ ...p, [key]: value }));

  const toggleDay = (key: string) => {
    setForm((p) => {
      const has = p.workingDays.includes(key);
      const workingDays = has ? p.workingDays.filter((d) => d !== key) : [...p.workingDays, key];
      return { ...p, workingDays };
    });
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation isn't supported by this browser");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        set("officeLatitude", String(position.coords.latitude));
        set("officeLongitude", String(position.coords.longitude));
        toast.success("Location captured");
        setLocating(false);
      },
      () => {
        toast.error("Couldn't get your location — check browser permissions");
        setLocating(false);
      },
    );
  };

  const handleSave = async () => {
    const timeFields: [keyof FormState, string][] = [
      ["standardCheckIn", "Standard check-in"],
      ["standardCheckOut", "Standard check-out"],
    ];
    for (const [field, label] of timeFields) {
      const val = form[field];
      if (!TIME_RE.test(String(val))) {
        toast.error(`${label} must be a valid HH:mm time`);
        return;
      }
    }
    for (const [field, label] of [
      ["accessWindowStart", "Access window start"],
      ["accessWindowEnd", "Access window end"],
      ["autoCheckoutTime", "Auto-checkout time"],
    ] as [keyof FormState, string][]) {
      const val = form[field];
      if (val && !TIME_RE.test(String(val))) {
        toast.error(`${label} must be a valid HH:mm time`);
        return;
      }
    }
    if (form.workingDays.length === 0) {
      toast.error("Select at least one working day");
      return;
    }

    const allowedSources = [
      form.allowWeb ? "WEB" : null,
      form.allowBiometric ? "BIOMETRIC" : null,
      form.allowMobile ? "MOBILE" : null,
      form.allowManual ? "MANUAL" : null,
    ].filter(Boolean) as string[];

    const numOrNull = (v: string) => (v.trim() === "" ? null : Number(v));

    const body: Record<string, unknown> = {
      standardCheckIn: form.standardCheckIn,
      standardCheckOut: form.standardCheckOut,
      flexibleTimings: form.flexibleTimings,
      graceLateMinutes: Number(form.graceLateMinutes) || 0,
      graceEarlyLeaveMinutes: Number(form.graceEarlyLeaveMinutes) || 0,
      fullDayHours: Number(form.fullDayHours) || 8,
      halfDayUnderHours: Number(form.halfDayUnderHours) || 0,
      accessWindowStart: form.accessWindowStart || null,
      accessWindowEnd: form.accessWindowEnd || null,
      autoAbsentHours: numOrNull(form.autoAbsentHours),
      workingDays: form.workingDays.join(","),
      allowWeekendWork: form.allowWeekendWork,
      allowHolidayWork: form.allowHolidayWork,
      remoteWorkAllowed: form.remoteWorkAllowed,
      standardBreakMinutes: Number(form.standardBreakMinutes) || 0,
      overtimeTriggerHours: Number(form.overtimeTriggerHours) || 8,
      overtimeMultiplier: Number(form.overtimeMultiplier) || 1,
      allowedSources,
      requireGeofence: form.requireGeofence,
      officeLatitude: numOrNull(form.officeLatitude),
      officeLongitude: numOrNull(form.officeLongitude),
      geofenceRadiusM: numOrNull(form.geofenceRadiusM),
      lateNotifications: form.lateNotifications,
      overtimeAlerts: form.overtimeAlerts,
      autoCheckoutEnabled: form.autoCheckoutEnabled,
      autoCheckoutTime: form.autoCheckoutTime || null,
    };

    setSaving(true);
    try {
      const res = await apiRequest<AttendancePolicy>("/api/attendance/policy", {
        method: "PUT",
        body: JSON.stringify(body),
      });
      if (!res.success) throw new Error(res.message || "Failed to save rules");
      if (res.data) queryClient.setQueryData(["attendance-policy", workspaceId], res.data);
      toast.success("Clock-in rules saved — they now apply to all check-ins");
      setFormOverride(null);
      close();
    } catch (e) {
      toast.error((e instanceof Error ? e.message : undefined) ?? "Failed to save attendance rules");
    } finally {
      setSaving(false);
    }
  };

  return (
    <OrbitaSheet open={open} onOpenChange={(v) => {
      if (!v) {
        setFormOverride(null);
        close();
      }
    }}>
      <OrbitaSheetContent side="right" size="xl">
        <OrbitaSheetHeader
          title="Clock-in Rules"
          description="Define the standard workday and how attendance is derived. These rules apply to every check-in."
          icon={<Settings2 className="h-5 w-5" />}
        />
        <OrbitaSheetBody>
          {loading ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="h-64 animate-pulse rounded-xl bg-muted/50" />
              <div className="h-64 animate-pulse rounded-xl bg-muted/50" />
              <div className="h-64 animate-pulse rounded-xl bg-muted/50" />
              <div className="h-64 animate-pulse rounded-xl bg-muted/50" />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Working hours */}
              <Card className="border-primary/5 shadow-sm">
                <CardHeader className="border-b bg-muted/10">
                  <CardTitle className="flex items-center gap-2 text-base text-primary">
                    <Clock className="h-4 w-4" /> Working Hours
                  </CardTitle>
                  <CardDescription>Standard shift used when no schedule is assigned</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6 p-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase tracking-wider opacity-70">Check-in</Label>
                      <Input
                        type="time"
                        disabled={form.flexibleTimings}
                        value={form.standardCheckIn}
                        onChange={(e) => set("standardCheckIn", e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase tracking-wider opacity-70">Check-out</Label>
                      <Input
                        type="time"
                        disabled={form.flexibleTimings}
                        value={form.standardCheckOut}
                        onChange={(e) => set("standardCheckOut", e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-primary/10 bg-primary/5 p-4">
                    <div className="space-y-0.5">
                      <Label className="flex items-center gap-2 text-sm font-bold">
                        <Zap className="h-3.5 w-3.5 text-yellow-500" /> Flexible timings
                      </Label>
                      <p className="text-xs text-muted-foreground">Employees choose their own start/end time</p>
                    </div>
                    <Switch checked={form.flexibleTimings} onCheckedChange={(v) => set("flexibleTimings", v)} />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase">Late grace (min)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={form.graceLateMinutes}
                        onChange={(e) => set("graceLateMinutes", Number(e.target.value) || 0)}
                        className="max-w-[100px]"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase">Early-leave grace (min)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={form.graceEarlyLeaveMinutes}
                        onChange={(e) => set("graceEarlyLeaveMinutes", Number(e.target.value) || 0)}
                        className="max-w-[100px]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase">Full-day hours</Label>
                      <Input
                        type="number"
                        step="0.5"
                        min={1}
                        value={form.fullDayHours}
                        onChange={(e) => set("fullDayHours", Number(e.target.value) || 8)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase">Half-day under (hrs)</Label>
                      <Input
                        type="number"
                        step="0.5"
                        min={0}
                        value={form.halfDayUnderHours}
                        onChange={(e) => set("halfDayUnderHours", Number(e.target.value) || 0)}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Global access window */}
              <Card className="border-primary/5 shadow-sm">
                <CardHeader className="border-b bg-muted/10">
                  <CardTitle className="flex items-center gap-2 text-base text-primary">
                    <Globe className="h-4 w-4" /> Global Access Window
                  </CardTitle>
                  <CardDescription>The outer bounds the system accepts any punch within</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6 p-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase opacity-70">In</Label>
                      <Input
                        type="time"
                        value={form.accessWindowStart}
                        onChange={(e) => set("accessWindowStart", e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase opacity-70">Out</Label>
                      <Input
                        type="time"
                        value={form.accessWindowEnd}
                        onChange={(e) => set("accessWindowEnd", e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase">Auto-mark absent after (hrs)</Label>
                    <div className="flex items-center gap-3">
                      <Input
                        type="number"
                        step="0.5"
                        min={0}
                        value={form.autoAbsentHours}
                        placeholder="Never"
                        onChange={(e) => set("autoAbsentHours", e.target.value)}
                        className="max-w-[120px]"
                      />
                      <span className="text-xs font-medium text-muted-foreground">hours with no check-in</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Work schedule & days */}
              <Card className="border-primary/5 shadow-sm">
                <CardHeader className="border-b bg-muted/10">
                  <CardTitle className="flex items-center gap-2 text-base text-primary">
                    <Calendar className="h-4 w-4" /> Work Schedule
                  </CardTitle>
                  <CardDescription>Active working days and exceptions</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6 p-6">
                  <div className="space-y-3">
                    <Label className="text-xs font-bold uppercase tracking-wider opacity-70">Active days</Label>
                    <div className="flex flex-wrap gap-2">
                      {DAYS_OF_WEEK.map((day) => {
                        const isActive = form.workingDays.includes(day.key);
                        return (
                          <button
                            key={day.key}
                            type="button"
                            onClick={() => toggleDay(day.key)}
                            className={cn(
                              "h-10 rounded-lg border px-4 text-xs font-bold uppercase tracking-tight transition-all",
                              isActive
                                ? "scale-105 border-primary bg-primary text-primary-foreground shadow-md shadow-primary/20"
                                : "border-muted bg-background text-muted-foreground hover:border-primary/30",
                            )}
                          >
                            {day.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex items-center justify-between rounded-lg border bg-muted/10 p-3">
                      <Label className="text-xs font-bold uppercase">Weekends</Label>
                      <Switch checked={form.allowWeekendWork} onCheckedChange={(v) => set("allowWeekendWork", v)} />
                    </div>
                    <div className="flex items-center justify-between rounded-lg border bg-muted/10 p-3">
                      <Label className="text-xs font-bold uppercase">Holidays</Label>
                      <Switch checked={form.allowHolidayWork} onCheckedChange={(v) => set("allowHolidayWork", v)} />
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-info/20 bg-info/5 p-4">
                    <div className="space-y-0.5">
                      <Label className="flex items-center gap-2 text-sm font-bold text-info">
                        <Globe className="h-3.5 w-3.5" /> Remote work allowed
                      </Label>
                      <p className="text-xs text-muted-foreground">Employees may check in as remote</p>
                    </div>
                    <Switch checked={form.remoteWorkAllowed} onCheckedChange={(v) => set("remoteWorkAllowed", v)} />
                  </div>
                </CardContent>
              </Card>

              {/* Break & overtime */}
              <Card className="border-primary/5 shadow-sm">
                <CardHeader className="border-b bg-muted/10">
                  <CardTitle className="flex items-center gap-2 text-base text-primary">
                    <Coffee className="h-4 w-4" /> Break & Overtime
                  </CardTitle>
                  <CardDescription>Break allowance and overtime calculation</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6 p-6">
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase">Standard break</Label>
                    <div className="flex items-center gap-3">
                      <Input
                        type="number"
                        min={0}
                        value={form.standardBreakMinutes}
                        onChange={(e) => set("standardBreakMinutes", Number(e.target.value) || 0)}
                        className="max-w-[120px]"
                      />
                      <span className="text-xs font-medium text-muted-foreground">minutes</span>
                    </div>
                  </div>

                  <Separator />

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase">Overtime trigger (hrs)</Label>
                      <div className="flex items-center gap-3">
                        <Input
                          type="number"
                          step="0.5"
                          min={0}
                          value={form.overtimeTriggerHours}
                          onChange={(e) => set("overtimeTriggerHours", Number(e.target.value) || 0)}
                        />
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-success" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase">Overtime multiplier</Label>
                      <div className="flex items-center gap-3">
                        <Input
                          type="number"
                          step="0.1"
                          min={1}
                          value={form.overtimeMultiplier}
                          onChange={(e) => set("overtimeMultiplier", Number(e.target.value) || 1)}
                        />
                        <Calculator className="h-4 w-4 shrink-0 text-primary" />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Geofencing & capture sources */}
              <Card className="border-primary/5 shadow-sm lg:col-span-2">
                <CardHeader className="border-b bg-muted/10">
                  <CardTitle className="flex items-center gap-2 text-base text-primary">
                    <MapPin className="h-4 w-4" /> Geofencing & Check-in Sources
                  </CardTitle>
                  <CardDescription>Where and how employees are allowed to check in</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6 p-6">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {(
                      [
                        ["allowWeb", "Web"],
                        ["allowBiometric", "Biometric"],
                        ["allowMobile", "Mobile"],
                        ["allowManual", "Manual"],
                      ] as [keyof FormState, string][]
                    ).map(([key, label]) => (
                      <div key={key} className="flex items-center justify-between rounded-lg border bg-muted/10 p-3">
                        <Label className="text-xs font-bold uppercase">{label}</Label>
                        <Switch checked={form[key] as boolean} onCheckedChange={(v) => set(key, v)} />
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between rounded-xl border bg-muted/20 p-4">
                    <div className="space-y-0.5">
                      <Label className="text-sm font-bold">Require location (geofence)</Label>
                      <p className="text-xs text-muted-foreground">
                        Check-ins are rejected outside the radius below
                      </p>
                    </div>
                    <Switch checked={form.requireGeofence} onCheckedChange={(v) => set("requireGeofence", v)} />
                  </div>

                  {form.requireGeofence && (
                    <div className="grid grid-cols-1 gap-6 duration-300 animate-in fade-in slide-in-from-top-2 md:grid-cols-2">
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label className="text-xs font-bold uppercase">Latitude</Label>
                            <Input
                              type="number"
                              step="any"
                              value={form.officeLatitude}
                              onChange={(e) => set("officeLatitude", e.target.value)}
                              placeholder="0.0000"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label className="text-xs font-bold uppercase">Longitude</Label>
                            <Input
                              type="number"
                              step="any"
                              value={form.officeLongitude}
                              onChange={(e) => set("officeLongitude", e.target.value)}
                              placeholder="0.0000"
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 text-xs font-bold uppercase tracking-tight"
                            onClick={useCurrentLocation}
                            disabled={locating}
                          >
                            {locating ? (
                              <RefreshCw className="h-3 w-3 animate-spin" />
                            ) : (
                              <LocateFixed className="h-3 w-3" />
                            )}
                            Use my current location
                          </Button>
                          <p className="text-[10px] text-muted-foreground">Sets office coordinates from this device</p>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs font-bold uppercase">Radius</Label>
                        <div className="flex items-center gap-3">
                          <Input
                            type="number"
                            min={0}
                            value={form.geofenceRadiusM}
                            onChange={(e) => set("geofenceRadiusM", e.target.value)}
                            className="max-w-[100px]"
                          />
                          <span className="text-xs font-medium text-muted-foreground">meters</span>
                        </div>
                        <p className="text-[10px] leading-relaxed text-muted-foreground">
                          Check-ins beyond this distance from the office coordinates are rejected.
                        </p>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Notifications & automation */}
              <Card className="border-primary/5 shadow-sm lg:col-span-2">
                <CardHeader className="border-b bg-muted/10">
                  <CardTitle className="flex items-center gap-2 text-base text-primary">
                    <BellRing className="h-4 w-4" /> Notifications & Automation
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6 p-6">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="flex items-center justify-between rounded-xl border bg-muted/10 p-4">
                      <div className="space-y-0.5">
                        <Label className="text-sm font-bold">Late notifications</Label>
                        <p className="text-[10px] text-muted-foreground">Notify managers on late arrivals</p>
                      </div>
                      <Switch checked={form.lateNotifications} onCheckedChange={(v) => set("lateNotifications", v)} />
                    </div>
                    <div className="flex items-center justify-between rounded-xl border bg-muted/10 p-4">
                      <div className="space-y-0.5">
                        <Label className="text-sm font-bold">Overtime alerts</Label>
                        <p className="text-[10px] text-muted-foreground">Notify managers on overtime hours</p>
                      </div>
                      <Switch checked={form.overtimeAlerts} onCheckedChange={(v) => set("overtimeAlerts", v)} />
                    </div>
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label className="text-sm font-bold">Auto-checkout</Label>
                      <p className="text-xs text-muted-foreground">Automatically clock out anyone still checked in</p>
                    </div>
                    <div className="flex items-center gap-4">
                      {form.autoCheckoutEnabled && (
                        <Input
                          type="time"
                          value={form.autoCheckoutTime}
                          onChange={(e) => set("autoCheckoutTime", e.target.value)}
                          className="h-9 w-32"
                        />
                      )}
                      <Switch
                        checked={form.autoCheckoutEnabled}
                        onCheckedChange={(v) => set("autoCheckoutEnabled", v)}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </OrbitaSheetBody>
        <OrbitaSheetFooter>
          <Button variant="outline" onClick={() => { setFormOverride(null); close(); }} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving || loading} className="gap-1.5">
            {saving ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save changes
          </Button>
        </OrbitaSheetFooter>
      </OrbitaSheetContent>
    </OrbitaSheet>
  );
}
