"use client";

import * as React from "react";
import * as AlertDialogPrimitive from "@radix-ui/react-alert-dialog";
import { cn } from "@/lib/utils";
import { AlertTriangle, Trash2, CheckCircle2, Info, type LucideIcon } from "lucide-react";

const ConfirmDialog = AlertDialogPrimitive.Root;
const ConfirmDialogTrigger = AlertDialogPrimitive.Trigger;

const ConfirmDialogContent = React.forwardRef<
  React.ElementRef<typeof AlertDialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Content>
>(({ className, children, ...props }, ref) => (
  <AlertDialogPrimitive.Portal>
    <AlertDialogPrimitive.Overlay className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0" />
    <AlertDialogPrimitive.Content
      ref={ref}
      className={cn(
        "fixed left-1/2 top-1/2 z-[101] w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-6 shadow-premium-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95",
        className,
      )}
      {...props}
    >
      {children}
    </AlertDialogPrimitive.Content>
  </AlertDialogPrimitive.Portal>
));
ConfirmDialogContent.displayName = "ConfirmDialogContent";

export type ConfirmOptions = {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "destructive" | "primary" | "success";
  icon?: LucideIcon;
  onConfirm: () => void | Promise<void>;
};

const TONE_CONFIG = {
  destructive: {
    icon: Trash2,
    iconBg: "bg-destructive/10 text-destructive ring-destructive/20",
    btn: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
  },
  primary: {
    icon: Info,
    iconBg: "bg-primary/10 text-primary ring-primary/15",
    btn: "bg-primary text-primary-foreground hover:bg-primary/90",
  },
  success: {
    icon: CheckCircle2,
    iconBg: "bg-success/10 text-success ring-success/20",
    btn: "bg-success text-success-foreground hover:bg-success/90",
  },
};

export function ConfirmDialogRenderer({
  open,
  options,
  onOpenChange,
}: {
  open: boolean;
  options: ConfirmOptions | null;
  onOpenChange: (v: boolean) => void;
}) {
  const [loading, setLoading] = React.useState(false);
  if (!options) return null;
  const tone = options.tone ?? "primary";
  const cfg = TONE_CONFIG[tone];
  const Icon = options.icon ?? cfg.icon;

  const handleConfirm = async () => {
    try {
      setLoading(true);
      await options.onConfirm();
      onOpenChange(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ConfirmDialog open={open} onOpenChange={onOpenChange}>
      <ConfirmDialogContent>
        <AlertDialogPrimitive.Title className="sr-only">
          {options.title}
        </AlertDialogPrimitive.Title>
        <AlertDialogPrimitive.Description className="sr-only">
          {options.description ?? "Confirm this action"}
        </AlertDialogPrimitive.Description>
        <div className="flex items-start gap-4">
          <div
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1",
              cfg.iconBg,
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1 pt-0.5">
            <h2 className="text-base font-semibold text-foreground [overflow-wrap:anywhere]">{options.title}</h2>
            {options.description && (
              <p className="mt-1 text-sm text-muted-foreground [overflow-wrap:anywhere]">{options.description}</p>
            )}
          </div>
        </div>
        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            onClick={() => onOpenChange(false)}
            disabled={loading}
            className="inline-flex h-9 items-center justify-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
          >
            {options.cancelLabel ?? "Cancel"}
          </button>
          <button
            onClick={handleConfirm}
            disabled={loading}
            className={cn(
              "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-4 text-sm font-medium text-white shadow-sm transition-all hover:shadow-md disabled:opacity-50",
              cfg.btn,
            )}
          >
            {loading && (
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            )}
            {options.confirmLabel ?? "Confirm"}
          </button>
        </div>
      </ConfirmDialogContent>
    </ConfirmDialog>
  );
}

export { ConfirmDialog, ConfirmDialogTrigger, ConfirmDialogContent };
