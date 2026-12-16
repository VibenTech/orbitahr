"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CreateWorkspaceDialog } from "@/components/workspace/create-workspace-dialog";
import { DeleteWorkspaceDialog } from "@/features/settings/delete-workspace-dialog";
import { TIMEZONE_OPTIONS } from "@/features/settings/timezone-options";
import { useCan } from "@/hooks/use-permission";
import { useSetDefaultWorkspace, useUpdateWorkspace, useWorkspacesList } from "@/hooks/use-workspaces";
import type { WorkspaceRecord } from "@/lib/api/workspaces";
import { openConfirm } from "@/lib/orbita/modal-store";
import { useActiveWorkspaceId, useUser } from "@/lib/stores/auth-store";
import { cn } from "@/lib/utils";
import { Boxes, MoreHorizontal, Plus, Settings2, Star, Trash2 } from "lucide-react";

const WORKSPACE_COLORS = [
  "from-blue-500 to-indigo-600",
  "from-emerald-500 to-teal-600",
  "from-amber-500 to-orange-600",
  "from-fuchsia-500 to-pink-600",
  "from-cyan-500 to-sky-600",
  "from-rose-500 to-red-600",
];

function workspaceColor(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return WORKSPACE_COLORS[hash % WORKSPACE_COLORS.length];
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
}

export function WorkspacesManager() {
  const canView = useCan("workspace", "view");
  const canCreate = useCan("workspace", "create");
  const canEdit = useCan("workspace", "edit");
  const canDelete = useCan("workspace", "delete");
  const activeWorkspaceId = useActiveWorkspaceId();
  const user = useUser();

  const { data: workspaces = [], isLoading, isError, error } = useWorkspacesList(canView);
  const setDefault = useSetDefaultWorkspace();

  const [creating, setCreating] = React.useState(false);
  const [editing, setEditing] = React.useState<WorkspaceRecord | null>(null);
  const [deleting, setDeleting] = React.useState<WorkspaceRecord | null>(null);

  const isLastWorkspace = workspaces.length <= 1;

  const handleSetDefault = (ws: WorkspaceRecord) => {
    openConfirm({
      title: `Make "${ws.name}" the default workspace?`,
      description:
        "New members land here first, and sessions fall back to the default workspace when their own is removed.",
      confirmLabel: "Set as default",
      tone: "primary",
      onConfirm: () => setDefault.mutateAsync(ws.id).then(() => undefined).catch(() => undefined),
    });
  };

  if (!canView) return null;

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <div>
          <CardTitle className="text-sm">Workspaces</CardTitle>
          <CardDescription>
            Separate teams, offices, or divisions — each with its own employees, departments, and HR data.
            {user?.maxWorkspaces != null && ` Your package includes ${user.maxWorkspaces}.`}
          </CardDescription>
        </div>
        {canCreate && (
          <Button size="sm" className="gap-1.5" disabled={user?.workspaceLimitReached} onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" /> New workspace
          </Button>
        )}
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Loading workspaces…</p>
        ) : isError ? (
          <div className="rounded-lg border border-dashed border-destructive/40 p-8 text-center text-sm text-destructive">
            {error instanceof Error ? error.message : "Failed to load workspaces"}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-[12px] uppercase tracking-wide text-muted-foreground">
                  <th className="py-2.5 pr-4 font-semibold">Workspace</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Members</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Employees</th>
                  <th className="px-4 py-2.5 font-semibold">Created</th>
                  <th className="py-2.5 pl-4 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {workspaces.map((ws) => (
                  <tr key={ws.id} className="border-b border-border/60 last:border-0">
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={cn(
                            "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-sm font-bold text-white",
                            workspaceColor(ws.id),
                          )}
                        >
                          {ws.name[0]?.toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate font-medium text-foreground">{ws.name}</p>
                            {ws.isDefault && <Badge variant="info" size="sm">Default</Badge>}
                            {ws.id === activeWorkspaceId && (
                              <span className="h-2 w-2 shrink-0 rounded-full bg-primary" title="Current workspace" />
                            )}
                          </div>
                          <p className="truncate font-mono text-[11px] text-muted-foreground">/{ws.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{ws.counts.members}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{ws.counts.employees}</td>
                    <td className="px-4 py-3 text-[13px] text-muted-foreground">{formatDate(ws.createdAt)}</td>
                    <td className="py-3 pl-4 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${ws.name}`}>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          {canEdit && (
                            <DropdownMenuItem className="gap-2" onSelect={() => setEditing(ws)}>
                              <Settings2 className="h-4 w-4" /> Edit
                            </DropdownMenuItem>
                          )}
                          {canEdit && (
                            <DropdownMenuItem
                              className="gap-2"
                              disabled={ws.isDefault}
                              onSelect={() => handleSetDefault(ws)}
                            >
                              <Star className="h-4 w-4" />
                              {ws.isDefault ? "Default workspace" : "Set as default"}
                            </DropdownMenuItem>
                          )}
                          {canDelete && (
                            <>
                              {canEdit && <DropdownMenuSeparator />}
                              <DropdownMenuItem
                                className="gap-2 text-destructive focus:text-destructive"
                                disabled={isLastWorkspace}
                                title={isLastWorkspace ? "You can't delete the only workspace" : undefined}
                                onSelect={() => setDeleting(ws)}
                              >
                                <Trash2 className="h-4 w-4" />
                                {isLastWorkspace ? "Can't delete last workspace" : "Delete"}
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
                {workspaces.length === 0 && (
                  <tr>
                    <td colSpan={5}>
                      <div className="m-4 rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                        <Boxes className="mx-auto mb-2 h-6 w-6" />
                        No workspaces found.
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>

      <CreateWorkspaceDialog open={creating} onOpenChange={setCreating} switchAfterCreate={false} />
      {editing && (
        <WorkspaceEditDialog workspace={editing} open onOpenChange={(v) => !v && setEditing(null)} />
      )}
      {deleting && (
        <DeleteWorkspaceDialog
          workspace={deleting}
          workspaces={workspaces}
          open
          onOpenChange={(v) => !v && setDeleting(null)}
        />
      )}
    </Card>
  );
}

const TZ_UNSET = "__default__";

function WorkspaceEditDialog({
  workspace,
  open,
  onOpenChange,
}: {
  workspace: WorkspaceRecord;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const updateWorkspace = useUpdateWorkspace();
  const [name, setName] = React.useState(workspace.name);
  const [description, setDescription] = React.useState(workspace.description ?? "");
  const [timezone, setTimezone] = React.useState(workspace.timezone ?? TZ_UNSET);

  const canSubmit = name.trim().length > 0 && !updateWorkspace.isPending;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    try {
      await updateWorkspace.mutateAsync({
        id: workspace.id,
        patch: {
          name: name.trim(),
          description: description.trim() || null,
          timezone: timezone === TZ_UNSET ? null : timezone,
        },
      });
      onOpenChange(false);
    } catch {
      // Toast handled by the mutation; keep the dialog open for corrections.
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit workspace</DialogTitle>
          <DialogDescription>
            The workspace URL (<span className="font-mono">/{workspace.slug}</span>) can&apos;t be changed.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="edit-workspace-name">Name</Label>
            <Input
              id="edit-workspace-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-workspace-description">Description</Label>
            <Textarea
              id="edit-workspace-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What's this workspace for?"
              rows={3}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Timezone</Label>
            <Select value={timezone} onValueChange={setTimezone}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TZ_UNSET}>Use organization default</SelectItem>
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
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={updateWorkspace.isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit}>
            {updateWorkspace.isPending ? "Saving..." : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
