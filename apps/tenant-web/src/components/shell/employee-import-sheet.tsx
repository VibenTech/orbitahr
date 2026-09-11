"use client";

/**
 * Employee Import wizard — a 4-step flow rendered in the shared OrbitaSheet:
 *   1. Upload    — pick a .csv / .xlsx file; parsed to headers + rows.
 *   2. Map       — map each source column onto our canonical fields (auto-matched).
 *   3. Preview   — validate mapped rows, flag errors, choose import options.
 *   4. Result    — POST to /api/employees/import and show the per-row report.
 *
 * Opened imperatively via `openEmployeeImport()`; mounted once by the dashboard
 * layout. Kept separate from the generic ModalHost because import needs file
 * parsing and dynamic, data-driven column mapping the static form can't express.
 */
import * as React from "react";
import { create } from "zustand";
import {
  OrbitaSheet,
  OrbitaSheetContent,
  OrbitaSheetHeader,
  OrbitaSheetBody,
  OrbitaSheetFooter,
} from "@/components/ui/orbita-sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  Upload,
  FileSpreadsheet,
  Download,
  Check,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  X,
} from "lucide-react";
import {
  IMPORT_FIELDS,
  parseSpreadsheet,
  autoMap,
  validateRow,
  coerceValue,
  exportEmployees,
  type ParsedSheet,
} from "@/lib/employee-io";
import { employeesApi, type ImportReport } from "@/lib/api";

const SKIP = "__skip__";

type ImportStore = { open: boolean; openImport: () => void; close: () => void };
export const useImportStore = create<ImportStore>((set) => ({
  open: false,
  openImport: () => set({ open: true }),
  close: () => set({ open: false }),
}));

export function openEmployeeImport() {
  useImportStore.getState().openImport();
}

const STEPS = ["Upload", "Map columns", "Preview", "Result"];

/** Must match the server-side cap in employeeController.import. */
const MAX_IMPORT_ROWS = 2000;

