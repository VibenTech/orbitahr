import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * OrbitHR brand logo. Assets live in /public with backgrounds removed
 * (transparent PNG), so they sit cleanly on any surface.
 *
 * Sizing: pass a Tailwind height (e.g. `className="h-8 w-auto"`). Setting both
 * height and width (auto) is the responsive pattern next/image expects, so it
 * won't warn about aspect ratio.
 *
 * The wordmark is dark blue — use `variant="mark"` on dark surfaces (see the
 * login page's dark panel) rather than the horizontal/stacked wordmarks.
 */
type Variant = "horizontal" | "stacked" | "mark";

const ASSETS: Record<Variant, { src: string; w: number; h: number }> = {
  horizontal: { src: "/logo-horizontal.png", w: 570, h: 148 },
  stacked: { src: "/logo-stacked.png", w: 146, h: 143 },
  mark: { src: "/logo-mark.png", w: 132, h: 136 },
};

export function BrandLogo({
  variant = "horizontal",
  className,
  priority = false,
}: {
  variant?: Variant;
  className?: string;
  priority?: boolean;
}) {
  const { src, w, h } = ASSETS[variant];
  return (
    <Image
      src={src}
      width={w}
      height={h}
      alt="OrbitHR"
      priority={priority}
      className={cn("select-none", className)}
    />
  );
}
