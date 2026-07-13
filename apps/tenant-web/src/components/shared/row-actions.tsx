"use client";

import * as React from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  MoreHorizontal, Eye, Pencil, Trash2, Archive, Download, Copy,
  CheckCircle2, XCircle, Send, RotateCcw, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { openActionById, openEditSheet, quickExport } from "@/lib/orbita/action-registry";
import { openConfirm } from "@/lib/orbita/modal-store";
import { toast } from "sonner";
import {
  performDelete, performArchive, performRestore, performDuplicate,
  performStatusChange, performBulkDelete,
} from "@/services/crud-dispatcher";
import { usePermissions } from "@/hooks/use-permission";
import type { ActionId } from "@/lib/orbita/rbac";
import type { RowMenuItem } from "@/components/shared/action-button";
export type { RowMenuItem } from "@/components/shared/action-button";

/**
 * Filters out menu items the signed-in user's role/position isn't permitted
 * to perform. An item is only gated when it (or the `fallbackModule` prop)
 * carries a `module` + `permissionAction` — items that opt out of both are
 * always shown, so existing callers keep working while they're migrated.
 */
function useVisibleMenuItems(items: RowMenuItem[], fallbackModule?: string): RowMenuItem[] {
  const checks = React.useMemo(
    () =>
      items
        .filter((i) => !i.divider && (i.module ?? fallbackModule) && i.permissionAction)
        .map((i) => ({ module: (i.module ?? fallbackModule)!, action: i.permissionAction! })),
    [items, fallbackModule],
  );
  const perms = usePermissions(checks);
  return items.filter((i) => {
    if (i.divider) return true;
    const module = i.module ?? fallbackModule;
    if (!module || !i.permissionAction) return true;
    return perms[`${module}:${i.permissionAction}`]?.allowed ?? true;
  });
}

export function RowActions({
  items,
  triggerClassName,
  module,
}: {
  items: RowMenuItem[];
  triggerClassName?: string;
  /** Fallback RBAC module for items that don't set their own `module` */
  module?: string;
}) {
  const visibleItems = useVisibleMenuItems(items, module);

  const handle = (item: RowMenuItem) => {
    if (item.confirm) {
      openConfirm({
        title: item.confirm.title,
        description: item.confirm.description,
        onConfirm: () => {
          item.confirm!.onConfirm();
        },
        tone: item.confirm.tone,
        confirmLabel: item.confirm.confirmLabel ?? "Confirm",
      });
      return;
    }
    if (item.exportLabel) {
      quickExport(item.exportLabel);
      return;
    }
    if (item.toastLabel) {
      toast.success(item.toastLabel);
      return;
    }
    if (item.actionId) {
      openActionById(item.actionId);
      return;
    }
    item.onClick?.();
  };

  // Nothing left to show (every real action was permission-filtered out) — don't render an empty menu trigger.
  if (visibleItems.every((i) => i.divider)) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className={cn(
            "flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus:ring-2 focus:ring-ring",
            triggerClassName,
          )}
          aria-label="Row actions"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {visibleItems.map((item, i) =>
          item.divider ? (
            <DropdownMenuSeparator key={i} />
          ) : (
            <DropdownMenuItem
              key={i}
              onClick={() => handle(item)}
              className={cn(
                "gap-2 cursor-pointer",
                item.tone === "destructive" && "text-destructive focus:text-destructive",
              )}
            >
              {item.icon && <item.icon className="h-4 w-4" />}
              <span>{item.label}</span>
            </DropdownMenuItem>
          ),
        )}
      </DropdownMenuContent>
  </DropdownMenu>
  );
}

/* ------------------------------------------------------------------ */
/* Entity-aware row actions — these perform REAL CRUD operations       */
/* ------------------------------------------------------------------ */

