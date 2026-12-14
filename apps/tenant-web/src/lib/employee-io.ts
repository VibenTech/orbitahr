"use client";

import type { Employee } from "@/types";

/**
 * Employee import/export helpers.
 *
 * Uses SheetJS (`xlsx`) for both directions and both formats (CSV + Excel):
 *  - Export: turn the loaded employee rows into a downloadable .csv / .xlsx.
 *  - Import: parse an uploaded .csv / .xlsx into headers + row objects, which
 *    the import wizard then maps onto our canonical fields.
 *
 * The canonical field list (IMPORT_FIELDS) is the single source of truth for
 * what the backend's `POST /api/employees/import` understands — it mirrors the
 * `toEmployeeInput` mapping on tenant-api.
 */
import * as XLSX from "xlsx";
import { sanitizeCellValue } from "@/lib/spreadsheet";

export type ImportFieldType = "text" | "email" | "number" | "date" | "enum";

export interface ImportField {
  /** canonical key sent to the backend */
  key: string;
  label: string;
  required?: boolean;
  type: ImportFieldType;
  /** header aliases used for auto-matching a source column */
  aliases: string[];
  /** allowed values (for enum fields) — matching is case-insensitive */
  enumValues?: string[];
  example?: string;
}

/** Fields the importer can populate. Order drives the mapping-step UI. */
export const IMPORT_FIELDS: ImportField[] = [
  { key: "firstName", label: "First name", required: true, type: "text", aliases: ["first name", "firstname", "given name", "fname"], example: "Sarah" },
  { key: "lastName", label: "Last name", required: true, type: "text", aliases: ["last name", "lastname", "surname", "family name", "lname"], example: "Chen" },
  { key: "email", label: "Work email", required: true, type: "email", aliases: ["email", "work email", "e-mail", "email address"], example: "sarah.chen@acme.com" },
  { key: "jobTitle", label: "Job title", required: true, type: "text", aliases: ["job title", "title", "role", "position", "designation"], example: "Senior Engineer" },
  { key: "phone", label: "Phone", type: "text", aliases: ["phone", "mobile", "phone number", "contact"], example: "+1 415 555 0100" },
  { key: "department", label: "Department", type: "text", aliases: ["department", "dept", "team"], example: "Engineering" },
  { key: "employmentType", label: "Employment type", type: "enum", enumValues: ["FULL_TIME", "PART_TIME", "CONTRACT", "INTERN"], aliases: ["employment type", "type", "contract type"], example: "FULL_TIME" },
  { key: "status", label: "Status", type: "enum", enumValues: ["ONBOARDING", "ACTIVE", "ON_LEAVE", "NOTICE", "OFFBOARDING", "TERMINATED"], aliases: ["status", "employee status"], example: "ACTIVE" },
  { key: "location", label: "Location", type: "text", aliases: ["location", "office", "city", "site"], example: "San Francisco" },
  { key: "address", label: "Address", type: "text", aliases: ["address", "home address"], example: "742 Evergreen Terrace" },
  { key: "salary", label: "Annual salary", type: "number", aliases: ["salary", "annual salary", "compensation", "ctc", "pay"], example: "95000" },
  { key: "currency", label: "Currency", type: "text", aliases: ["currency", "currency code"], example: "USD" },
  { key: "startDate", label: "Start / hire date", type: "date", aliases: ["start date", "hire date", "joining date", "date of joining", "doj"], example: "2024-01-15" },
  { key: "dateOfBirth", label: "Date of birth", type: "date", aliases: ["date of birth", "dob", "birthday", "birth date"], example: "1990-06-01" },
  { key: "bankName", label: "Bank name", type: "text", aliases: ["bank name", "bank"], example: "Chase" },
  { key: "bankAccountNumber", label: "Bank account number", type: "text", aliases: ["bank account number", "account number", "account no", "iban"], example: "****4521" },
  { key: "emergencyContactName", label: "Emergency contact name", type: "text", aliases: ["emergency contact name", "emergency contact"], example: "Jane Doe" },
  { key: "emergencyContactPhone", label: "Emergency contact phone", type: "text", aliases: ["emergency contact phone", "emergency phone"], example: "+1 415 555 0111" },
  { key: "bio", label: "Bio", type: "text", aliases: ["bio", "about", "notes"], example: "Short bio" },
];

