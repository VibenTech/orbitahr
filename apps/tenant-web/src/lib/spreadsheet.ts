"use client";

/**
 * Generic spreadsheet download helper (CSV / Excel) built on SheetJS.
 * Entity-specific exporters (employees, 1:1 reports, …) build their row
 * objects and hand them here so the write/download path lives in one place.
 */
import * as XLSX from "xlsx";

/** Neutralize CSV formula execution payloads (=, +, -, @, tab, carriage return). */
export function sanitizeCellValue(val: unknown): unknown {
  if (typeof val === "string" && /^[=+\-@\t\r]/.test(val)) {
    return `'${val}`;
  }
  return val;
}

/**
 * Write an array of row objects to a downloadable .csv / .xlsx.
 * `headers` fixes column order (and lets an empty `rows` still emit a header
 * row for templates); omit it to infer columns from the first row.
 */
export function downloadSheet(
  rows: Record<string, unknown>[],
  filename: string,
  format: "csv" | "xlsx",
  options?: { sheetName?: string; headers?: string[] },
): void {
  const headers = options?.headers ?? (rows[0] ? Object.keys(rows[0]) : []);
  const sanitizedRows = rows.map((row) => {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(row)) {
      clean[key] = sanitizeCellValue(val);
    }
    return clean;
  });

  const worksheet =
    sanitizedRows.length === 0
      ? XLSX.utils.aoa_to_sheet([headers])
      : XLSX.utils.json_to_sheet(sanitizedRows, headers.length ? { header: headers } : undefined);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, options?.sheetName ?? "Sheet1");
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `${filename}-${stamp}.${format}`, {
    bookType: format === "xlsx" ? "xlsx" : "csv",
  });
}
