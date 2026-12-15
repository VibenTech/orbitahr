"use client";

import * as React from "react";
import { useCanExport } from "@/hooks/use-permission";
import { useQuery } from "@tanstack/react-query";
import { DataTable, type Column } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Fingerprint,
  Plus,
  RefreshCw,
  Wifi,
  WifiOff,
  Activity,
  AlertTriangle,
  ScanFace,
  Smartphone,
  CreditCard,
  MapPin,
  Cpu,
  Download,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { openDeviceSheet } from "@/components/shell/biometric-device-sheet";
import { useBiometric } from "@/hooks/use-entities";
import { biometricLogsApi, type BiometricSyncLog } from "@/lib/api/biometric";
import type { BiometricDevice } from "@/types";

/* ------------------------------------------------------------------ */
/*  Display helpers                                                    */
/* ------------------------------------------------------------------ */

const PUNCH_METHOD_ICON: Record<string, LucideIcon> = {
  FINGERPRINT: Fingerprint,
  FACE: ScanFace,
  RFID: CreditCard,
  PIN: Cpu,
  OTHER: Smartphone,
};

const PUNCH_STATE_TONE: Record<string, "success" | "warning" | "destructive" | "secondary"> = {
  MATCHED: "success",
  PENDING: "warning",
  UNMATCHED: "destructive",
  IGNORED: "secondary",
};

