"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";

export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  icon?: LucideIcon;
  change?: number;
  /** What `change` counts in. A difference between two counts is not a percentage. */
  changeUnit?: string;
  /** Explains `change`, or stands alone as a short note. */
  changeLabel?: string;
  trend?: number[];
  tone?: "default" | "primary" | "success" | "warning" | "destructive" | "info";
  footer?: React.ReactNode;
  className?: string;
}

const toneStyles: Record<string, { bg: string; text: string; ring: string; chart: string }> = {
  default: { bg: "bg-secondary", text: "text-foreground", ring: "ring-border", chart: "var(--chart-1)" },
  primary: { bg: "bg-primary/10", text: "text-primary", ring: "ring-primary/15", chart: "var(--chart-1)" },
  success: { bg: "bg-success/10", text: "text-success", ring: "ring-success/20", chart: "var(--chart-2)" },
  warning: { bg: "bg-warning/15", text: "text-[oklch(0.42_0.08_75)] dark:text-warning", ring: "ring-warning/25", chart: "var(--chart-3)" },
  destructive: { bg: "bg-destructive/10", text: "text-destructive", ring: "ring-destructive/20", chart: "var(--chart-4)" },
  info: { bg: "bg-info/10", text: "text-info", ring: "ring-info/20", chart: "var(--chart-5)" },
};

export function StatCard({
  label,
  value,
  icon: Icon,
  change,
  changeUnit = "%",
  changeLabel,
  trend,
  tone = "default",
  footer,
  className,
}: StatCardProps) {
  const styles = toneStyles[tone];
  const positive = (change ?? 0) >= 0;

  return (
    <Card className={cn("relative overflow-hidden p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            {value}
          </p>
        </div>
        {Icon && (
          <div
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1",
              styles.bg,
              styles.text,
              styles.ring,
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>

      {(change !== undefined || changeLabel || trend) && (
        <div className="mt-3 flex items-end justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {change !== undefined && (
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 text-[13px] font-medium tabular-nums",
                  positive ? "text-success" : "text-destructive",
                )}
              >
                {positive ? (
                  <ArrowUpRight className="h-3.5 w-3.5" />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5" />
                )}
                {Math.abs(change)}{changeUnit}
              </span>
            )}
            {changeLabel && (
              <span className="text-[13px] text-muted-foreground">{changeLabel}</span>
            )}
          </div>
          {trend && trend.length > 0 && (
            <Sparkline data={trend} color={styles.chart} />
          )}
        </div>
      )}

      {footer && <div className="mt-3 pt-3 border-t border-border/60">{footer}</div>}
    </Card>
  );
}

function Sparkline({ data, color }: { data: number[]; color: string }) {
  const w = 80;
  const h = 28;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const step = w / (data.length - 1);
  const points = data
    .map((v, i) => `${i * step},${h - ((v - min) / range) * (h - 4) - 2}`)
    .join(" ");
  const id = React.useId();
  return (
    <svg width={w} height={h} className="overflow-visible">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polyline
        points={`0,${h} ${points} ${w},${h}`}
        fill={`url(#${id})`}
        stroke="none"
      />
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