export function EmployeeImportSheet() {
  const { open, close } = useImportStore();
  const [step, setStep] = React.useState(0);
  const [fileName, setFileName] = React.useState("");
  const [parsed, setParsed] = React.useState<ParsedSheet | null>(null);
  const [mapping, setMapping] = React.useState<Record<string, string>>({});
  const [updateExisting, setUpdateExisting] = React.useState(false);
  const [skipInvalid, setSkipInvalid] = React.useState(true);
  const [importing, setImporting] = React.useState(false);
  const [report, setReport] = React.useState<ImportReport | null>(null);
  const [parseError, setParseError] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);

  const reset = React.useCallback(() => {
    setStep(0);
    setFileName("");
    setParsed(null);
    setMapping({});
    setUpdateExisting(false);
    setSkipInvalid(true);
    setImporting(false);
    setReport(null);
    setParseError("");
  }, []);

  // Reset whenever the sheet is (re)opened.
  React.useEffect(() => {
    if (open) reset();
  }, [open, reset]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setParseError("");
    setFileName(file.name);
    try {
      const result = await parseSpreadsheet(file);
      if (result.rows.length === 0) {
        setParseError("No data rows found in that file. Check it has a header row and at least one record.");
        setParsed(null);
        return;
      }
      // The API rejects anything over MAX_IMPORT_ROWS. Say so now, rather than
      // letting the user map columns and review a preview for a file that was
      // always going to be refused at submit.
      if (result.rows.length > MAX_IMPORT_ROWS) {
        setParseError(
          `That file has ${result.rows.length.toLocaleString()} rows — the limit is ${MAX_IMPORT_ROWS.toLocaleString()} per import. Split it into smaller files and import them one at a time.`,
        );
        setParsed(null);
        return;
      }
      setParsed(result);
      setMapping(autoMap(result.headers));
      setStep(1);
    } catch {
      setParseError("Could not read that file. Supported formats: .csv, .xlsx, .xls");
      setParsed(null);
    }
  };

  // ─── Derived: mapped + validated rows ───────────────────────
  const mappedRows = React.useMemo(() => {
    if (!parsed) return [];
    return parsed.rows.map((row) => {
      const values: Record<string, string> = {};
      for (const field of IMPORT_FIELDS) {
        const src = mapping[field.key];
        values[field.key] = src && src !== SKIP ? (row[src] ?? "") : "";
      }
      const { errors } = validateRow(values);
      return { values, errors, valid: Object.keys(errors).length === 0 };
    });
  }, [parsed, mapping]);

  const validCount = mappedRows.filter((r) => r.valid).length;
  const invalidCount = mappedRows.length - validCount;
  /** Rows that will actually be sent, given the "skip invalid rows" toggle. */
  const sendCount = skipInvalid ? validCount : mappedRows.length;

  const requiredUnmapped = IMPORT_FIELDS.filter(
    (f) => f.required && (!mapping[f.key] || mapping[f.key] === SKIP),
  );

  const handleImport = async () => {
    const toSend = (skipInvalid ? mappedRows.filter((r) => r.valid) : mappedRows).map((r) => {
      const payload: Record<string, unknown> = {};
      for (const field of IMPORT_FIELDS) {
        const raw = r.values[field.key];
        const coerced = coerceValue(field, raw);
        if (coerced !== undefined) payload[field.key] = coerced;
      }
      return payload;
    });

    if (toSend.length === 0) {
      toast.error("No rows to import.");
      return;
    }

    setImporting(true);
    try {
      const res = await employeesApi.import(toSend, updateExisting);
      if (!res.success || !res.data) throw new Error(res.message ?? "Import failed");
      setReport(res.data);
      setStep(3);
      // Refresh every view bound to the employees query.
      window.__orbitaQueryClient?.invalidateQueries({ queryKey: ["employees"] });
      const { created, updated, failed } = res.data;
      if (failed === 0) toast.success(`Imported ${created + updated} employee${created + updated === 1 ? "" : "s"}.`);
      else toast.warning(`Imported with ${failed} failed row${failed === 1 ? "" : "s"}.`);
    } catch (e) {
      toast.error((e instanceof Error ? e.message : undefined) ?? "Import failed");
    } finally {
      setImporting(false);
    }
  };

  const downloadTemplate = () => {
    // An empty export is a header-only workbook — the exact columns the importer
    // auto-maps, so a filled-in template round-trips cleanly back through import.
    exportEmployees([], "xlsx");
    toast.success("Template downloaded — fill it in and upload.");
  };

  return (
    <OrbitaSheet open={open} onOpenChange={(v) => !v && close()}>
      <OrbitaSheetContent side="right" size="xl" className="flex flex-col">
        <OrbitaSheetHeader
          title="Import Employees"
          description="Bring employees in from a CSV or Excel file exported from any HR system."
          icon={<Upload className="h-5 w-5" />}
        />

        <OrbitaSheetBody>
          {/* Stepper */}
          <div className="mb-6 flex items-center gap-2">
            {STEPS.map((label, i) => (
              <React.Fragment key={label}>
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold transition-colors",
                      i < step && "bg-primary text-primary-foreground",
                      i === step && "bg-primary text-primary-foreground ring-4 ring-primary/15",
                      i > step && "bg-muted text-muted-foreground",
                    )}
                  >
                    {i < step ? <Check className="h-3.5 w-3.5" /> : i + 1}
                  </span>
                  <span className={cn("text-[12px] font-medium", i === step ? "text-foreground" : "text-muted-foreground")}>
                    {label}
                  </span>
                </div>
                {i < STEPS.length - 1 && <div className={cn("h-0.5 flex-1 rounded-full", i < step ? "bg-primary" : "bg-border")} />}
              </React.Fragment>
            ))}
          </div>

          {step === 0 && (
            <UploadStep
              fileName={fileName}
              parseError={parseError}
              inputRef={inputRef}
              onFile={handleFile}
              onDownloadTemplate={downloadTemplate}
            />
          )}

          {step === 1 && parsed && (
            <MapStep parsed={parsed} mapping={mapping} onChange={setMapping} requiredUnmapped={requiredUnmapped} />
          )}

          {step === 2 && parsed && (
            <PreviewStep
              mappedRows={mappedRows}
              validCount={validCount}
              invalidCount={invalidCount}
              updateExisting={updateExisting}
              setUpdateExisting={setUpdateExisting}
              skipInvalid={skipInvalid}
              setSkipInvalid={setSkipInvalid}
            />
          )}

          {step === 3 && report && <ResultStep report={report} />}
        </OrbitaSheetBody>

        <OrbitaSheetFooter>
          {step === 3 ? (
            <>
              <div className="flex-1" />
              <Button onClick={close}>Done</Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={close} disabled={importing}>
                Cancel
              </Button>
              <div className="flex-1" />
              {step > 0 && (
                <Button variant="outline" onClick={() => setStep((s) => s - 1)} disabled={importing} className="gap-1.5">
                  <ChevronLeft className="h-4 w-4" /> Back
                </Button>
              )}
              {step === 1 && (
                <Button
                  onClick={() => setStep(2)}
                  disabled={requiredUnmapped.length > 0}
                  className="gap-1.5"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </Button>
              )}
              {step === 2 && (
                <div className="flex items-center gap-3">
                  {/* The API imports rows sequentially and returns one report at
                      the end, so there is no true per-row progress to show —
                      set the expectation instead of implying a stalled button. */}
                  {importing && sendCount > 50 && (
                    <span className="text-[12px] text-muted-foreground">
                      Importing {sendCount.toLocaleString()} rows — this can take a minute…
                    </span>
                  )}
                  <Button onClick={handleImport} disabled={importing || sendCount === 0} className="gap-1.5">
                    {importing && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current" />}
                    {importing ? "Importing…" : `Import ${sendCount} row${sendCount === 1 ? "" : "s"}`}
                  </Button>
                </div>
              )}
            </>
          )}
        </OrbitaSheetFooter>
      </OrbitaSheetContent>
    </OrbitaSheet>
  );
}

