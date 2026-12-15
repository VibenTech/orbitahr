"use client";

import * as React from "react";
import { CloudOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useInitialize } from "@/lib/stores/auth-store";

const RETRY_MS = 4000;

/**
 * Shown when the visitor is signed in but their profile couldn't be loaded
 * (the API is restarting, or the network dropped). Without a profile there are
 * no permissions to check, so saying "Access denied" here would be wrong.
 * Keeps retrying, and the page opens by itself once the profile loads.
 */
export function SessionUnavailable() {
  const initialize = useInitialize();

  React.useEffect(() => {
    const timer = setInterval(() => void initialize(), RETRY_MS);
    return () => clearInterval(timer);
  }, [initialize]);

  return (
    <div className="flex h-full min-h-[60vh] w-full flex-col items-center justify-center px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <CloudOff className="h-8 w-8" />
      </div>
      <h1 className="mt-6 text-xl font-semibold text-foreground">Can&apos;t reach the server</h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        You&apos;re still signed in. We&apos;re trying again, and this page will open as soon as the connection is back.
      </p>
      <Button className="mt-6" onClick={() => void initialize()}>Try again</Button>
    </div>
  );
}
