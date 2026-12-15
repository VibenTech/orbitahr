"use client";

import { useBaseCurrency } from "@/hooks/use-base-currency";
import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  OrbitaDialog, OrbitaDialogContent, OrbitaDialogHeader, OrbitaDialogBody, OrbitaDialogFooter,
} from "@/components/ui/orbita-dialog";
import { useJobTemplates, useDepartments } from "@/hooks/use-entities";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { JobTemplate } from "@/types";
import { LayoutTemplate, Check } from "lucide-react";

const inputClass = "h-9 rounded-lg border border-input bg-card px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

const TYPE_OPTIONS = [
  { value: "FULL_TIME", label: "Full-time" },
  { value: "PART_TIME", label: "Part-time" },
  { value: "CONTRACT", label: "Contract" },
  { value: "INTERN", label: "Internship" },
];

const LEVEL_OPTIONS = [
  { value: "ENTRY", label: "Entry" },
  { value: "MID", label: "Mid" },
  { value: "SENIOR", label: "Senior" },
  { value: "LEAD", label: "Lead" },
  { value: "MANAGER", label: "Manager" },
];

export function JobTemplateFormDialog({
  template,
  isNew,
  onClose,
}: {
  template: JobTemplate | null;
  isNew: boolean;
  onClose: () => void;
}) {
  const { create, update } = useJobTemplates();
  const { items: departments } = useDepartments();
  const { code: currencyCode } = useBaseCurrency();

  const [title, setTitle] = React.useState(template?.title ?? "");
  const [departmentId, setDepartmentId] = React.useState(template?.departmentId ?? "");
  const [employmentType, setEmploymentType] = React.useState<string>(template?.employmentType ?? "FULL_TIME");
  const [level, setLevel] = React.useState(template?.level ?? "MID");
  const [location, setLocation] = React.useState(template?.location ?? "");
  const [isRemote, setIsRemote] = React.useState(template?.isRemote ?? false);
  const [salaryMin, setSalaryMin] = React.useState(template?.salaryMin?.toString() ?? "");
  const [salaryMax, setSalaryMax] = React.useState(template?.salaryMax?.toString() ?? "");
  const [skills, setSkills] = React.useState((template?.skills ?? []).join(", "));
  const [description, setDescription] = React.useState(template?.description ?? "");
  const [saving, setSaving] = React.useState(false);

  const handleSave = async () => {
    if (!title.trim()) {
      toast.error("Template title is required");
      return;
    }
    setSaving(true);
    try {
      const patch = {
        title: title.trim(),
        departmentId: departmentId || null,
        employmentType,
        level,
        location: location.trim() || null,
        isRemote,
        salaryMin: salaryMin ? Number(salaryMin) : null,
        salaryMax: salaryMax ? Number(salaryMax) : null,
        skills: skills.split(",").map((s) => s.trim()).filter(Boolean),
        description: description.trim() || null,
      };
      if (isNew) {
        await create(patch as unknown as Partial<JobTemplate>);
      } else if (template) {
        await update(template.id, patch as unknown as Partial<JobTemplate>);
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
          title={isNew ? "Create job template" : `Edit ${template?.title}`}
          description={'Reusable posting — "Use template" creates a real job from it'}
          icon={<LayoutTemplate className="h-5 w-5" />}
        />
        <OrbitaDialogBody>
          <div className="grid grid-cols-1 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-medium">Title</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Senior Backend Engineer" className={inputClass} />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium">Department</label>
                <select value={departmentId ?? ""} onChange={(e) => setDepartmentId(e.target.value)} className={cn(inputClass, "w-full")}>
                  <option value="">— None —</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium">Location</label>
                <input value={location ?? ""} onChange={(e) => setLocation(e.target.value)} placeholder="Remote · US" className={inputClass} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium">Employment type</label>
                <select value={employmentType} onChange={(e) => setEmploymentType(e.target.value)} className={cn(inputClass, "w-full")}>
                  {TYPE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium">Seniority</label>
                <select value={level} onChange={(e) => setLevel(e.target.value)} className={cn(inputClass, "w-full")}>
                  {LEVEL_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium">Remote eligible</label>
                <label className="flex h-9 items-center gap-2 rounded-lg border border-input px-3 text-sm">
                  <input type="checkbox" checked={isRemote} onChange={(e) => setIsRemote(e.target.checked)} />
                  {isRemote ? "Yes" : "No"}
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium">Salary min ({currencyCode})</label>
                <input type="number" value={salaryMin} onChange={(e) => setSalaryMin(e.target.value)} placeholder="80000" className={inputClass} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-medium">Salary max ({currencyCode})</label>
                <input type="number" value={salaryMax} onChange={(e) => setSalaryMax(e.target.value)} placeholder="120000" className={inputClass} />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-medium">Skills</label>
              <input value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="Go, Kubernetes, Distributed systems" className={inputClass} />
              <p className="text-[11px] text-muted-foreground">Comma-separated</p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-medium">Description</label>
              <textarea
                value={description ?? ""}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Who this template is best for"
                rows={4}
                className="rounded-lg border border-input bg-card px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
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
