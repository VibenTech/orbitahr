"use client";

// Route-level error boundary. Next.js renders this when a Server/Client
// Component in the segment throws during render. It replaces the crashed
// subtree only — the app shell (sidebar/topbar) stays mounted.
import * as React from "react";
import { AlertTriangle, RotateCw, Home } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    // Surface the error for local debugging / error tooling.
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
        <AlertTriangle className="h-6 w-6 text-destructive" />
      </div>
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-foreground">Something went wrong</h2>
        <p className="max-w-md text-sm text-muted-foreground">
          This section hit an unexpected error. You can try again, or head back to your dashboard.
        </p>
        {error?.digest && (
          <p className="pt-1 font-mono text-[11px] text-muted-foreground/70">Reference: {error.digest}</p>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Button onClick={() => reset()} className="gap-1.5">
          <RotateCw className="h-4 w-4" /> Try again
        </Button>
        <Button variant="outline" asChild className="gap-1.5">
          <a href="/">
            <Home className="h-4 w-4" /> Go to dashboard
          </a>
        </Button>
      </div>
    </div>
  );
}
