"use client";

import * as React from "react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Fingerprint,
  Plus,
  RefreshCw,
  Wifi,
  WifiOff,
  Activity,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Smartphone,
  ScanFace,
  MapPin,
  Cpu,
  Download,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { EntityRowActions, RowActions, RowActionPresets } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { useBiometric } from "@/hooks/use-entities";
import type { BiometricDevice } from "@/types";

/* ------------------------------------------------------------------ */
/*  Reference data (not backed by BiometricDevice CRUD)                */
/* ------------------------------------------------------------------ */

type SyncLog = {
  id: string;
  timestamp: string;
  device: string;
  employee: string;
  type: "Fingerprint" | "Face" | "Card" | "PIN";
  status: "Success" | "Failed" | "Retry";
  duration: string; // "120ms"
};

const SYNC_LOGS: SyncLog[] = [
  { id: "s1", timestamp: "09:14:22", device: "HQ — Main Lobby", employee: "Diego Torres", type: "Face", status: "Success", duration: "118ms" },
  { id: "s2", timestamp: "09:13:08", device: "HQ — Main Lobby", employee: "Sarah Chen", type: "Face", status: "Success", duration: "104ms" },
  { id: "s3", timestamp: "09:12:47", device: "HQ — Floor 3 Entry", employee: "Alex Morgan", type: "Fingerprint", status: "Success", duration: "92ms" },
  { id: "s4", timestamp: "09:11:30", device: "HQ — Main Lobby", employee: "Priya Patel", type: "Face", status: "Success", duration: "111ms" },
  { id: "s5", timestamp: "09:10:55", device: "London Office", employee: "Tom Walsh", type: "Face", status: "Failed", duration: "2,104ms" },
  { id: "s6", timestamp: "09:10:31", device: "HQ — Floor 3 Entry", employee: "Ravi Deshpande", type: "Fingerprint", status: "Success", duration: "88ms" },
  { id: "s7", timestamp: "09:09:14", device: "HQ — Main Lobby", employee: "Hana Yamamoto", type: "Face", status: "Success", duration: "129ms" },
  { id: "s8", timestamp: "09:08:52", device: "Tokyo Studio", employee: "Lila Park", type: "Card", status: "Success", duration: "64ms" },
  { id: "s9", timestamp: "09:08:01", device: "HQ — Floor 5 Entry", employee: "Noah Bennett", type: "Face", status: "Retry", duration: "842ms" },
  { id: "s10", timestamp: "09:07:22", device: "Berlin Hub", employee: "Elena Rossi", type: "Fingerprint", status: "Success", duration: "143ms" },
  { id: "s11", timestamp: "09:06:50", device: "HQ — Main Lobby", employee: "Omar Haddad", type: "Face", status: "Success", duration: "107ms" },
  { id: "s12", timestamp: "09:05:18", device: "Dubai Office", employee: "Felipe Costa", type: "Face", status: "Failed", duration: "3,028ms" },
  { id: "s13", timestamp: "09:04:42", device: "HQ — Main Lobby", employee: "Zoe Adams", type: "Face", status: "Success", duration: "124ms" },
  { id: "s14", timestamp: "09:03:11", device: "HQ — Floor 3 Entry", employee: "Maya Cohen", type: "Card", status: "Success", duration: "71ms" },
];

type Enrollment = {
  id: string;
  name: string;
  department: string;
  fingerprint: boolean;
  face: boolean;
  reEnroll: string; // ISO date
  device: string;
};

