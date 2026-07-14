"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateWorkspace } from "@/hooks/use-workspaces";
import { useSwitchWorkspace } from "@/lib/stores/auth-store";
import { TIMEZONE_OPTIONS } from "@/features/settings/timezone-options";

export function CreateWorkspaceDialog({
  open,
  onOpenChange,
  switchAfterCreate = true,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Sidebar flow jumps into the new workspace; the Workspaces manager stays put. */
  switchAfterCreate?: boolean;
}) {
  const switchWorkspace = useSwitchWorkspace();
  const createWorkspace = useCreateWorkspace();
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [timezone, setTimezone] = React.useState<string>("");

  const reset = () => {
    setName("");
    setDescription("");
    setTimezone("");
  };

  const handleOpenChange = (v: boolean) => {
    if (!v) reset();
    onOpenChange(v);
  };

  const canSubmit = name.trim().length > 0 && !createWorkspace.isPending;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    try {
      const created = await createWorkspace.mutateAsync({
        name: name.trim(),
        description: description.trim() || undefined,
        timezone: timezone || undefined,
      });
      handleOpenChange(false);
      if (switchAfterCreate) await switchWorkspace(created.id);
    } catch {
      // Toast handled by the mutation; keep the dialog open for corrections.
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Workspace</DialogTitle>
          <DialogDescription>
            A new workspace for a separate team, office, or division within your organization.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="create-workspace-name">Name</Label>
            <Input
              id="create-workspace-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Berlin Office"
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="create-workspace-description">Description (optional)</Label>
            <Input
              id="create-workspace-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What's this workspace for?"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Timezone (optional)</Label>
            <Select value={timezone} onValueChange={setTimezone}>
              <SelectTrigger>
                <SelectValue placeholder="Use organization default" />
              </SelectTrigger>
              <SelectContent>
                {TIMEZONE_OPTIONS.map((tz) => (
                  <SelectItem key={tz.value} value={tz.value}>
                    {tz.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={createWorkspace.isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit}>
            {createWorkspace.isPending ? "Creating..." : "Create workspace"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
