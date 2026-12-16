"use client";

import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Shown in place of a module page when the current user lacks `view`
 * permission for it — reached via a bookmark/deep link the sidebar would
 * otherwise have hidden. Renders inside the dashboard shell (sidebar stays
 * visible) so the user can navigate somewhere they do have access to.
 */
export function NotAuthorized({ moduleLabel, notInPlan = false }: { moduleLabel?: string; notInPlan?: boolean }) {
  return (
    <div className="flex h-full min-h-[60vh] w-full flex-col items-center justify-center px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <ShieldAlert className="h-8 w-8" />
      </div>
      <h1 className="mt-6 text-xl font-semibold text-foreground">{notInPlan ? "Not in your plan" : "Access denied"}</h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        {notInPlan
          ? `${moduleLabel ?? "This page"} isn't included in your company's plan.`
          : moduleLabel
            ? `You don't have permission to view ${moduleLabel}.`
            : "You don't have permission to view this page."}{" "}
        If you believe this is a mistake, contact your workspace administrator.
      </p>
      <Button asChild className="mt-6">
        <Link href="/">Back to dashboard</Link>
      </Button>
    </div>
  );
}
