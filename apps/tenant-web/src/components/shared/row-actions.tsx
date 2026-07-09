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
import type { RowMenuItem } from "@/components/shared/action-button";
export type { RowMenuItem } from "@/components/shared/action-button";

export function RowActions({
  items,
  triggerClassName,
}: {
  items: RowMenuItem[];
  triggerClassName?: string;
}) {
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
        {items.map((item, i) =>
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
  /** For edit: the action ID that has the form fields */
  editActionId?: string;
  /** For view: custom view handler */
  onView?: () => void;
  /** Status field for approve/reject (e.g. "approved", "rejected") */
  approveStatus?: string;
  rejectStatus?: string;
};

/** Row actions that perform real CRUD via the service layer */
export function EntityRowActions({
  entity,
  id,
  name,
  editActionId,
  onView,
  approveStatus,
  rejectStatus,
}: EntityRowActionsOptions) {
  const [loading, setLoading] = React.useState(false);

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
  if (approveStatus) items.push({ label: "Approve", icon: CheckCircle2, onClick: handleApprove });
  if (rejectStatus) items.push({ label: "Reject", icon: XCircle, tone: "destructive" as const, onClick: handleReject });
  if (approveStatus || rejectStatus) items.push({ divider: true, label: "" });
  items.push({ label: "Edit", icon: Pencil, onClick: handleEdit });
  items.push({ label: "Duplicate", icon: Copy, onClick: handleDuplicate });
  items.push({ divider: true, label: "" });
  items.push({ label: "Archive", icon: Archive, onClick: handleArchive });
  items.push({ label: "Delete", icon: Trash2, tone: "destructive" as const, onClick: handleDelete });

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
