"use client";

import * as React from "react";
import { OrbitaSheet, OrbitaSheetContent } from "@/components/ui/orbita-sheet";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Mail,
  Phone,
  MapPin,
  Calendar,
  Briefcase,
  Building2,
  UserCircle,
  DollarSign,
  Clock,
  FileText,
  Award,
  TrendingUp,
  Activity,
  X,
  Pencil,
  MessageSquare,
  MoreHorizontal,
  Cake,
  Linkedin,
  Github,
  Globe,
  CheckCircle2,
  Circle,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { openActionById } from "@/lib/orbita/action-registry";

export type EmployeeProfile = {
  id: string;
  name: string;
  email: string;
  department: string;
  role: string;
  status: string;
  location?: string | null;
  manager?: string | null;
  startDate: string;
  salary?: number | null;
  birthday?: string | null;
  avatar?: string;
  avatarUrl?: string | null;
  phone?: string | null;
  bio?: string | null;
  linkedinUrl?: string | null;
  githubUrl?: string | null;
  websiteUrl?: string | null;
};

const STATUS_TONE: Record<string, "success" | "warning" | "destructive" | "info" | "secondary"> = {
  active: "success",
  "on-leave": "warning",
  notice: "destructive",
  onboarding: "info",
  offboarding: "destructive",
  terminated: "secondary",
};

const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  "on-leave": "On Leave",
  notice: "On Notice",
  onboarding: "Onboarding",
  offboarding: "Offboarding",
  terminated: "Terminated",
};

// Shared profile store — set a profile then open the sheet
import { create } from "zustand";

type ProfileState = {
  open: boolean;
  profile: EmployeeProfile | null;
  openProfile: (p: EmployeeProfile) => void;
  close: () => void;
};

export const useProfileStore = create<ProfileState>((set) => ({
  open: false,
  profile: null,
  openProfile: (p) => set({ open: true, profile: p }),
  close: () => set({ open: false, profile: null }),
}));

export function openEmployeeProfile(p: EmployeeProfile) {
  useProfileStore.getState().openProfile(p);
}