/* ─────────────────────────── Steps ─────────────────────────── */

function UploadStep({
  fileName,
  parseError,
  inputRef,
  onFile,
  onDownloadTemplate,
}: {
  fileName: string;
  parseError: string;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onFile: (f: File | undefined) => void;
  onDownloadTemplate: () => void;
}) {
  const [dragging, setDragging] = React.useState(false);
  return (
    <div>
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          onFile(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-10 text-center transition-colors",
          dragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 hover:bg-muted/40",
        )}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <FileSpreadsheet className="h-6 w-6" />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">
            {fileName ? fileName : "Click to upload or drag a file here"}
          </p>
          <p className="mt-1 text-[12px] text-muted-foreground">CSV or Excel (.csv, .xlsx, .xls) · up to 2000 rows</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="hidden"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
      </div>

      {parseError && (
        <div className="mt-3 flex items-start gap-2 rounded-lg bg-destructive/10 p-3 text-[13px] text-destructive">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{parseError}</span>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3">
        <div>
          <p className="text-[13px] font-medium text-foreground">Not sure about the format?</p>
          <p className="text-[12px] text-muted-foreground">Download a template with the expected columns.</p>
        </div>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={onDownloadTemplate}>
          <Download className="h-4 w-4" /> Template
        </Button>
      </div>
    </div>
  );
}

function MapStep({
  parsed,
  mapping,
  onChange,
  requiredUnmapped,
}: {
  parsed: ParsedSheet;
  mapping: Record<string, string>;
  onChange: (m: Record<string, string>) => void;
  requiredUnmapped: typeof IMPORT_FIELDS;
}) {
  const sampleFor = (header: string) => {
    for (const row of parsed.rows) {
      if (row[header]) return row[header];
    }
    return "";
  };

  return (
    <div>
      <p className="mb-4 text-[13px] text-muted-foreground">
        Match your file's columns to OrbitaHR fields. We&apos;ve auto-matched what we could — review the required
        <span className="text-destructive"> *</span> fields below.
      </p>
      <div className="space-y-2.5">
        {IMPORT_FIELDS.map((field) => {
          const selected = mapping[field.key] ?? "";
          const sample = selected && selected !== SKIP ? sampleFor(selected) : "";
          const isRequiredMissing = field.required && (!selected || selected === SKIP);
          return (
            <div
              key={field.key}
              className="grid grid-cols-1 items-center gap-2 rounded-lg border border-border p-3 sm:grid-cols-[1fr_auto_1fr]"
            >
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium text-foreground">
                  {field.label}
                  {field.required && <span className="text-destructive"> *</span>}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {field.example ? `e.g. ${field.example}` : field.type}
                </p>
              </div>
              <ChevronRight className="hidden h-4 w-4 text-muted-foreground sm:block" />
              <div className="min-w-0">
                <select
                  value={selected || SKIP}
                  onChange={(e) => onChange({ ...mapping, [field.key]: e.target.value })}
                  className={cn(
                    "h-9 w-full rounded-md border bg-background px-2 text-[13px] outline-none focus:ring-2 focus:ring-ring",
                    isRequiredMissing ? "border-destructive/60" : "border-input",
                  )}
                >
                  <option value={SKIP}>— Skip this field —</option>
                  {parsed.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
                {sample && (
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">
                    Sample: <span className="text-foreground">{sample}</span>
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {requiredUnmapped.length > 0 && (
        <div className="mt-4 flex items-start gap-2 rounded-lg bg-warning/10 p-3 text-[13px] text-[oklch(0.42_0.08_75)] dark:text-warning">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Map these required fields to continue: {requiredUnmapped.map((f) => f.label).join(", ")}</span>
        </div>
      )}
    </div>
  );
}

type MappedRow = { values: Record<string, string>; errors: Record<string, string>; valid: boolean };

function PreviewStep({
  mappedRows,
  validCount,
  invalidCount,
  updateExisting,
  setUpdateExisting,
  skipInvalid,
  setSkipInvalid,
}: {
  mappedRows: MappedRow[];
  validCount: number;
  invalidCount: number;
  updateExisting: boolean;
  setUpdateExisting: (v: boolean) => void;
  skipInvalid: boolean;
  setSkipInvalid: (v: boolean) => void;
}) {
  const preview = mappedRows.slice(0, 50);
  const cols = IMPORT_FIELDS.slice(0, 6); // keep the preview table readable

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-3">
        <Badge variant="success" className="gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5" /> {validCount} valid
        </Badge>
        {invalidCount > 0 && (
          <Badge variant="destructive" className="gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5" /> {invalidCount} with issues
          </Badge>
        )}
      </div>

      <div className="mb-4 space-y-2">
        <label className="flex items-center justify-between rounded-lg border border-border p-3">
          <div>
            <p className="text-[13px] font-medium text-foreground">Update existing employees</p>
            <p className="text-[12px] text-muted-foreground">Match by email — update instead of skipping duplicates.</p>
          </div>
          <Switch checked={updateExisting} onCheckedChange={setUpdateExisting} />
        </label>
        <label className="flex items-center justify-between rounded-lg border border-border p-3">
          <div>
            <p className="text-[13px] font-medium text-foreground">Skip invalid rows</p>
            <p className="text-[12px] text-muted-foreground">Import only valid rows; leave flagged ones out.</p>
          </div>
          <Switch checked={skipInvalid} onCheckedChange={setSkipInvalid} />
        </label>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-[12px]">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-left">
              <th className="px-2 py-2 font-medium text-muted-foreground">#</th>
              {cols.map((c) => (
                <th key={c.key} className="whitespace-nowrap px-2 py-2 font-medium text-muted-foreground">
                  {c.label}
                </th>
              ))}
              <th className="px-2 py-2 font-medium text-muted-foreground">Issues</th>
            </tr>
          </thead>
          <tbody>
            {preview.map((row, i) => (
              <tr key={i} className={cn("border-b border-border/60 last:border-0", !row.valid && "bg-destructive/5")}>
                <td className="px-2 py-1.5 text-muted-foreground tabular-nums">{i + 2}</td>
                {cols.map((c) => (
                  <td
                    key={c.key}
                    className={cn(
                      "max-w-[160px] truncate px-2 py-1.5",
                      row.errors[c.key] ? "text-destructive" : "text-foreground",
                    )}
                    title={row.values[c.key]}
                  >
                    {row.values[c.key] || <span className="text-muted-foreground">—</span>}
                  </td>
                ))}
                <td className="px-2 py-1.5">
                  {row.valid ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                  ) : (
                    <span className="text-[11px] text-destructive">{Object.values(row.errors)[0]}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {mappedRows.length > preview.length && (
        <p className="mt-2 text-[12px] text-muted-foreground">Showing first {preview.length} of {mappedRows.length} rows.</p>
      )}
    </div>
  );
}

function ResultStep({ report }: { report: ImportReport }) {
  const stats = [
    { label: "Created", value: report.created, tone: "text-success" },
    { label: "Updated", value: report.updated, tone: "text-info" },
    { label: "Skipped", value: report.skipped, tone: "text-muted-foreground" },
    { label: "Failed", value: report.failed, tone: "text-destructive" },
  ];
  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-lg border border-border p-4 text-center">
            <p className={cn("text-2xl font-semibold tabular-nums", s.tone)}>{s.value}</p>
            <p className="mt-1 text-[12px] text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      {report.errors.length > 0 && (
        <div className="mt-5">
          <p className="mb-2 flex items-center gap-1.5 text-[13px] font-medium text-foreground">
            <X className="h-4 w-4 text-destructive" /> Failed rows
          </p>
          <div className="max-h-64 space-y-1.5 overflow-y-auto rounded-lg border border-border p-2 scrollbar-thin">
            {report.errors.map((err, i) => (
              <div key={i} className="flex items-start gap-2 rounded-md bg-destructive/5 px-2 py-1.5 text-[12px]">
                <span className="shrink-0 font-medium text-muted-foreground">Row {err.row}</span>
                <span className="text-foreground">
                  {err.email ? <span className="text-muted-foreground">{err.email} — </span> : null}
                  {err.message}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {report.failed === 0 && (
        <div className="mt-5 flex items-center gap-2 rounded-lg bg-success/10 p-3 text-[13px] text-success">
          <CheckCircle2 className="h-4 w-4" /> All rows imported successfully.
        </div>
      )}
    </div>
  );
}