const ENROLLMENTS: Enrollment[] = [
  { id: "en1", name: "Alex Morgan", department: "Engineering", fingerprint: true, face: true, reEnroll: "2026-04-12", device: "HQ — Floor 3 Entry" },
  { id: "en2", name: "Sarah Chen", department: "Engineering", fingerprint: true, face: true, reEnroll: "2026-08-04", device: "HQ — Main Lobby" },
  { id: "en3", name: "Diego Torres", department: "Engineering", fingerprint: true, face: false, reEnroll: "2025-09-22", device: "HQ — Main Lobby" },
  { id: "en4", name: "Marcus Reid", department: "Engineering", fingerprint: false, face: false, reEnroll: "2025-04-30", device: "Pending enrollment" },
  { id: "en5", name: "Priya Patel", department: "Sales", fingerprint: true, face: true, reEnroll: "2026-05-19", device: "London Office" },
  { id: "en6", name: "Tom Walsh", department: "Sales", fingerprint: false, face: true, reEnroll: "2025-11-15", device: "London Office" },
  { id: "en7", name: "Aisha Khan", department: "Sales", fingerprint: true, face: true, reEnroll: "2026-02-22", device: "London Office" },
  { id: "en8", name: "Hana Yamamoto", department: "Design", fingerprint: true, face: true, reEnroll: "2026-11-02", device: "Tokyo Studio" },
  { id: "en9", name: "Lila Park", department: "Design", fingerprint: false, face: true, reEnroll: "2025-12-26", device: "Tokyo Studio" },
  { id: "en10", name: "Omar Haddad", department: "Operations", fingerprint: true, face: true, reEnroll: "2026-12-09", device: "Dubai Office" },
  { id: "en11", name: "Elena Rossi", department: "Operations", fingerprint: true, face: false, reEnroll: "2025-07-14", device: "Berlin Hub" },
  { id: "en12", name: "Noah Bennett", department: "People", fingerprint: true, face: true, reEnroll: "2026-04-11", device: "HQ — Floor 5 Entry" },
  { id: "en13", name: "Felipe Costa", department: "Finance", fingerprint: true, face: true, reEnroll: "2026-02-18", device: "São Paulo Branch" },
  { id: "en14", name: "Maya Cohen", department: "Finance", fingerprint: false, face: false, reEnroll: "2025-09-24", device: "Pending enrollment" },
  { id: "en15", name: "Ravi Deshpande", department: "Engineering", fingerprint: true, face: true, reEnroll: "2026-09-20", device: "HQ — Floor 3 Entry" },
];

/* ------------------------------------------------------------------ */
/*  Module                                                             */
/* ------------------------------------------------------------------ */

export function BiometricModule() {
  const { items: devices, isLoading } = useBiometric();

  const onlineCount = devices.filter((d) => d.status === "online").length;
  const offlineCount = devices.filter((d) => d.status === "offline").length;
  const offlineDevice = devices.find((d) => d.status === "offline");

  return (
    <ModuleScaffold>
      <PageHeader
        title="Biometric Devices"
        description="Manage fingerprint & face-recognition devices"
        icon={<Fingerprint className="h-5 w-5" />}
        breadcrumbs={[{ label: "Time" }, { label: "Biometric" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Syncing all devices…")}>
              <RefreshCw className="h-4 w-4" /> Sync all
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-biometric-device")}>
              <Plus className="h-4 w-4" /> Add device
            </Button>
          </React.Fragment>
        }
      />

      {/* KPI row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Devices Online"
          value={onlineCount}
          change={0}
          changeLabel={`of ${devices.length} total`}
          icon={Wifi}
          tone="success"
          trend={[8, 8, 9, 8, 8, 8, 8]}
        />
        <StatCard
          label="Devices Offline"
          value={offlineCount}
          icon={WifiOff}
          tone="destructive"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">{offlineDevice?.location ?? "—"}</span>
              <button className="font-medium text-primary hover:underline">Retry →</button>
            </div>
          }
        />
        <StatCard
          label="Syncs Today"
          value="1,284"
          change={12}
          changeLabel="vs avg day"
          icon={Activity}
          tone="primary"
          trend={[820, 940, 1020, 1140, 1180, 1240, 1284]}
        />
        <StatCard
          label="Failed Syncs"
          value="3"
          change={-2}
          changeLabel="vs yesterday"
          icon={AlertTriangle}
          tone="warning"
          trend={[8, 6, 5, 4, 5, 4, 3]}
        />
      </div>

      <Tabs defaultValue="devices" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="devices"><Cpu className="h-3.5 w-3.5" /> Devices</TabsTrigger>
          <TabsTrigger value="logs"><Activity className="h-3.5 w-3.5" /> Sync Logs</TabsTrigger>
          <TabsTrigger value="enrollments"><ScanFace className="h-3.5 w-3.5" /> Enrollments</TabsTrigger>
        </TabsList>

        {/* DEVICES */}
        <TabsContent value="devices" className="space-y-6">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            </div>
          ) : devices.length === 0 ? (
            <EmptyState
              icon={Fingerprint}
              title="No biometric devices"
              description="Register a fingerprint or face scanner to start tracking attendance."
              primaryLabel="Add device"
              primaryAction={() => openActionById("create-biometric-device")}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {devices.map((d) => (
                <DeviceCard key={d.id} device={d} />
              ))}
              <Card className="flex flex-col items-center justify-center gap-3 border-dashed bg-muted/30 p-6 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
                  <Plus className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">Register new device</p>
                  <p className="mt-0.5 text-[12px] text-muted-foreground">Connect a fingerprint or face scanner</p>
                </div>
                <Button size="sm" variant="outline" className="gap-1.5" onClick={() => openActionById("create-biometric-device")}>
                  <Plus className="h-3.5 w-3.5" /> Add device
                </Button>
              </Card>
            </div>
          )}
        </TabsContent>

        {/* SYNC LOGS */}
        <TabsContent value="logs" className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Sync Logs</CardTitle>
                <CardDescription>Real-time device sync events · live tail</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="success" dot>1,281 ok</Badge>
                <Badge variant="destructive" dot>3 failed</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <SyncLogsTable />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ENROLLMENTS */}
        <TabsContent value="enrollments" className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Biometric Enrollments</CardTitle>
                <CardDescription>Per-employee fingerprint & face enrollment</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="warning" dot>2 pending</Badge>
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("biometric-enrollments")}>
                  <Download className="h-4 w-4" /> Export
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <EnrollmentsTable />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