export function EmployeeProfileSheet() {
  const { open, profile, close } = useProfileStore();
  if (!profile) return null;

  const tenure = calcTenure(profile.startDate);
  const annualSalary = profile.salary?.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

  return (
    <OrbitaSheet open={open} onOpenChange={(v) => !v && close()}>
      <OrbitaSheetContent side="right" size="xl" className="flex flex-col p-0">
        {/* Header banner */}
        <div className="relative shrink-0">
          <div className="h-24 gradient-primary" />
          <button
            onClick={close}
            className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-lg text-white/80 transition-colors hover:bg-white/20 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="px-6 pb-5">
            <div className="-mt-10 flex items-end gap-4">
              <Avatar
                name={profile.name}
                src={profile.avatar ?? profile.avatarUrl ?? undefined}
                size="xl"
                className="ring-4 ring-card shadow-lg"
              />
              <div className="flex-1 pb-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-semibold tracking-tight text-foreground">
                    {profile.name}
                  </h2>
                  <Badge variant={STATUS_TONE[profile.status]} dot>
                    {STATUS_LABEL[profile.status]}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {profile.role} · {profile.department}
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button size="sm" className="gap-1.5" onClick={() => { toast.success("Message sent"); }}>
                <MessageSquare className="h-4 w-4" /> Message
              </Button>
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => { close(); openActionById("create-employee"); }}>
                <Pencil className="h-4 w-4" /> Edit
              </Button>
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("1:1 scheduled")}>
                <Calendar className="h-4 w-4" /> Schedule 1:1
              </Button>
              <Button variant="ghost" size="icon-sm" onClick={() => toast("More options")}>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Tabs + scrollable body */}
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="shrink-0 border-b border-border px-6">
            <Tabs defaultValue="overview" className="w-full">
              <TabsList className="h-12 bg-transparent p-0 gap-6 rounded-none border-0 shadow-none">
                <TabsTrigger value="overview" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-0 py-3 text-[13px]">Overview</TabsTrigger>
                <TabsTrigger value="employment" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-0 py-3 text-[13px]">Employment</TabsTrigger>
                <TabsTrigger value="performance" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-0 py-3 text-[13px]">Performance</TabsTrigger>
                <TabsTrigger value="documents" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-0 py-3 text-[13px]">Documents</TabsTrigger>
                <TabsTrigger value="activity" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none px-0 py-3 text-[13px]">Activity</TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="mt-0 overflow-y-auto scrollbar-thin p-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <InfoRow icon={Mail} label="Email" value={profile.email} />
                  <InfoRow icon={Phone} label="Phone" value={profile.phone ?? "—"} />
                  <InfoRow icon={MapPin} label="Location" value={profile.location ?? "—"} />
                  <InfoRow icon={Building2} label="Department" value={profile.department} />
                  <InfoRow icon={Briefcase} label="Role" value={profile.role} />
                  <InfoRow icon={UserCircle} label="Reports to" value={profile.manager ?? "—"} />
                  <InfoRow icon={Calendar} label="Start date" value={formatDate(profile.startDate)} />
                  <InfoRow icon={Clock} label="Tenure" value={tenure} />
                  {profile.birthday && <InfoRow icon={Cake} label="Birthday" value={profile.birthday} />}
                  <InfoRow icon={DollarSign} label="Annual salary" value={annualSalary ?? "—"} />
                </div>

                {profile.bio && (
                  <div className="mt-6">
                    <h4 className="mb-2 text-[13px] font-semibold uppercase tracking-wide text-muted-foreground">About</h4>
                    <p className="text-sm leading-relaxed text-foreground">{profile.bio}</p>
                  </div>
                )}

                {/* Social links */}
                <div className="mt-6 flex items-center gap-2">
                  {profile.linkedinUrl && (
                    <Button variant="outline" size="icon-sm" onClick={() => window.open(profile.linkedinUrl!, "_blank", "noopener,noreferrer")}>
                      <Linkedin className="h-4 w-4" />
                    </Button>
                  )}
                  {profile.githubUrl && (
                    <Button variant="outline" size="icon-sm" onClick={() => window.open(profile.githubUrl!, "_blank", "noopener,noreferrer")}>
                      <Github className="h-4 w-4" />
                    </Button>
                  )}
                  {profile.websiteUrl && (
                    <Button variant="outline" size="icon-sm" onClick={() => window.open(profile.websiteUrl!, "_blank", "noopener,noreferrer")}>
                      <Globe className="h-4 w-4" />
                    </Button>
                  )}
                </div>

                {/* Quick stats */}
                <div className="mt-6 grid grid-cols-3 gap-3">
                  <MiniStat icon={CheckCircle2} label="Attendance" value="96%" tone="text-success" />
                  <MiniStat icon={Award} label="Kudos" value="24" tone="text-primary" />
                  <MiniStat icon={TrendingUp} label="Review" value="4.6/5" tone="text-info" />
                </div>
              </TabsContent>

              <TabsContent value="employment" className="mt-0 overflow-y-auto scrollbar-thin p-6">
                <div className="space-y-4">
                  <Card>
                    <CardHeader><CardTitle className="text-sm">Employment History</CardTitle></CardHeader>
                    <CardContent className="space-y-3 pt-0">
                      <TimelineItem date={formatDate(profile.startDate)} title={profile.role} org={profile.department} current />
                      <TimelineItem date="Jan 2022" title="Promoted to " org={profile.role} />
                      <TimelineItem date="Mar 2021" title="Joined OrbitaHR" org="as Software Engineer" />
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader><CardTitle className="text-sm">Compensation</CardTitle></CardHeader>
                    <CardContent className="space-y-2 pt-0">
                      <CompRow label="Base salary" value={annualSalary ?? "—"} />
                      <CompRow label="Bonus (2024)" value="$12,000" />
                      <CompRow label="Equity" value="1,200 options" />
                      <CompRow label="Last review" value="Jan 2025 · +8%" />
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader><CardTitle className="text-sm">Manager & Team</CardTitle></CardHeader>
                    <CardContent className="space-y-3 pt-0">
                      {profile.manager ? (
                        <div className="flex items-center gap-3">
                          <Avatar name={profile.manager} size="sm" />
                          <div>
                            <p className="text-sm font-medium">{profile.manager}</p>
                            <p className="text-xs text-muted-foreground">Manager</p>
                          </div>
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">No manager assigned</p>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="performance" className="mt-0 overflow-y-auto scrollbar-thin p-6">
                <div className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm">Current Review Cycle</CardTitle>
                      <CardDescription>Q1 2025 · Manager review</CardDescription>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="mb-3 flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">Overall rating</span>
                        <div className="flex items-center gap-1">
                          {[1,2,3,4].map(i => <span key={i} className="text-amber-400">★</span>)}
                          <span className="text-amber-400/40">★</span>
                          <span className="ml-1 text-sm font-medium">4.6/5</span>
                        </div>
                      </div>
                      <div className="h-2 rounded-full bg-muted">
                        <div className="h-2 rounded-full gradient-emerald" style={{ width: "92%" }} />
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">92% complete · Due Apr 30</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader><CardTitle className="text-sm">OKRs (Q1 2025)</CardTitle></CardHeader>
                    <CardContent className="space-y-3 pt-0">
                      <OKRItem title="Ship onboarding v2" progress={85} />
                      <OKRItem title="Reduce API latency by 30%" progress={60} />
                      <OKRItem title="Mentor 2 junior engineers" progress={100} />
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="documents" className="mt-0 overflow-y-auto scrollbar-thin p-6">
                <div className="space-y-2">
                  {["Employment Contract.pdf", "Offer Letter.pdf", "ID Verification.pdf", "Tax Form W-4.pdf", "Non-Disclosure Agreement.pdf"].map((doc, i) => (
                    <button
                      key={i}
                      onClick={() => toast.success(`Opening ${doc}`)}
                      className="flex w-full items-center gap-3 rounded-lg border border-border p-3 text-left transition-colors hover:bg-muted/40"
                    >
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{doc}</p>
                        <p className="text-xs text-muted-foreground">Uploaded Mar {12 - i}, 2025</p>
                      </div>
                      <Badge variant={i < 4 ? "success" : "warning"} size="sm">{i < 4 ? "Verified" : "Pending"}</Badge>
                    </button>
                  ))}
                </div>
              </TabsContent>

              <TabsContent value="activity" className="mt-0 overflow-y-auto scrollbar-thin p-6">
                <div className="relative">
                  <div className="absolute left-[15px] top-2 bottom-2 w-px bg-border" />
                  <div className="space-y-4">
                    <ActivityItem icon={CheckCircle2} tone="bg-success/10 text-success" text="Clocked in at 9:02 AM" time="Today · 9:02 AM" />
                    <ActivityItem icon={Award} tone="bg-primary/10 text-primary" text="Received kudos from Priya Patel" time="Yesterday · 4:30 PM" />
                    <ActivityItem icon={Calendar} tone="bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning" text="Leave request approved (Apr 18-19)" time="2 days ago" />
                    <ActivityItem icon={FileText} tone="bg-info/10 text-info" text="Uploaded Tax Form W-4.pdf" time="5 days ago" />
                    <ActivityItem icon={TrendingUp} tone="bg-success/10 text-success" text="Q1 performance review submitted" time="1 week ago" />
                    <ActivityItem icon={Activity} tone="bg-secondary text-foreground" text="Profile updated" time="2 weeks ago" />
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </OrbitaSheetContent>
    </OrbitaSheet>
  );
}

