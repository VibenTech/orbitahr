"use client";

import * as React from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { openConfirm } from "@/lib/orbita/modal-store";
import { toast } from "sonner";
import { useCan } from "@/hooks/use-permission";
import type { ActionId } from "@/lib/orbita/rbac";
import type { LucideIcon } from "lucide-react";

type ActionButtonProps = Omit<ButtonProps, "onClick"> & {
  /** registry action id, OR a custom behavior keyword */
  actionId?: string;
  /** for export buttons — shows a promise toast */
  exportLabel?: string;
  /** for generic toast buttons */
  toastLabel?: string;
  /** for confirm buttons */
  confirm?: {
    title: string;
    description?: string;
    onConfirm: () => void;
    tone?: "destructive" | "primary" | "success";
    confirmLabel?: string;
  };
  onClick?: () => void;
  /** RBAC module id — when set together with `permissionAction`, the button is hidden unless the signed-in user is permitted */
  module?: string;
  permissionAction?: ActionId;
};

export function ActionButton({
  actionId,
  exportLabel,
  toastLabel,
  confirm,
  onClick,
  module,
  permissionAction,
  children,
  ...props
}: ActionButtonProps) {
  const canPerform = useCan(module ?? "", permissionAction ?? "view");
  if (module && permissionAction && !canPerform) return null;

  const handleClick = () => {
    if (confirm) {
      openConfirm({
        title: confirm.title,
        description: confirm.description,
        onConfirm: () => {
          confirm.onConfirm();
          toast.success(confirm.title.includes("Delete")
            ? "Deleted successfully"
            : confirm.title.includes("Archive")
              ? "Archived"
              : "Done");
        },
        tone: confirm.tone,
        confirmLabel: confirm.confirmLabel,
      });
      return;
    }
    if (exportLabel) {
      quickExport(exportLabel);
      return;
    }
    if (toastLabel) {
      toast(toastLabel);
      return;
    }
    if (actionId) {
      openActionById(actionId);
      return;
    }
    onClick?.();
  };

  return (
    <Button onClick={handleClick} {...props}>
      {children}
    </Button>
  );
}

export type RowMenuItem = {
  label: string;
  icon?: LucideIcon;
  tone?: "default" | "destructive";
  // one of:
  actionId?: string;
  exportLabel?: string;
  toastLabel?: string;
  confirm?: {
    title: string;
    description?: string;
    onConfirm: () => void;
    tone?: "destructive" | "primary" | "success";
    confirmLabel?: string;
  };
  onClick?: () => void;
  divider?: boolean;
  /** RBAC module id gating this item (falls back to the RowActions `module` prop) */
  module?: string;
  /** Action to check against `module` — item is hidden unless the user is permitted */
  permissionAction?: ActionId;
};
