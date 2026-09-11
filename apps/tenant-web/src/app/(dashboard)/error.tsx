"use client";

import * as React from "react";
import { AlertCircle, RotateCw, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function DashboardSegmentError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("[DashboardSegmentError]", error);
  }, [error]);

  return (
    <div className="flex h-full min-h-[50vh] flex-col items-center justify-center p-6 text-center">
      <div className="mx-auto flex max-w-md flex-col items-center rounded-2xl border border-destructive/20 bg-destructive/5 p-8 shadow-sm">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h3 className="mb-1 text-base font-semibold text-foreground">Section unavailable</h3>
        <p className="mb-4 text-xs text-muted-foreground">
          An error occurred while loading this section. Your workspace navigation and session remain active.
        </p>
        {error?.digest && (
          <p className="mb-4 rounded bg-muted px-2 py-1 font-mono text-[10px] text-muted-foreground">
            Error ID: {error.digest}
          </p>
        )}
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={() => reset()} className="gap-1.5 text-xs">
            <RotateCw className="h-3.5 w-3.5" /> Reload Section
          </Button>
          <Button size="sm" variant="outline" asChild className="gap-1.5 text-xs">
            <a href="/">
              <LayoutDashboard className="h-3.5 w-3.5" /> Dashboard
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
}
