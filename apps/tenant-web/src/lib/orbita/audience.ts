/** Display name for an announcement or survey audience; departments are stored by name. */
export function audienceLabel(audience?: string | null): string {
  const value = audience?.toLowerCase();
  if (!value || value === "all") return "Everyone";
  if (value === "managers") return "Managers only";
  if (value === "eng") return "Engineering";
  return audience!;
}