const fmtTime = (iso: string) => {
  try {
    return new Date(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  } catch {
    return iso;
  }
};

function isToday(iso: string): boolean {
  return new Date(iso).toDateString() === new Date().toDateString();
}

/* ------------------------------------------------------------------ */
/*  Module                                                             */
/* ------------------------------------------------------------------ */

export function BiometricModule() {
  const { items: devices, isLoading } = useBiometric();
  const { data: logs = [], isLoading: logsLoading } = useQuery({
    queryKey: ["biometric-logs"],
    queryFn: async () => (await biometricLogsApi.list(100)).data ?? [],
  });

  const onlineCount = devices.filter((d) => d.status === "ONLINE").length;
  const offlineCount = devices.filter((d) => d.status === "OFFLINE").length;
  const offlineDevice = devices.find((d) => d.status === "OFFLINE");
  const syncsToday = logs.filter((l) => isToday(l.punchTime)).length;
  const unmatchedToday = logs.filter((l) => isToday(l.punchTime) && l.punchState === "UNMATCHED").length;

  return (
    <ModuleScaffold>
      <PageHeader
        title="Biometric Devices"
        description="Manage fingerprint & face-recognition devices"
        icon={<Fingerprint className="h-5 w-5" />}
        breadcrumbs={[{ label: "Time" }, { label: "Biometric" }]}
        actions={
          <React.Fragment>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-biometric-device")}>
              <Plus className="h-4 w-4" /> Add device
            </Button>
          </React.Fragment>
        }
      />

      {/* KPI row — computed from live data */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Devices Online"
          value={isLoading ? "—" : onlineCount}
          changeLabel={`of ${devices.length} total`}
          icon={Wifi}
          tone="success"
        />
        <StatCard
          label="Devices Offline"
          value={isLoading ? "—" : offlineCount}
          icon={WifiOff}
          tone="destructive"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">{offlineDevice?.officeName ?? offlineDevice?.name ?? "—"}</span>
            </div>
          }
        />
        <StatCard label="Syncs Today" value={logsLoading ? "—" : syncsToday} icon={Activity} tone="primary" />
        <StatCard label="Unmatched Today" value={logsLoading ? "—" : unmatchedToday} icon={AlertTriangle} tone="warning" />
      </div>

      <Tabs defaultValue="devices" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="devices"><Cpu className="h-3.5 w-3.5" /> Devices</TabsTrigger>
          <TabsTrigger value="logs"><Activity className="h-3.5 w-3.5" /> Sync Logs</TabsTrigger>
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
            <CardHeader className="flex-row items-center justify-between max-sm:flex-wrap max-sm:gap-y-3">
              <div>
                <CardTitle>Sync Logs</CardTitle>
                <CardDescription>Recent punch events from biometric devices</CardDescription>
              </div>
              <div className="flex max-sm:flex-wrap items-center gap-2">
                <Badge variant="success" dot>{logs.filter((l) => l.punchState === "MATCHED").length} matched</Badge>
                <Badge variant="destructive" dot>{logs.filter((l) => l.punchState === "UNMATCHED").length} unmatched</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <SyncLogsTable logs={logs} isLoading={logsLoading} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

function DeviceCard({ device }: { device: BiometricDevice }) {
  const isOnline = device.status === "ONLINE";
  const isMaintenance = device.status === "MAINTENANCE";
  const statusTone = isOnline ? "success" : isMaintenance ? "warning" : "destructive";
  const cardBorder = !isOnline ? "border-warning/30" : "border-border";
  return (
    <Card
      className={cn("flex cursor-pointer flex-col p-5 transition-shadow hover:shadow-premium-lg", cardBorder)}
      onClick={() => openDeviceSheet(device.id)}
    >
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
            <p className="truncate text-[11px] text-muted-foreground">{device.model ?? "—"}</p>
          </div>
        </div>
        <Badge variant={statusTone} dot size="sm">{isOnline ? "Online" : isMaintenance ? "Maintenance" : "Offline"}</Badge>
      </div>

      <div className="mt-4 space-y-2.5">
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-muted-foreground">Serial number</span>
          <span className="font-mono text-[12px] text-foreground">{device.serialNumber}</span>
        </div>
        <div className="flex items-center justify-between text-[12px]">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 opacity-70" /> {device.officeName ?? "Unassigned"}
          </span>
        </div>
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-muted-foreground">IP address</span>
          <span className="font-mono text-[12px] text-foreground">{device.ipAddress ?? "—"}</span>
        </div>
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-muted-foreground">Last sync</span>
          <span className="tabular-nums text-foreground">{device.lastSyncAt ? fmtTime(device.lastSyncAt) : "Never"}</span>
        </div>
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-muted-foreground">Enrolled users</span>
          <span className="tabular-nums font-medium text-foreground">{device.enrolledCount}</span>
        </div>
      </div>
    </Card>
  );
}

function SyncLogsTable({ logs, isLoading }: { logs: BiometricSyncLog[]; isLoading: boolean }) {
  const canExport = useCanExport("biometric");
  const columns: Column<BiometricSyncLog>[] = [
    {
      key: "punchTime",
      header: "Time",
      width: "w-[120px]",
      sortValue: (r) => r.punchTime,
      cell: (r) => <span className="text-[13px] font-mono tabular-nums text-foreground">{fmtTime(r.punchTime)}</span>,
    },
    {
      key: "deviceName",
      header: "Device",
      width: "min-w-[180px]",
      sortValue: (r) => r.deviceName,
      cell: (r) => <span className="text-[13px] text-foreground">{r.deviceName}</span>,
    },
    {
      key: "employeeName",
      header: "Employee",
      width: "min-w-[180px]",
      sortValue: (r) => r.employeeName,
      cell: (r) => (
        <div className="flex items-center gap-2">
          <EmployeeAvatar name={r.employeeName} size="xs" />
          <span className="text-[13px] text-foreground">{r.employeeName}</span>
        </div>
      ),
    },
    {
      key: "punchType",
      header: "Punch",
      width: "w-[120px]",
      sortValue: (r) => r.punchType,
      cell: (r) => <span className="text-[12px] capitalize text-muted-foreground">{r.punchType.replace("_", " ").toLowerCase()}</span>,
    },
    {
      key: "punchMethod",
      header: "Method",
      width: "w-[120px]",
      sortValue: (r) => r.punchMethod ?? "",
      cell: (r) => {
        const Icon = PUNCH_METHOD_ICON[r.punchMethod ?? "OTHER"] ?? Smartphone;
        return (
          <span className="inline-flex items-center gap-1.5 rounded-md bg-secondary px-2 py-0.5 text-[12px] font-medium text-foreground">
            <Icon className="h-3 w-3" />
            {capitalize(r.punchMethod ?? "—")}
          </span>
        );
      },
    },
    {
      key: "punchState",
      header: "State",
      width: "w-[110px]",
      sortValue: (r) => r.punchState,
      cell: (r) => <Badge variant={PUNCH_STATE_TONE[r.punchState] ?? "secondary"} size="sm">{capitalize(r.punchState)}</Badge>,
    },
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  if (logs.length === 0) {
    return <EmptyState icon={Activity} title="No sync events yet" description="Punch events from biometric devices will appear here." />;
  }

  return (
    <DataTable
      columns={columns}
      data={logs}
      getRowId={(r) => r.id}
      searchKeys={["deviceName", "employeeName", "punchType", "punchState"]}
      searchPlaceholder="Search sync events..."
      defaultSort={{ key: "punchTime", dir: "desc" }}
      pageSize={10}
      bulkActions={canExport ? [{ label: "Export", icon: Download, onClick: (sel) => quickExport("sync-logs", sel), variant: "outline" }] : undefined}
    />
  );
}

function capitalize(s: string): string {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}
