"use client";

import { hasLeft } from "@/lib/employee-status";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  OrbitaDialog, OrbitaDialogContent, OrbitaDialogHeader, OrbitaDialogBody, OrbitaDialogFooter,
} from "@/components/ui/orbita-dialog";
import { useDepartments, useEmployees } from "@/hooks/use-entities";
import { useCan } from "@/hooks/use-permission";
import { openConfirm } from "@/lib/orbita/modal-store";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { Department } from "@/types";
import { Building2, Plus, Settings2, Trash2, Check } from "lucide-react";

const inputClass = "h-9 rounded-lg border border-input bg-card px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

export function DepartmentsManager() {
  const { items: departments, isLoading, remove } = useDepartments();
  const canEdit = useCan("settings", "edit");
  const [editing, setEditing] = React.useState<Department | null>(null);
  const [creating, setCreating] = React.useState(false);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <div>
          <CardTitle className="text-sm">Departments</CardTitle>
          <CardDescription>Org units employees are assigned to. Used across Employees, Jobs, and reporting.</CardDescription>
        </div>
        {canEdit && <Button size="sm" className="gap-1.5" onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" /> New department
        </Button>}
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Loading departments…</p>
        ) : departments.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            No departments yet — create one to start assigning employees.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {departments.map((d) => (
              <div key={d.id} className="rounded-xl border border-border p-4 transition-all hover:border-primary/30">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-foreground">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground truncate">{d.name}</p>
                    <p className="text-[12px] text-muted-foreground line-clamp-2">{d.description || "No description"}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {d.employeeCount ?? 0} employees
                      {d.head && <> · Head: {d.head}</>}
                      {d.parent && <> · Under {d.parent}</>}
                    </p>
                  </div>
                </div>
                {canEdit && <div className="mt-3 flex items-center gap-1">
                  <Button variant="outline" size="sm" className="gap-1 text-[13px]" onClick={() => setEditing(d)}>
                    <Settings2 className="h-3.5 w-3.5" /> Configure
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-1 text-[13px] ml-auto text-destructive hover:text-destructive"
                    aria-label={`Delete ${d.name}`}
                    onClick={() =>
                      openConfirm({
                        title: `Delete ${d.name}?`,
                        description: (d.employeeCount ?? 0) > 0
                          ? "This department still has active employees — reassign them first."
                          : "This can't be undone.",
                        onConfirm: () => remove(d.id).catch(() => undefined),
                        tone: "destructive",
                        confirmLabel: "Delete",
                      })
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>}
              </div>
            ))}
          </div>
        )}
      </CardContent>

      {(editing || creating) && (
        <DepartmentEditor
          department={editing}
          isNew={creating}
          onClose={() => { setEditing(null); setCreating(false); }}
        />
      )}
    </Card>
  );
}

function DepartmentEditor({
  department,
  isNew,
  onClose,
}: {
  department: Department | null;
  isNew: boolean;
  onClose: () => void;
}) {
  const { items: departments, create, update } = useDepartments();
  const { items: employees } = useEmployees();

  const [name, setName] = React.useState(department?.name ?? "");
  const [description, setDescription] = React.useState(department?.description ?? "");
  const [headEmployeeId, setHeadEmployeeId] = React.useState(department?.headEmployeeId ?? "");
  const [parentId, setParentId] = React.useState(department?.parentId ?? "");
  const [saving, setSaving] = React.useState(false);

  const otherDepartments = departments.filter((d) => d.id !== department?.id);

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Name is required");
      return;
    }
    setSaving(true);
    try {
      const patch = {
        name: name.trim(),
        description: description.trim() || null,
        headEmployeeId: headEmployeeId || null,
        parentId: parentId || null,
      };
      if (isNew) {
        await create(patch as Partial<Department>);
      } else if (department) {
        await update(department.id, patch as Partial<Department>);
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
      <OrbitaDialogContent size="default">
        <OrbitaDialogHeader
          title={isNew ? "Create department" : `Edit ${department?.name}`}
          description="Org unit that employees are assigned to"
          icon={<Building2 className="h-5 w-5" />}
        />
        <OrbitaDialogBody>
          <div className="grid grid-cols-1 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-medium">Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Engineering"
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-medium">Description</label>
              <input
                value={description ?? ""}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What this department is responsible for"
                className={inputClass}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium">Department head</label>
                <select
                  value={headEmployeeId ?? ""}
                  onChange={(e) => setHeadEmployeeId(e.target.value)}
                  className={cn(inputClass, "w-full")}
                >
                  <option value="">— None —</option>
                  {employees.filter((e) => !hasLeft(e) || e.id === headEmployeeId).map((e) => (
                    <option key={e.id} value={e.id}>{e.name}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium">Parent department</label>
                <select
                  value={parentId ?? ""}
                  onChange={(e) => setParentId(e.target.value)}
                  className={cn(inputClass, "w-full")}
                >
                  <option value="">— None —</option>
                  {otherDepartments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </OrbitaDialogBody>
        <OrbitaDialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving} className="gap-1.5">
            <Check className="h-4 w-4" /> {isNew ? "Create" : "Save changes"}
          </Button>
        </OrbitaDialogFooter>
      </OrbitaDialogContent>
    </OrbitaDialog>
  );
}
