import { toast } from "sonner";

/**
 * Shows an error toast with a short heading and optional server/caught message as description.
 * When `id` is set (e.g. permission refresh), repeated calls update the same toast instead of stacking.
 */
export function toastErrorWithCause(title: string, error?: unknown, id?: string): void {
  const description =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "Please try again. If this keeps happening, contact your administrator.";
  toast.error(title, id ? { description, id } : { description });
}
