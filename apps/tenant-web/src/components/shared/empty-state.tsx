"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BookOpen, type LucideIcon } from "lucide-react";

export function EmptyState({
  icon: Icon,
  title,
  description,
  primaryAction,
  primaryLabel,
  secondaryLabel,
  secondaryAction,
  docsLabel = "Read documentation",
  docsHref,
  className,
  size = "default",
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  primaryAction?: () => void;
  primaryLabel?: string;
  secondaryLabel?: string;
  secondaryAction?: () => void;
  docsLabel?: string;
  docsHref?: string;
  className?: string;
  size?: "default" | "sm";
}) {
  return (
    <Card
      className={cn(
        "flex flex-col items-center justify-center text-center border-dashed bg-muted/30",
        size === "default" ? "p-12" : "p-8",
        className,
      )}
    >
      {Icon && (
        <div className="relative mb-4">
          <div className="absolute inset-0 blur-2xl bg-primary/20 rounded-full" />
          <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15">
            <Icon className="h-7 w-7" />
          </div>
        </div>
      )}
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm text-muted-foreground text-balance">
          {description}
        </p>
      )}
      {(primaryLabel || secondaryLabel) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {primaryLabel && (
            <Button onClick={primaryAction}>{primaryLabel}</Button>
          )}
          {secondaryLabel && (
            <Button variant="outline" onClick={secondaryAction}>
              {secondaryLabel}
            </Button>
          )}
        </div>
      )}
      {docsHref && (
        <a
          href={docsHref}
          className="mt-4 inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground transition-colors"
        >
          <BookOpen className="h-3.5 w-3.5" />
          {docsLabel}
        </a>
      )}
    </Card>
  );
}
