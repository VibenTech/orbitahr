import { toast } from "sonner";

/** `onError` for a mutation: shows why the server refused, or `fallback` if it gave no reason. */
export function toastError(fallback = "That didn't work. Please try again.") {
  return (error: unknown) => {
    toast.error(error instanceof Error && error.message ? error.message : fallback);
  };
}