function DeviceCard({ device }: { device: BiometricDevice }) {
  const isOnline = device.status === "online";
  const statusTone = isOnline ? "success" : "destructive";
  const cardBorder = !isOnline ? "border-destructive/30" : "border-border";
  return (
    <Card className={cn("flex flex-col p-5", cardBorder)}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <div
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-xl ring-1",
              isOnline
                ? "bg-success/10 text-success ring-success/20"
                : "bg-destructive/10 text-destructive ring-destructive/20",
            )}
          >
            <Fingerprint className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-foreground">{device.name}</p>
            <p className="truncate text-[11px] text-muted-foreground">{device.model}</p>
          </div>
        </div>
        <Badge variant={statusTone} dot size="sm">{isOnline ? "Online" : "Offline"}</Badge>
      </div>

      <div className="mt-4 space-y-2.5">
        <div className="flex items-center justify-between text-[12px]">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 opacity-70" /> {device.location}
          </span>
        </div>
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-muted-foreground">IP address</span>
          <span className="font-mono text-[12px] text-foreground">{device.ipAddress ?? "—"}</span>
        </div>
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-muted-foreground">Last sync</span>
          <span className="tabular-nums text-foreground">{device.lastSync}</span>
        </div>
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-muted-foreground">Enrolled users</span>
          <span className="tabular-nums font-medium text-foreground">{device.enrolledCount}</span>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2 border-t border-border pt-4">
        <Button
          variant="outline"
          size="sm"
          className="flex-1 gap-1.5"
          disabled={!isOnline}
          onClick={() => toast.success(`Syncing ${device.name}…`)}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Sync now
        </Button>
        <EntityRowActions
          entity="biometric"
          id={device.id}
          name={device.name}
          editActionId="create-biometric-device"
        />
      </div>
    </Card>
  );
}

