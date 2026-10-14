"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import * as AvatarPrimitive from "@radix-ui/react-avatar";
import { cva } from "class-variance-authority";

const avatarVariants = cva(
  "relative flex shrink-0 overflow-visible rounded-full ring-2 ring-card",
  {
    variants: {
      size: {
        xs: "h-6 w-6 text-[10px]",
        sm: "h-8 w-8 text-xs",
        default: "h-10 w-10 text-sm",
        md: "h-10 w-10 text-sm",
        lg: "h-12 w-12 text-base",
        xl: "h-16 w-16 text-xl",
      },
    },
    defaultVariants: { size: "default" },
  },
);

const GRADIENTS = [
  "from-blue-500 to-indigo-600",
  "from-emerald-500 to-teal-600",
  "from-amber-500 to-orange-600",
  "from-rose-500 to-pink-600",
  "from-violet-500 to-purple-600",
  "from-cyan-500 to-blue-600",
  "from-lime-500 to-green-600",
  "from-fuchsia-500 to-pink-600",
];

function hashIndex(str: string, mod: number) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h) % mod;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export interface OrbitaAvatarProps
  extends React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Root> {
  name: string;
  src?: string;
  size?: "xs" | "sm" | "default" | "md" | "lg" | "xl";
  status?: "online" | "away" | "busy" | "offline";
}

export const Avatar = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Root>,
  OrbitaAvatarProps
>(({ className, name, src, size = "default", status, ...props }, ref) => {
  const gradient = GRADIENTS[hashIndex(name, GRADIENTS.length)];
  return (
    <AvatarPrimitive.Root
      ref={ref}
      className={cn(avatarVariants({ size }), className)}
      {...props}
    >
      <span className="absolute inset-0 overflow-hidden rounded-full">
        {src ? (
          <AvatarPrimitive.Image src={src} alt={name} className="h-full w-full object-cover" />
        ) : null}
        <AvatarPrimitive.Fallback
          className={cn(
            "flex h-full w-full items-center justify-center font-semibold text-white bg-gradient-to-br",
            gradient,
          )}
        >
          {initials(name)}
        </AvatarPrimitive.Fallback>
      </span>
      {status && (
        <span
          className={cn(
            "absolute bottom-0 right-0 block rounded-full ring-2 ring-card",
            size === "xs" || size === "sm" ? "h-2 w-2" : "h-2.5 w-2.5",
            status === "online" && "bg-success",
            status === "away" && "bg-warning",
            status === "busy" && "bg-destructive",
            status === "offline" && "bg-muted-foreground",
          )}
        />
      )}
    </AvatarPrimitive.Root>
  );
});
Avatar.displayName = "Avatar";

export function AvatarGroup({
  names,
  max = 4,
  size = "sm",
  className,
}: {
  names: { name: string; src?: string }[];
  max?: number;
  size?: "xs" | "sm" | "default" | "md";
  className?: string;
}) {
  const shown = names.slice(0, max);
  const rest = names.length - max;
  return (
    <div className={cn("flex items-center -space-x-2", className)}>
      {shown.map((p, i) => (
        <Avatar key={i} name={p.name} src={p.src} size={size} className="ring-2 ring-card" />
      ))}
      {rest > 0 && (
        <div
          className={cn(
            "flex items-center justify-center rounded-full bg-secondary text-secondary-foreground font-semibold ring-2 ring-card",
            avatarVariants({ size }),
          )}
        >
          +{rest}
        </div>
      )}
    </div>
  );
}