export type EntityRowActionsOptions = {
  entity: string;
  id: string;
  name: string;
  /** RBAC module id (from lib/orbita/rbac.ts MODULES) gating this row's actions */
  module: string;
  /** For edit: the action ID that has the form fields */
  editActionId?: string;
  /** For view: custom view handler */
  onView?: () => void;
  /** Status field for approve/reject (e.g. "approved", "rejected") */
  approveStatus?: string;
  rejectStatus?: string;
};

/** Row actions that perform real CRUD via the service layer, gated per-item by the module's RBAC permissions */
export function EntityRowActions({
  entity,
  id,
  name,
  module,
  editActionId,
  onView,
  approveStatus,
  rejectStatus,
}: EntityRowActionsOptions) {
  const [loading, setLoading] = React.useState(false);
  const perms = usePermissions([
    { module, action: "edit" },
    { module, action: "delete" },
    { module, action: "approve" },
  ]);
  const canEdit = perms[`${module}:edit`]?.allowed ?? false;
  const canDelete = perms[`${module}:delete`]?.allowed ?? false;
  const canApprove = perms[`${module}:approve`]?.allowed ?? false;

  const handleDelete = () => {
    openConfirm({
      title: `Delete ${name}?`,
      description: "This will soft-delete the record. You can restore it later.",
      tone: "destructive",
      confirmLabel: "Delete",
      onConfirm: async () => {
        setLoading(true);
        try {
          await performDelete(entity, id);
          toast.success(`${name} deleted`);
        } catch {
          toast.error("Failed to delete");
        } finally {
          setLoading(false);
        }
      },
    });
  };

  const handleArchive = () => {
    openConfirm({
      title: `Archive ${name}?`,
      description: "The record will be archived but not deleted.",
      tone: "primary",
      confirmLabel: "Archive",
      onConfirm: async () => {
        setLoading(true);
        try {
          await performArchive(entity, id);
          toast.success(`${name} archived`);
        } catch {
          toast.error("Failed to archive");
        } finally {
          setLoading(false);
        }
      },
    });
  };

  const handleDuplicate = async () => {
    setLoading(true);
    try {
      await performDuplicate(entity, id);
      toast.success(`${name} duplicated`);
    } catch {
      toast.error("Failed to duplicate");
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async () => {
    if (!approveStatus) return;
    setLoading(true);
    try {
      await performStatusChange(entity, id, approveStatus);
      toast.success(`${name} approved ✓`);
    } catch {
      toast.error("Failed to approve");
    } finally {
      setLoading(false);
    }
  };

  const handleReject = () => {
    if (!rejectStatus) return;
    openConfirm({
      title: `Reject ${name}?`,
      tone: "destructive",
      confirmLabel: "Reject",
      onConfirm: async () => {
        setLoading(true);
        try {
          await performStatusChange(entity, id, rejectStatus!);
          toast.success(`${name} rejected`);
        } catch {
          toast.error("Failed to reject");
        } finally {
          setLoading(false);
        }
      },
    });
  };

  const handleEdit = () => {
    if (editActionId) {
      openEditSheet(editActionId, id, entity, { title: `Edit ${name}` });
    } else {
      toast(`Editing ${name}...`);
    }
  };

  const items: RowMenuItem[] = [];
  if (onView) items.push({ label: "View", icon: Eye, onClick: onView });
  if (approveStatus && canApprove) items.push({ label: "Approve", icon: CheckCircle2, onClick: handleApprove });
  if (rejectStatus && canApprove) items.push({ label: "Reject", icon: XCircle, tone: "destructive" as const, onClick: handleReject });
  if ((approveStatus || rejectStatus) && canApprove) items.push({ divider: true, label: "" });
  if (canEdit) {
    items.push({ label: "Edit", icon: Pencil, onClick: handleEdit });
    items.push({ label: "Duplicate", icon: Copy, onClick: handleDuplicate });
  }
  if (canEdit && canDelete) items.push({ divider: true, label: "" });
  if (canEdit) items.push({ label: "Archive", icon: Archive, onClick: handleArchive });
  if (canDelete) items.push({ label: "Delete", icon: Trash2, tone: "destructive" as const, onClick: handleDelete });

  if (items.length === 0 || items.every((i) => i.divider)) {
    return loading ? (
      <span className="mr-1 h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
    ) : null;
  }

  return (
    <>
      {loading && (
        <span className="mr-1 h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      )}
      <RowActions items={items} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Legacy presets (still available for backward compatibility)         */
/* ------------------------------------------------------------------ */

export const RowActionPresets = {
  employee: (name: string): RowMenuItem[] => [
    { label: "View profile", icon: Eye, toastLabel: `Opening ${name}'s profile...` },
    { label: "Edit", icon: Pencil, actionId: "create-employee" },
    { label: "Copy email", icon: Copy, toastLabel: "Email copied to clipboard" },
    { divider: true, label: "" },
    { label: "Archive", icon: Archive, confirm: { title: `Archive ${name}?`, description: "They'll be marked inactive but records are kept.", onConfirm: () => {}, tone: "primary" } },
    { label: "Delete", icon: Trash2, tone: "destructive", confirm: { title: `Delete ${name}?`, description: "This permanently removes the employee record.", onConfirm: () => {}, tone: "destructive", confirmLabel: "Delete" } },
  ],
  leave: (): RowMenuItem[] => [
    { label: "Approve", icon: CheckCircle2, toastLabel: "Leave approved ✓" },
    { label: "Reject", icon: XCircle, tone: "destructive", confirm: { title: "Reject this leave request?", description: "The employee will be notified.", onConfirm: () => {}, tone: "destructive", confirmLabel: "Reject" } },
    { divider: true, label: "" },
    { label: "View details", icon: Eye, toastLabel: "Opening leave details..." },
  ],
  expense: (): RowMenuItem[] => [
    { label: "Approve", icon: CheckCircle2, toastLabel: "Expense approved ✓" },
    { label: "Reject", icon: XCircle, tone: "destructive", confirm: { title: "Reject this expense?", onConfirm: () => {}, tone: "destructive", confirmLabel: "Reject" } },
    { divider: true, label: "" },
    { label: "View receipt", icon: Eye, toastLabel: "Opening receipt..." },
    { label: "Download", icon: Download, exportLabel: "receipt" },
  ],
  generic: (name = "item"): RowMenuItem[] => [
    { label: "View", icon: Eye, toastLabel: `Opening ${name}...` },
    { label: "Edit", icon: Pencil, toastLabel: `Editing ${name}...` },
    { label: "Duplicate", icon: Copy, toastLabel: "Duplicated" },
    { divider: true, label: "" },
    { label: "Archive", icon: Archive, confirm: { title: `Archive ${name}?`, onConfirm: () => {}, tone: "primary" } },
    { label: "Delete", icon: Trash2, tone: "destructive", confirm: { title: `Delete ${name}?`, description: "This action cannot be undone.", onConfirm: () => {}, tone: "destructive", confirmLabel: "Delete" } },
  ],
  approveReject: (): RowMenuItem[] => [
    { label: "Approve", icon: CheckCircle2, toastLabel: "Approved ✓" },
    { label: "Reject", icon: XCircle, tone: "destructive", confirm: { title: "Reject this request?", onConfirm: () => {}, tone: "destructive", confirmLabel: "Reject" } },
    { divider: true, label: "" },
    { label: "View details", icon: Eye, toastLabel: "Opening details..." },
  ],
  send: (): RowMenuItem[] => [
    { label: "Send now", icon: Send, toastLabel: "Sent ✓" },
    { label: "Edit", icon: Pencil },
    { divider: true, label: "" },
    { label: "Duplicate", icon: Copy, toastLabel: "Duplicated" },
    { label: "Archive", icon: Archive, confirm: { title: "Archive this?", onConfirm: () => {}, tone: "primary" } },
  ],
};
