"use client";

import { hasLeft } from "@/lib/employee-status";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  OrbitaDialog, OrbitaDialogContent, OrbitaDialogHeader, OrbitaDialogBody, OrbitaDialogFooter,
} from "@/components/ui/orbita-dialog";
import { useRosters, useDepartments, useEmployees, useSchedules } from "@/hooks/use-entities";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { Roster } from "@/types";
import { Users, Check } from "lucide-react";

const inputClass = "h-9 rounded-lg border border-input bg-card px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

export function RosterFormDialog({
  roster,
  isNew,
  onClose,
}: {
  roster: Roster | null;
  isNew: boolean;
  onClose: () => void;
}) {
  const { create, update } = useRosters();
  const { items: departments } = useDepartments();
  const { items: employees } = useEmployees();
  const { items: schedules } = useSchedules();

  const [name, setName] = React.useState(roster?.name ?? "");
  const [departmentId, setDepartmentId] = React.useState(roster?.departmentId ?? "");
  const [employeeIds, setEmployeeIds] = React.useState<string[]>(roster?.employeeIds ?? []);
  const [scheduleIds, setScheduleIds] = React.useState<string[]>(roster?.scheduleIds ?? []);
  const [saving, setSaving] = React.useState(false);

  const toggleEmployee = (id: string) => {
    setEmployeeIds((prev) => (prev.includes(id) ? prev.filter((e) => e !== id) : [...prev, id]));
  };
  const toggleSchedule = (id: string) => {
    setScheduleIds((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Roster name is required");
      return;
    }
    if (employeeIds.length === 0) {
      toast.error("Add at least one employee");
      return;
    }
    if (scheduleIds.length === 0) {
      toast.error("Select at least one shift");
      return;
    }
    setSaving(true);
    try {
      const patch = {
        name: name.trim(),
        departmentId: departmentId || null,
        employeeIds,
        scheduleIds,
      };
      if (isNew) {
        await create(patch as Partial<Roster>);
      } else if (roster) {
        await update(roster.id, patch as Partial<Roster>);
      }
      onClose();
    } catch {
      // Errors already surfaced via toast in the mutation hooks.
    } finally {
      setSaving(false);
    }
  };

  return (
    <OrbitaDialog open onOpenChange={(v) => !v && onClose()}>
      <OrbitaDialogContent size="lg">
        <OrbitaDialogHeader
          title={isNew ? "Create roster" : `Edit ${roster?.name}`}
          description="A named group of employees applied to shifts in one action"
          icon={<Users className="h-5 w-5" />}
        />
        <OrbitaDialogBody>
          <div className="grid grid-cols-1 gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium">Name</label>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Eng 24/7 Support" className={inputClass} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium">Team / department</label>
                <select value={departmentId ?? ""} onChange={(e) => setDepartmentId(e.target.value)} className={cn(inputClass, "w-full")}>
                  <option value="">— None —</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-medium">Shifts ({scheduleIds.length} selected)</label>
              <div className="max-h-40 overflow-y-auto rounded-lg border border-border p-2">
                {schedules.length === 0 ? (
                  <p className="p-2 text-[12px] text-muted-foreground">No shifts defined yet — create one first.</p>
                ) : (
                  schedules.map((s) => (
                    <label key={s.id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[13px] hover:bg-muted/50">
                      <Checkbox checked={scheduleIds.includes(s.id)} onCheckedChange={() => toggleSchedule(s.id)} />
                      {s.name} <span className="text-muted-foreground">({s.startTime}–{s.endTime})</span>
                    </label>
                  ))
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-medium">Employees ({employeeIds.length} selected)</label>
              <div className="max-h-52 overflow-y-auto rounded-lg border border-border p-2">
                {employees.length === 0 ? (
                  <p className="p-2 text-[12px] text-muted-foreground">No employees yet.</p>
                ) : (
                  employees.filter((e) => !hasLeft(e) || employeeIds.includes(e.id)).map((e) => (
                    <label key={e.id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[13px] hover:bg-muted/50">
                      <Checkbox checked={employeeIds.includes(e.id)} onCheckedChange={() => toggleEmployee(e.id)} />
                      {e.name}
                    </label>
                  ))
                )}
              </div>
            </div>
          </div>
        </OrbitaDialogBody>
        <OrbitaDialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving} className="gap-1.5">
            <Check className="h-4 w-4" /> {isNew ? "Create roster" : "Save changes"}
          </Button>
        </OrbitaDialogFooter>
      </OrbitaDialogContent>
    </OrbitaDialog>
  );
}
