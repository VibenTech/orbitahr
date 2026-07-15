// Route-level 404. Rendered for unmatched URLs and any `notFound()` call.
import { Compass, Home } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
        <Compass className="h-6 w-6 text-muted-foreground" />
      </div>
      <div className="space-y-1">
        <p className="text-3xl font-bold tracking-tight text-foreground">404</p>
        <h2 className="text-lg font-semibold text-foreground">Page not found</h2>
        <p className="max-w-md text-sm text-muted-foreground">
          The page you&apos;re looking for doesn&apos;t exist or may have moved.
        </p>
      </div>
      <Button asChild className="gap-1.5">
        <a href="/">
          <Home className="h-4 w-4" /> Back to dashboard
        </a>
      </Button>
    </div>
  );
}
