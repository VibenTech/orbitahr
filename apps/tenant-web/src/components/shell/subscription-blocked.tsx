"use client";

import { CalendarX2, PauseCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { redirectToLogin } from "@/lib/auth-redirect";
import type { SubscriptionBlock } from "@/lib/api/client";
import { useInitialize, useLogout } from "@/lib/stores/auth-store";

/** Shown over the whole app when the company is suspended or its trial is over. */
export function SubscriptionBlocked({ block }: { block: SubscriptionBlock }) {
  const initialize = useInitialize();
  const logout = useLogout();
  const trial = block.code === "TRIAL_EXPIRED";
  const Icon = trial ? CalendarX2 : PauseCircle;

  return (
    <div role="alertdialog" aria-labelledby="subscription-blocked-title" className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-background px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-warning/15 text-warning">
        <Icon className="h-8 w-8" />
      </div>
      <h1 id="subscription-blocked-title" className="mt-6 text-xl font-semibold text-foreground">
        {trial ? "Your trial has ended" : "Your workspace is suspended"}
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">{block.message} Your data is safe.</p>
      <div className="mt-6 flex gap-2">
        <Button onClick={() => void initialize()}>Check again</Button>
        <Button variant="outline" onClick={() => void logout().then(redirectToLogin)}>Sign out</Button>
      </div>
    </div>
  );
}