/* ---------- helpers ---------- */

function calcTenure(iso: string): string {
  const start = new Date(iso);
  const now = new Date();
  const years = now.getFullYear() - start.getFullYear();
  const months = now.getMonth() - start.getMonth();
  const total = years * 12 + months;
  const y = Math.floor(total / 12);
  const m = total % 12;
  if (y === 0) return `${m} month${m !== 1 ? "s" : ""}`;
  return `${y}y ${m}m`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function InfoRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="truncate text-sm text-foreground">{value}</p>
      </div>
    </div>
  );
}

function MiniStat({ icon: Icon, label, value, tone }: { icon: LucideIcon; label: string; value: string; tone: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3 text-center">
      <Icon className={cn("mx-auto h-4 w-4", tone)} />
      <p className="mt-1 text-lg font-semibold tabular-nums">{value}</p>
      <p className="text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}

function TimelineItem({ date, title, org, current }: { date: string; title: string; org: string; current?: boolean }) {
  return (
    <div className="flex gap-3">
      <div className={cn("mt-1 h-2.5 w-2.5 shrink-0 rounded-full", current ? "bg-primary" : "bg-border")} />
      <div className="flex-1">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-foreground">{title}{org}</p>
          <span className="text-xs text-muted-foreground">{date}</span>
        </div>
        {current && <Badge variant="default" size="sm" className="mt-1">Current</Badge>}
      </div>
    </div>
  );
}

function CompRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium tabular-nums text-foreground">{value}</span>
    </div>
  );
}

function OKRItem({ title, progress }: { title: string; progress: number }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-sm text-foreground">{title}</span>
        <span className="text-xs font-medium tabular-nums text-muted-foreground">{progress}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-muted">
        <div
          className={cn("h-1.5 rounded-full", progress >= 80 ? "bg-success" : progress >= 50 ? "bg-primary" : "bg-warning")}
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}

function ActivityItem({ icon: Icon, tone, text, time }: { icon: LucideIcon; tone: string; text: string; time: string }) {
  return (
    <div className="relative flex gap-3">
      <div className={cn("relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-4 ring-card", tone)}>
        <Icon className="h-4 w-4" />
      </div>
      <div className="flex-1 pt-0.5">
        <p className="text-[13px] text-foreground">{text}</p>
        <p className="text-[11px] text-muted-foreground">{time}</p>
      </div>
    </div>
  );
}
