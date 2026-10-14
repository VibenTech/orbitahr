import type { FieldDef } from "@/components/shared/form-field";
import { parseDateOnly } from "@/lib/date-only";

function isPresent(value: unknown): value is string | Date {
  return typeof value === "string" ? value.length > 0 : value instanceof Date;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function getDateBounds(
  field: FieldDef,
  values: Record<string, unknown>,
  today: Date = new Date(),
): { min?: Date; max?: Date } {
  let min: Date | undefined;
  let max: Date | undefined;

  if (field.dateMin) {
    const dependency = values[field.dateMin.field];
    if (isPresent(dependency)) {
      const parsed = parseDateOnly(dependency);
      if (parsed) min = field.dateMin.inclusive === false ? addDays(parsed, 1) : parsed;
    }
  }

  if (field.dateMax === "today") {
    max = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  }

  return { min, max };
}

/** Pure form validator for declarative date constraints on FieldDef. */
export function validateDateConstraints(
  fields: FieldDef[],
  values: Record<string, unknown>,
  today: Date = new Date(),
): Record<string, string> {
  const errors: Record<string, string> = {};

  for (const field of fields) {
    if (field.type !== "date") continue;
    const raw = values[field.name];
    if (!isPresent(raw)) continue;
    const value = parseDateOnly(raw);
    if (!value) continue;

    const { min, max } = getDateBounds(field, values, today);
    if (max && value > max) {
      errors[field.name] = field.dateMax === "today"
        ? `${field.label} cannot be in the future`
        : `${field.label} is after the latest allowed date`;
      continue;
    }
    if (min && value < min && field.dateMin) {
      errors[field.name] = field.dateMin.inclusive === false
        ? `${field.label} must be after ${field.dateMin.label}`
        : `${field.label} must be on or after ${field.dateMin.label}`;
    }
  }

  return errors;
}
