import Image from "next/image";
import { cn } from "@/lib/utils";

/** Approved OrbitaHR artwork, with an explicit override for dark brand panels. */
export function BrandLogo({
  variant = "horizontal",
  surface = "auto",
  className,
  priority = false,
}: {
  variant?: "horizontal" | "mark";
  surface?: "auto" | "light" | "dark";
  className?: string;
  priority?: boolean;
}) {
  if (variant === "mark") {
    return <Image src="/brand/orbithr-standalone-symbol-transparent-1024x1024.png" width={1024} height={1024} alt="OrbitaHR" priority={priority} className={cn("select-none object-contain", className)} />;
  }

  const light = "/brand/orbithr-primary-website-logo-2000x600.png";
  const dark = "/brand/orbithr-dark-mode-website-logo-2000x600.png";
  if (surface !== "auto") {
    return <Image src={surface === "dark" ? dark : light} width={2000} height={600} alt="OrbitaHR" priority={priority} className={cn("select-none object-contain", className)} />;
  }

  return (
    <>
      <Image src={light} width={2000} height={600} alt="OrbitaHR" priority={priority} className={cn("select-none object-contain", className, "block dark:hidden")} />
      <Image src={dark} width={2000} height={600} alt="OrbitaHR" priority={priority} className={cn("select-none object-contain", className, "hidden dark:block")} />
    </>
  );
}
