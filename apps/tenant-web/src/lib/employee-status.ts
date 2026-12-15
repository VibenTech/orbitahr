/** Terminated employees stay on record but are no longer pickable for new work. */
export function hasLeft(e: { status?: string | null }): boolean {
  return String(e.status ?? "").toUpperCase() === "TERMINATED";
}
