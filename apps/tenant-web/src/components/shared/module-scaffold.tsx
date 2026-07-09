"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { NAV_ITEM_MAP } from "@/config/nav-config";

export function ModuleScaffold({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="animate-fade-in">{mounted ? children : children}</div>
    </div>
  );
}

export function useModuleMeta(id: string) {
  return NAV_ITEM_MAP[id];
}