/** Columns produced on export — resolved from the flattened EmployeeRow shape. */
export const EXPORT_COLUMNS: { header: string; get: (e: Employee) => unknown }[] = [
  { header: "Employee #", get: (e: Employee) => e.employeeNumber ?? "" },
  { header: "First name", get: (e: Employee) => e.firstName ?? "" },
  { header: "Last name", get: (e: Employee) => e.lastName ?? "" },
  { header: "Email", get: (e: Employee) => e.email ?? "" },
  { header: "Phone", get: (e: Employee) => e.phone ?? "" },
  { header: "Job title", get: (e: Employee) => e.role ?? e.jobTitle ?? "" },
  { header: "Department", get: (e: Employee) => e.department ?? "" },
  { header: "Employment type", get: (e: Employee) => e.employmentType ?? "" },
  { header: "Status", get: (e: Employee) => e.status ?? "" },
  { header: "Location", get: (e: Employee) => e.location ?? "" },
  { header: "Manager", get: (e: Employee) => e.manager ?? "" },
  { header: "Start date", get: (e: Employee) => formatDateCell(e.hireDate ?? e.startDate) },
  { header: "Date of birth", get: (e: Employee) => formatDateCell(e.birthday) },
  { header: "Annual salary", get: (e: Employee) => e.salary ?? "" },
  { header: "Currency", get: (e: Employee) => e.currency ?? "" },
  { header: "Bank name", get: (e: Employee) => e.bankName ?? "" },
  { header: "Bank account number", get: (e: Employee) => e.bankAccountNumber ?? "" },
  { header: "Emergency contact", get: (e: Employee) => e.emergencyContactName ?? "" },
  { header: "Emergency phone", get: (e: Employee) => e.emergencyContactPhone ?? "" },
];

function formatDateCell(v: unknown): string {
  if (!v) return "";
  const d = new Date(v as string);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

/** Build a worksheet from employee rows and trigger a browser download. */
export function exportEmployees(
  rows: Employee[],
  format: "csv" | "xlsx",
  options?: { includeSensitive?: boolean },
): void {
  const sensitiveHeaders = new Set(["Annual salary", "Bank name", "Bank account number"]);
  const columns = options?.includeSensitive
    ? EXPORT_COLUMNS
    : EXPORT_COLUMNS.filter((c) => !sensitiveHeaders.has(c.header));

  const data = rows.map((e) => {
    const record: Record<string, unknown> = {};
    for (const col of columns) record[col.header] = sanitizeCellValue(col.get(e));
    return record;
  });
  const headers = columns.map((c) => c.header);
  // json_to_sheet drops headers when there are no data rows, so build a
  // header-only sheet explicitly for the template case.
  const worksheet =
    data.length === 0
      ? XLSX.utils.aoa_to_sheet([headers])
      : XLSX.utils.json_to_sheet(data, { header: headers });
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Employees");
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `employees-${stamp}.${format}`, {
    bookType: format === "xlsx" ? "xlsx" : "csv",
  });
}

export interface ParsedSheet {
  headers: string[];
  /** row objects keyed by header; values coerced to strings for display/mapping */
  rows: Record<string, string>[];
}

/** Calendar date of an Excel date cell. SheetJS places it at local midnight,
 *  give or take some seconds, so aim for midday before reading the day. */
function excelDateToIso(cell: Date): string {
  const d = new Date(cell.getTime() + 12 * 60 * 60 * 1000);
  return localDateToIso(d);
}

function localDateToIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Read a CSV/Excel File into headers + row objects (first sheet only). */
export async function parseSpreadsheet(file: File): Promise<ParsedSheet> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, {
    type: "array",
    // CSV text stays as typed: guessing types drops the "+" or leading zeros
    // from phone and bank numbers and turns dates into serial numbers.
    raw: true,
    cellDates: true,
  });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return { headers: [], rows: [] };
  const worksheet = workbook.Sheets[firstSheetName];

  // header:1 → array-of-arrays so we can read the true header row even when
  // some columns are blank; defval keeps column alignment stable.
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, { header: 1, defval: "", blankrows: false });
  if (matrix.length === 0) return { headers: [], rows: [] };

  const headers = (matrix[0] as unknown[]).map((h, i) => {
    const label = String(h ?? "").trim();
    return label || `Column ${i + 1}`;
  });

  const rows: Record<string, string>[] = [];
  for (let r = 1; r < matrix.length; r++) {
    const cells = matrix[r] as unknown[];
    const obj: Record<string, string> = {};
    let hasValue = false;
    headers.forEach((header, c) => {
      const cell = cells[c];
      const value =
        cell === null || cell === undefined ? "" : cell instanceof Date ? excelDateToIso(cell) : String(cell).trim();
      if (value) hasValue = true;
      obj[header] = value;
    });
    if (hasValue) rows.push(obj);
  }
  return { headers, rows };
}

/** Suggest a source column for each target field by fuzzy header matching. */
export function autoMap(headers: string[]): Record<string, string> {
  const normalized = headers.map((h) => ({ raw: h, norm: normalizeHeader(h) }));
  const mapping: Record<string, string> = {};
  const used = new Set<string>();

  for (const field of IMPORT_FIELDS) {
    const candidates = [field.key, field.label, ...field.aliases].map(normalizeHeader);
    // Exact normalized match first, then contains.
    let match = normalized.find((h) => !used.has(h.raw) && candidates.includes(h.norm));
    if (!match) {
      match = normalized.find(
        (h) => !used.has(h.raw) && candidates.some((c) => h.norm === c || h.norm.includes(c) || c.includes(h.norm)),
      );
    }
    if (match) {
      mapping[field.key] = match.raw;
      used.add(match.raw);
    }
  }
  return mapping;
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export interface RowValidation {
  errors: Record<string, string>; // fieldKey -> message
}

/** Validate a single mapped row against IMPORT_FIELDS. */
export function validateRow(mapped: Record<string, string>): RowValidation {
  const errors: Record<string, string> = {};
  for (const field of IMPORT_FIELDS) {
    const raw = (mapped[field.key] ?? "").trim();
    if (!raw) {
      if (field.required) errors[field.key] = `${field.label} is required`;
      continue;
    }
    if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
      errors[field.key] = "Invalid email";
    } else if (field.type === "number" && Number.isNaN(Number(raw.replace(/[,$\s]/g, "")))) {
      errors[field.key] = "Must be a number";
    } else if (field.type === "date" && Number.isNaN(new Date(raw).getTime())) {
      errors[field.key] = "Invalid date";
    } else if (field.type === "enum" && field.enumValues) {
      const up = raw.toUpperCase().replace(/[\s-]/g, "_");
      if (!field.enumValues.includes(up)) {
        errors[field.key] = `Must be one of: ${field.enumValues.join(", ")}`;
      }
    }
  }
  return { errors };
}

/** Coerce a validated raw value into the shape the backend expects. */
export function coerceValue(field: ImportField, raw: string): unknown {
  const v = raw.trim();
  if (!v) return undefined;
  if (field.type === "number") return Number(v.replace(/[,$\s]/g, ""));
  if (field.type === "date") {
    // "01/15/2024" parses as local midnight, which is the day before in UTC for
    // anyone east of Greenwich — keep the calendar date that was typed.
    const iso = /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : localDateToIso(new Date(v));
    return new Date(iso).toISOString();
  }
  if (field.type === "enum") return v.toUpperCase().replace(/[\s-]/g, "_");
  return v;
}