function SyncLogsTable() {
  const typeIcon: Record<SyncLog["type"], LucideIcon> = {
    Fingerprint: Fingerprint,
    Face: ScanFace,
    Card: Smartphone,
    PIN: Cpu,
  };
  const columns: Column<SyncLog>[] = [
    {
      key: "timestamp",
      header: "Timestamp",
      width: "w-[120px]",
      sortValue: (r) => r.timestamp,
      cell: (r) => <span className="text-[13px] font-mono tabular-nums text-foreground">{r.timestamp}</span>,
    },
    {
      key: "device",
      header: "Device",
      width: "min-w-[180px]",
      sortValue: (r) => r.device,
      cell: (r) => <span className="text-[13px] text-foreground">{r.device}</span>,
    },
    {
      key: "employee",
      header: "Employee",
      width: "min-w-[180px]",
      sortValue: (r) => r.employee,
      cell: (r) => (
        <div className="flex items-center gap-2">
          <Avatar name={r.employee} size="xs" />
          <span className="text-[13px] text-foreground">{r.employee}</span>
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      width: "w-[120px]",
      sortValue: (r) => r.type,
      cell: (r) => {
        const Icon = typeIcon[r.type];
        return (
          <span className="inline-flex items-center gap-1.5 rounded-md bg-secondary px-2 py-0.5 text-[12px] font-medium text-foreground">
            <Icon className="h-3 w-3" />
            {r.type}
          </span>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      width: "w-[110px]",
      sortValue: (r) => r.status,
      cell: (r) => {
        const tone = r.status === "Success" ? "success" : r.status === "Failed" ? "destructive" : "warning";
        const Icon = r.status === "Success" ? CheckCircle2 : r.status === "Failed" ? XCircle : RefreshCw;
        return (
          <Badge variant={tone} size="sm">
            <Icon className="h-3 w-3" />
            {r.status}
          </Badge>
        );
      },
    },
    {
      key: "duration",
      header: "Duration",
      width: "w-[100px]",
      align: "right",
      sortValue: (r) => r.duration,
      cell: (r) => (
        <span className={cn(
          "text-[13px] tabular-nums",
          r.status === "Failed" ? "text-destructive" : "text-muted-foreground",
        )}>
          {r.duration}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      width: "w-[56px]",
      align: "center",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end">
          <RowActions items={RowActionPresets.generic(r.employee)} />
        </div>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={SYNC_LOGS}
      getRowId={(r) => r.id}
      searchKeys={["device", "employee", "type", "status"]}
      searchPlaceholder="Search sync events..."
      defaultSort={{ key: "timestamp", dir: "desc" }}
      pageSize={10}
      bulkActions={[
        { label: "Retry failed", icon: RefreshCw, onClick: () => toast.success("Retrying failed syncs…"), variant: "outline" },
        { label: "Export", icon: Download, onClick: () => quickExport("sync-logs"), variant: "outline" },
      ]}
    />
  );
}

function EnrollmentsTable() {
  const columns: Column<Enrollment>[] = [
    {
      key: "name",
      header: "Employee",
      width: "min-w-[220px]",
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.name}</p>
            <p className="truncate text-[12px] text-muted-foreground">{r.department}</p>
          </div>
        </div>
      ),
    },
    {
      key: "fingerprint",
      header: "Fingerprint",
      width: "w-[130px]",
      align: "center",
      sortValue: (r) => (r.fingerprint ? 1 : 0),
      cell: (r) =>
        r.fingerprint ? (
          <span className="inline-flex items-center gap-1 text-[12px] font-medium text-success">
            <CheckCircle2 className="h-3.5 w-3.5" /> Enrolled
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[12px] font-medium text-destructive">
            <XCircle className="h-3.5 w-3.5" /> Missing
          </span>
        ),
    },
    {
      key: "face",
      header: "Face ID",
      width: "w-[130px]",
      align: "center",
      sortValue: (r) => (r.face ? 1 : 0),
      cell: (r) =>
        r.face ? (
          <span className="inline-flex items-center gap-1 text-[12px] font-medium text-success">
            <CheckCircle2 className="h-3.5 w-3.5" /> Enrolled
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[12px] font-medium text-destructive">
            <XCircle className="h-3.5 w-3.5" /> Missing
          </span>
        ),
    },
    {
      key: "device",
      header: "Primary Device",
      width: "min-w-[180px]",
      sortValue: (r) => r.device,
      cell: (r) => (
        <span className={cn(
          "text-[13px]",
          r.device === "Pending enrollment" ? "text-warning" : "text-foreground",
        )}>
          {r.device}
        </span>
      ),
    },
    {
      key: "reEnroll",
      header: "Re-enroll Due",
      width: "w-[130px]",
      sortValue: (r) => r.reEnroll,
      cell: (r) => {
        const date = new Date(r.reEnroll);
        const now = new Date();
        const monthsOut = (date.getFullYear() - now.getFullYear()) * 12 + (date.getMonth() - now.getMonth());
        const overdue = monthsOut < 0;
        const soon = monthsOut >= 0 && monthsOut <= 3;
        const tone = overdue ? "destructive" : soon ? "warning" : "default";
        return (
          <Badge variant={tone} size="sm">
            {date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
          </Badge>
        );
      },
    },
    {
      key: "actions",
      header: "",
      width: "w-[56px]",
      align: "center",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end">
          <RowActions items={RowActionPresets.generic(r.name)} />
        </div>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={ENROLLMENTS}
      getRowId={(r) => r.id}
      searchKeys={["name", "department", "device"]}
      searchPlaceholder="Search enrollments..."
      defaultSort={{ key: "name", dir: "asc" }}
      pageSize={10}
      bulkActions={[
        { label: "Re-enroll", icon: ScanFace, onClick: (sel) => toast.success(`${sel.length} enrollments queued`) },
        { label: "Export", icon: Download, onClick: () => quickExport("enrollments"), variant: "outline" },
      ]}
    />
  );
}
