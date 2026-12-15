"use client";

import * as React from "react";
import { useUiStore } from "@/lib/stores/ui-store";
import { SIDE_PANEL_RIGHT } from "@/lib/side-panel";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sparkles,
  X,
  Send,
  Paperclip,
  FileBarChart,
  Users,
  CalendarDays,
  ShieldCheck,
  Mic,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";

type Msg = { role: "user" | "ai"; content: string; time: string };

const SUGGESTIONS: { icon: LucideIcon; label: string; tone: string }[] = [
  { icon: Users, label: "Summarize team attendance today", tone: "bg-primary/10 text-primary" },
  { icon: FileBarChart, label: "Generate Q1 headcount report", tone: "bg-success/10 text-success" },
  { icon: CalendarDays, label: "Who's on leave next week?", tone: "bg-warning/15 text-[oklch(0.42_0.08_75)]" },
  { icon: ShieldCheck, label: "Find policy on remote work", tone: "bg-info/10 text-info" },
];

const SAMPLE_CONVO: Msg[] = [
  {
    role: "user",
    content: "Summarize today's attendance across departments",
    time: "9:42 AM",
  },
  {
    role: "ai",
    content:
      "Here's today's attendance snapshot (as of 9:42 AM):\n\n• **Engineering** — 94% present (62/66)\n• **Sales** — 88% present (22/25)\n• **Design** — 100% present (12/12)\n• **Operations** — 91% present (20/22)\n\nOverall org attendance: **92.4%** (116/125), up 3.1% vs. last Tuesday. 4 people are on approved leave, 5 are running late (>15 min). Want me to notify managers of the late check-ins?",
    time: "9:42 AM",
  },
];

export function AIAssistant() {
  const { aiOpen, setAiOpen } = useUiStore();
  const [messages, setMessages] = React.useState<Msg[]>(SAMPLE_CONVO);
  const [input, setInput] = React.useState("");
  const scrollRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (aiOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [aiOpen, messages]);

  const send = (text: string) => {
    if (!text.trim()) return;
    const now = new Date().toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
    setMessages((m) => [
      ...m,
      { role: "user", content: text, time: now },
      {
        role: "ai",
        content:
          "I've drafted an analysis based on your latest HR data. You can review the breakdown below or ask me to take action — for example, send a reminder, create a report, or open the relevant module.",
        time: now,
      },
    ]);
    setInput("");
  };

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
        className={cn(
          `fixed right-0 top-0 z-[95] flex h-full w-full max-w-[440px] flex-col ${SIDE_PANEL_RIGHT} transition-transform duration-300 ease-out`,
          aiOpen ? "translate-x-0" : "translate-x-full",
        )}
      >
        {/* Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-indigo-600 text-white shadow-glow">
                <Sparkles className="h-4.5 w-4.5" />
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-success ring-2 ring-card" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <p className="text-sm font-semibold text-foreground">Orbita AI</p>
                <span className="rounded-full bg-success/10 px-1.5 py-0.5 text-[10px] font-medium text-success">
                  Beta
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">Your HR copilot</p>
            </div>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={() => setAiOpen(false)}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Messages */}
        <ScrollArea className="flex-1" ref={scrollRef}>
          <div className="flex flex-col gap-4 p-4">
            {messages.length === 1 && (
              <div className="rounded-xl border border-primary/15 bg-gradient-to-br from-primary/5 to-transparent p-4">
                <p className="text-sm font-medium text-foreground">
                  Hi Alex 👋 I'm Orbita AI — ask me anything about your workforce.
                </p>
                <p className="mt-1 text-[13px] text-muted-foreground">
                  I can summarize data, draft reports, search policies, and recommend actions.
                </p>
              </div>
            )}

            {messages.map((m, i) => (
              <div
                key={i}
                className={cn("flex gap-2.5", m.role === "user" && "flex-row-reverse")}
              >
                {m.role === "ai" ? (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-indigo-600 text-white">
                    <Sparkles className="h-4 w-4" />
                  </div>
                ) : (
                  <Avatar name="Alex Morgan" size="sm" />
                )}
                <div
                  className={cn(
                    "max-w-[80%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed",
                    m.role === "ai"
                      ? "rounded-tl-sm bg-muted text-foreground"
                      : "rounded-tr-sm bg-primary text-primary-foreground",
                  )}
                >
                  <p className="whitespace-pre-wrap">{m.content}</p>
                  <p
                    className={cn(
                      "mt-1.5 text-[10px]",
                      m.role === "ai" ? "text-muted-foreground" : "text-primary-foreground/70",
                    )}
                  >
                    {m.time}
                  </p>
                </div>
              </div>
            ))}

            {messages.length <= 2 && (
              <div className="mt-2">
                <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Try asking
                </p>
                <div className="flex flex-col gap-1.5">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s.label}
                      onClick={() => send(s.label)}
                      className="group flex items-center gap-2.5 rounded-lg border border-border bg-card p-2.5 text-left transition-all hover:border-primary/30 hover:shadow-sm"
                    >
                      <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-lg", s.tone)}>
                        <s.icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="flex-1 text-[13px] text-foreground">{s.label}</span>
                      <ChevronRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        {/* Input */}
        <div className="shrink-0 border-t border-border p-3">
          <div className="flex items-end gap-2 rounded-xl border border-border bg-muted/50 p-2 focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/10">
            <Button variant="ghost" size="icon-sm" className="shrink-0">
              <Paperclip className="h-4 w-4 text-muted-foreground" />
            </Button>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
              rows={1}
              placeholder="Ask anything about your HR data..."
              className="max-h-32 flex-1 resize-none bg-transparent py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            <Button variant="ghost" size="icon-sm" className="shrink-0">
              <Mic className="h-4 w-4 text-muted-foreground" />
            </Button>
            <Button
              size="icon-sm"
              className="shrink-0"
              onClick={() => send(input)}
              disabled={!input.trim()}
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
          <p className="mt-1.5 px-1 text-[10px] text-muted-foreground">
            Orbita AI can make mistakes. Verify important info.
          </p>
        </div>
      </aside>
    </>
  );
}
