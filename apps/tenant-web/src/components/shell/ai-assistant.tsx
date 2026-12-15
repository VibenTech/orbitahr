"use client";

import * as React from "react";
import { useUiStore } from "@/lib/stores/ui-store";
import { SIDE_PANEL_RIGHT } from "@/lib/side-panel";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sparkles, X, Search } from "lucide-react";

/**
 * Orbita AI has no backend yet. This panel used to open on a sample
 * conversation (made-up attendance figures for 125 people) and answer every
 * question with the same canned line, which read as real HR data. Until there
 * is a model behind it, the panel says so and points to search instead.
 */
export function AIAssistant() {
  const { aiOpen, setAiOpen, setCommandOpen } = useUiStore();

  return (
    <>
      {/* Overlay */}
      <div
        className={cn(
          "fixed inset-0 z-[90] bg-black/30 backdrop-blur-[2px] transition-opacity duration-200",
          aiOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={() => setAiOpen(false)}
      />

      {/* Panel */}
      <aside
        aria-hidden={!aiOpen}
        aria-label="Orbita AI"
        className={cn(
          `fixed right-0 top-0 z-[95] flex h-full w-full max-w-[440px] flex-col ${SIDE_PANEL_RIGHT} transition-transform duration-300 ease-out`,
          aiOpen ? "translate-x-0" : "translate-x-full",
        )}
      >
        {/* Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-indigo-600 text-white shadow-glow">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Orbita AI</p>
              <p className="text-[11px] text-muted-foreground">Not available yet</p>
            </div>
          </div>
          <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={() => setAiOpen(false)}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Sparkles className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-foreground">Orbita AI isn&apos;t switched on yet</p>
            <p className="text-[13px] leading-relaxed text-muted-foreground">
              It can&apos;t answer questions about your HR data yet. To find a person or a page, use search.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => {
              setAiOpen(false);
              setCommandOpen(true);
            }}
          >
            <Search className="h-4 w-4" /> Search people and pages
          </Button>
        </div>
      </aside>
    </>
  );
}
