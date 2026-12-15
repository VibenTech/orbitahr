"use client";

import * as React from "react";
import * as SheetPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { SIDE_PANEL_LEFT, SIDE_PANEL_RIGHT, SIDE_PANEL_SURFACE } from "@/lib/side-panel";
import { cn } from "@/lib/utils";

const OrbitaSheet = SheetPrimitive.Root;
const OrbitaSheetTrigger = SheetPrimitive.Trigger;
const OrbitaSheetClose = SheetPrimitive.Close;

const OrbitaSheetOverlay = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Overlay
    className={cn(
      "fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className,
    )}
    {...props}
    ref={ref}
  />
));
OrbitaSheetOverlay.displayName = "OrbitaSheetOverlay";

const sheetVariants =
  "fixed z-[101] gap-0 transition ease-in-out data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:duration-300 data-[state=open]:duration-300";

const OrbitaSheetContent = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Content> & {
    side?: "right" | "left" | "top" | "bottom";
    size?: "default" | "lg" | "xl";
  }
>(({ side = "right", size = "default", className, children, ...props }, ref) => (
  <SheetPrimitive.Portal>
    <OrbitaSheetOverlay />
    <SheetPrimitive.Content
      ref={ref}
      className={cn(
        sheetVariants,
        "flex flex-col",
        side === "right" &&
          `inset-y-0 right-0 h-full w-full ${SIDE_PANEL_RIGHT} data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right`,
        side === "left" &&
          `inset-y-0 left-0 h-full w-full ${SIDE_PANEL_LEFT} data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left`,
        side === "top" && SIDE_PANEL_SURFACE,
        side === "top" && "inset-x-0 top-0 border-b data-[state=closed]:slide-out-to-top data-[state=open]:slide-in-from-top",
        side === "bottom" && SIDE_PANEL_SURFACE,
        side === "bottom" &&
          "inset-x-0 bottom-0 border-t data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom",
        size === "default" && (side === "right" || side === "left") && "max-w-md",
        size === "lg" && (side === "right" || side === "left") && "max-w-xl",
        size === "xl" && (side === "right" || side === "left") && "max-w-3xl",
        className,
      )}
      {...props}
    >
      <SheetPrimitive.Title className="sr-only">Panel</SheetPrimitive.Title>
      <SheetPrimitive.Description className="sr-only">
        A side panel is open.
      </SheetPrimitive.Description>
      {children}
      <SheetPrimitive.Close
        className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        aria-label="Close"
      >
        <X className="h-4 w-4" />
      </SheetPrimitive.Close>
    </SheetPrimitive.Content>
  </SheetPrimitive.Portal>
));
OrbitaSheetContent.displayName = "OrbitaSheetContent";

function OrbitaSheetHeader({
  title,
  description,
  icon,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start gap-3 border-b border-border p-6 pb-5", className)}>
      {icon && (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
          {icon}
        </div>
      )}
      <div className="min-w-0 flex-1 pr-8">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      </div>
    </div>
  );
}

function OrbitaSheetBody({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-h-0 flex-1 overflow-y-auto scrollbar-thin p-6", className)}>{children}</div>
  );
}

function OrbitaSheetFooter({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-end gap-2 border-t border-border bg-muted/30 px-6 py-4",
        className,
      )}
    >
      {children}
    </div>
  );
}

export {
  OrbitaSheet,
  OrbitaSheetTrigger,
  OrbitaSheetClose,
  OrbitaSheetContent,
  OrbitaSheetHeader,
  OrbitaSheetBody,
  OrbitaSheetFooter,
};
