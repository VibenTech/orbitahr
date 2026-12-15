"use client";

import * as React from "react";
import { create } from "zustand";
import {
  OrbitaSheet,
  OrbitaSheetContent,
  OrbitaSheetHeader,
  OrbitaSheetBody,
  OrbitaSheetFooter,
} from "@/components/ui/orbita-sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FormBuilder } from "@/components/shared/form-field";
import { Fingerprint, Pencil, Trash2, MapPin, Wifi, Clock, Users, Hash, Tag, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useBiometric } from "@/hooks/use-entities";
import { ACTION_REGISTRY } from "@/lib/orbita/action-registry";
import { openConfirm } from "@/lib/orbita/modal-store";
import { useCan } from "@/hooks/use-permission";
import { performCrudAction, performDelete } from "@/services/crud-dispatcher";
import type { BiometricDevice } from "@/types";

type DeviceSheetState = {
  open: boolean;
  deviceId: string | null;
  openDevice: (id: string) => void;
  close: () => void;
};

const useDeviceSheetStore = create<DeviceSheetState>((set) => ({
  open: false,
  deviceId: null,
  openDevice: (id) => set({ open: true, deviceId: id }),
  close: () => set({ open: false, deviceId: null }),
}));

export function openDeviceSheet(id: string) {
  useDeviceSheetStore.getState().openDevice(id);
}

const FIELDS = ACTION_REGISTRY["create-biometric-device"].fields!;

const STATUS_TONE: Record<string, "success" | "warning" | "destructive"> = {
  ONLINE: "success",
  MAINTENANCE: "warning",
  OFFLINE: "destructive",
};
const STATUS_LABEL: Record<string, string> = {
  ONLINE: "Online",
  MAINTENANCE: "Maintenance",
  OFFLINE: "Offline",
};
const TYPE_LABEL: Record<string, string> = {
  FINGERPRINT: "Fingerprint",
  FACE: "Face recognition",
  RFID: "RFID card",
  PIN: "PIN pad",
  OTHER: "Other",
};

export function BiometricDeviceSheet() {
  const canEdit = useCan("biometric", "edit");
  const canDelete = useCan("biometric", "delete");
  const { open, deviceId, close } = useDeviceSheetStore();
  const { items: devices } = useBiometric(undefined, { enabled: open });
  const device = (devices as BiometricDevice[]).find((d) => d.id === deviceId) ?? null;

  const [editing, setEditing] = React.useState(false);
  const [values, setValues] = React.useState<Record<string, unknown>>({});
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);

  // Reset local edit state whenever a different device opens, or its data changes underneath us.
  React.useEffect(() => {
    setEditing(false);
    setErrors({});
    if (device) {
      setValues({
        name: device.name,
        serialNumber: device.serialNumber,
        model: device.model ?? "",
        type: device.type,
        status: device.status,
        ipAddress: device.ipAddress ?? "",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deviceId, device?.updatedAt]);

  if (!device) return null;

  const handleChange = (name: string, v: unknown) => {
    setValues((s) => ({ ...s, [name]: v }));
    setErrors((e) => ({ ...e, [name]: "" }));
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    FIELDS.forEach((f) => {
      if (f.required && !String(values[f.name] ?? "").trim()) {
        errs[f.name] = `${f.label} is required`;
      }
    });
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      await performCrudAction("biometric", "update", device.id, values);
      toast.success("Device updated");
      setEditing(false);
    } catch (e) {
      toast.error((e instanceof Error ? e.message : undefined) ?? "Failed to update device");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    openConfirm({
      title: `Delete ${device.name}?`,
      description: "This will soft-delete the device. You can restore it later.",
      tone: "destructive",
      confirmLabel: "Delete",
      onConfirm: async () => {
        try {
          await performDelete("biometric", device.id);
          toast.success(`${device.name} deleted`);
          close();
        } catch {
          toast.error("Failed to delete device");
        }
      },
    });
  };

  return (
    <OrbitaSheet open={open} onOpenChange={(v) => !v && close()}>
      <OrbitaSheetContent side="right" size="default">
        <OrbitaSheetHeader
          title={editing ? `Edit ${device.name}` : device.name}
          description={editing ? "Update device information" : `Serial ${device.serialNumber}`}
          icon={<Fingerprint className="h-5 w-5" />}
        />
        <OrbitaSheetBody>
          {editing ? (
            <FormBuilder fields={FIELDS} values={values} onChange={handleChange} errors={errors} />
          ) : (
            <div className="space-y-1">
              <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5">
                <span className="text-[13px] text-muted-foreground">Status</span>
                <Badge variant={STATUS_TONE[device.status] ?? "secondary"} dot size="sm">
                  {STATUS_LABEL[device.status] ?? device.status}
                </Badge>
              </div>
              <InfoRow icon={Hash} label="Serial number" value={device.serialNumber} mono />
              <InfoRow icon={Tag} label="Model" value={device.model ?? "—"} />
              <InfoRow icon={Fingerprint} label="Type" value={TYPE_LABEL[device.type] ?? device.type} />
              <InfoRow icon={MapPin} label="Office" value={device.officeName ?? "Unassigned"} />
              <InfoRow icon={Wifi} label="IP address" value={device.ipAddress ?? "—"} mono />
              <InfoRow
                icon={Clock}
                label="Last sync"
                value={device.lastSyncAt ? new Date(device.lastSyncAt).toLocaleString() : "Never"}
              />
              <InfoRow icon={Users} label="Enrolled users" value={String(device.enrolledCount)} />
            </div>
          )}
        </OrbitaSheetBody>
        <OrbitaSheetFooter>
          {editing ? (
            <>
              <Button variant="outline" onClick={() => setEditing(false)} disabled={saving}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={saving} className="gap-1.5">
                {saving && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current" />}
                Save changes
              </Button>
            </>
          ) : (
            <>
              {canDelete && (
                <Button variant="outline" className="gap-1.5 text-destructive hover:text-destructive" onClick={handleDelete}>
                  <Trash2 className="h-4 w-4" /> Delete
                </Button>
              )}
              {canEdit && (
                <Button className="gap-1.5" onClick={() => setEditing(true)}>
                  <Pencil className="h-4 w-4" /> Edit
                </Button>
              )}
            </>
          )}
        </OrbitaSheetFooter>
      </OrbitaSheetContent>
    </OrbitaSheet>
  );
}

function InfoRow({ icon: Icon, label, value, mono }: { icon: LucideIcon; label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between px-3 py-2.5 text-[13px]">
      <span className="flex items-center gap-2 text-muted-foreground">
        <Icon className="h-3.5 w-3.5 opacity-70" /> {label}
      </span>
      <span className={cn("text-foreground", mono && "font-mono text-[12px]")}>{value}</span>
    </div>
  );
}
