"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  OrbitaDialog, OrbitaDialogContent, OrbitaDialogHeader, OrbitaDialogBody, OrbitaDialogFooter,
} from "@/components/ui/orbita-dialog";
import { useShiftTemplates } from "@/hooks/use-entities";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { ShiftTemplate, ShiftTemplateSlot } from "@/types";
import { Copy, Check, Plus, Trash2 } from "lucide-react";

const inputClass = "h-9 rounded-lg border border-input bg-card px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

const TONE_OPTIONS: { value: ShiftTemplate["tone"]; label: string }[] = [
  { value: "primary", label: "Blue" },
  { value: "success", label: "Green" },
  { value: "warning", label: "Amber" },
  { value: "info", label: "Teal" },
  { value: "destructive", label: "Red" },
  { value: "emerald", label: "Emerald" },
];

const ICON_OPTIONS = ["Sun", "Sunset", "Moon", "Coffee", "Repeat", "CalendarRange", "Users"];

function emptySlot(): ShiftTemplateSlot {
  return { name: "", startTime: "09:00", endTime: "17:00", headcount: 0 };
}

export function TemplateFormDialog({
  template,
  isNew,
  onClose,
}: {
  template: ShiftTemplate | null;
  isNew: boolean;
  onClose: () => void;
}) {
  const { create, update } = useShiftTemplates();

  const [name, setName] = React.useState(template?.name ?? "");
  const [description, setDescription] = React.useState(template?.description ?? "");
  const [icon, setIcon] = React.useState(template?.icon ?? "Sun");
  const [tone, setTone] = React.useState<ShiftTemplate["tone"]>(template?.tone ?? "primary");
  const [cycleWeeks, setCycleWeeks] = React.useState(template?.cycleWeeks ?? 1);
  const [slots, setSlots] = React.useState<ShiftTemplateSlot[]>(
    template?.slots?.length ? template.slots : [emptySlot()],
  );
  const [saving, setSaving] = React.useState(false);

  const updateSlot = (index: number, patch: Partial<ShiftTemplateSlot>) => {
    setSlots((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Template name is required");
      return;
    }
    const cleanSlots = slots
      .map((s) => ({ ...s, name: s.name.trim() }))
      .filter((s) => s.name && s.startTime && s.endTime);
    if (cleanSlots.length === 0) {
      toast.error("Add at least one shift with a name, start and end time");
      return;
    }
    setSaving(true);
    try {
      const patch = {
        name: name.trim(),
        description: description.trim() || null,
        icon,
        tone,
        cycleWeeks: Math.max(1, Number(cycleWeeks) || 1),
        slots: cleanSlots,
      };
      if (isNew) {
        await create(patch as Partial<ShiftTemplate>);
      } else if (template) {
        await update(template.id, patch as Partial<ShiftTemplate>);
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
          title={isNew ? "Create template" : `Edit ${template?.name}`}
          description="Bundle of shifts employees can be staffed onto in one click"
          icon={<Copy className="h-5 w-5" />}
        />
        <OrbitaDialogBody>
          <div className="grid grid-cols-1 gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium">Name</label>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rotating 3-Shift" className={inputClass} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium">Cycle length (weeks)</label>
                <input
                  type="number"
                  min={1}
                  value={cycleWeeks}
                  onChange={(e) => setCycleWeeks(Number(e.target.value))}
                  className={inputClass}
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-medium">Description</label>
              <input
                value={description ?? ""}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Who this template is best for"
                className={inputClass}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium">Icon</label>
                <select value={icon} onChange={(e) => setIcon(e.target.value)} className={cn(inputClass, "w-full")}>
                  {ICON_OPTIONS.map((i) => (
                    <option key={i} value={i}>{i}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium">Color</label>
                <select value={tone} onChange={(e) => setTone(e.target.value as ShiftTemplate["tone"])} className={cn(inputClass, "w-full")}>
                  {TONE_OPTIONS.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <label className="text-[13px] font-medium">Shifts</label>
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setSlots((prev) => [...prev, emptySlot()])}>
                  <Plus className="h-3.5 w-3.5" /> Add shift
                </Button>
              </div>
              <div className="flex flex-col gap-2">
                {slots.map((slot, i) => (
                  <div key={i} className="grid grid-cols-1 gap-2 rounded-lg border border-border p-3 sm:grid-cols-[1.3fr_0.8fr_0.8fr_0.7fr_auto]">
                    <input
                      value={slot.name}
                      onChange={(e) => updateSlot(i, { name: e.target.value })}
                      placeholder="Shift name (e.g. Morning)"
                      className={inputClass}
                    />
                    <input
                      type="time"
                      aria-label={`${slot.name || "Shift"} start time`}
                      value={slot.startTime}
                      onChange={(e) => updateSlot(i, { startTime: e.target.value })}
                      placeholder="09:00"
                      className={inputClass}
                    />
                    <input
                      type="time"
                      aria-label={`${slot.name || "Shift"} end time`}
                      value={slot.endTime}
                      onChange={(e) => updateSlot(i, { endTime: e.target.value })}
                      placeholder="17:00"
                      className={inputClass}
                    />
                    <input
                      type="number"
                      min={0}
                      value={slot.headcount}
                      onChange={(e) => updateSlot(i, { headcount: Number(e.target.value) })}
                      placeholder="Headcount"
                      className={inputClass}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive hover:text-destructive"
                      disabled={slots.length === 1}
                      onClick={() => setSlots((prev) => prev.filter((_, idx) => idx !== i))}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </OrbitaDialogBody>
        <OrbitaDialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving} className="gap-1.5">
            <Check className="h-4 w-4" /> {isNew ? "Create template" : "Save changes"}
          </Button>
        </OrbitaDialogFooter>
      </OrbitaDialogContent>
    </OrbitaDialog>
  );
}
