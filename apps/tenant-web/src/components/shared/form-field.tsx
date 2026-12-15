"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { CalendarIcon, ChevronDown, Check, Camera, ImageIcon, FileUp, FileText, X } from "lucide-react";
import { PasswordInput } from "@/components/shared/password-input";
import { parseDateOnly, toDateOnlyString, formatDateOnly } from "@/lib/date-only";
import { getDateBounds } from "@/lib/form-date-validation";

export type FieldDef = {
  name: string;
  label: string;
  type?:
    | "text"
    | "email"
    | "password"
    | "number"
    | "tel"
    | "url"
    | "textarea"
    | "select"
    | "multiselect"
    | "date"
    | "time"
    | "daterange"
    | "toggle"
    | "checkbox"
    | "tags"
    | "avatar"
    | "file"
    | "computed";
  placeholder?: string;
  options?: { label: string; value: string }[];
  /** For "file" fields: MinIO upload category (default "documents") and accepted MIME types. */
  uploadCategory?: "documents" | "resumes";
  accept?: string;
  /** For "select" fields: load `options` live from the backend instead of the static list above. */
  optionsSource?: "departments" | "audiences" | "positions" | "managers" | "currencies" | "employees" | "colleagues" | "meetingPartners" | "benefits" | "expenseCategories" | "leaveTypes" | "leaveTypesEncashable" | "schedules" | "roles" | "performanceCycles" | "performanceTemplates" | "countries" | "cities" | "jobs" | "documentFolders" | "salaryStructures" | "taxSchemes";
  /** When editing: the record's key to read, if the API returns this field in a friendlier form under another name. */
  loadFrom?: string;
  required?: boolean;
  default?: unknown;
  helper?: string;
  /** Marks fields containing sensitive data (e.g. compensation) for RBAC-aware rendering */
  sensitive?: boolean;
  /** Picks someone other than the signed-in user: hidden when they can only act for themselves (`own` scope). */
  forOthers?: boolean;
  /** Library/admin choice on a self-service form: hidden without the module's `edit` right. */
  managersOnly?: boolean;
  /** An amount in the workspace's base currency: its code is added to the label. */
  inBaseCurrency?: boolean;
  /**
   * RBAC field-catalog id (from lib/orbita/rbac.ts MODULES[module].fields) this
   * form field corresponds to, when it differs from `name` — e.g. the
   * "basicSalary" form field maps to the employee module's "salary" catalog
   * field. Defaults to `name` when unset. Used by ModalHost to hide fields the
   * signed-in user's role has excluded for the action's module.
   */
  catalogField?: string;
  /** Fixed once saved: asked for when creating, left out of the edit form. */
  createOnly?: boolean;
  colSpan?: 1 | 2;
  min?: number;
  max?: number;
  /** For date fields: lower bound derived from another field. */
  dateMin?: { field: string; label: string; inclusive?: boolean };
  /** For date fields: upper calendar bound. */
  dateMax?: "today";
  rows?: number;
  /** For "computed" fields: name of the field this one derives its value from */
  computeFrom?: string;
  /** For "computed" fields: turns the dependency's value into this field's value */
  compute?: (dependencyValue: unknown) => unknown;
};

export function FormField({
  field,
  value,
  onChange,
  error,
  allValues,
}: {
  field: FieldDef;
  value: unknown;
  onChange: (v: unknown) => void;
  error?: string;
  /** Full form values — only needed by fields that derive from another field (e.g. "computed") */
  allValues?: Record<string, unknown>;
}) {
  const colSpan = field.colSpan === 2 ? "sm:col-span-2" : "";
  const labelId = `field-${field.name}`;

  return (
    <div className={cn("flex flex-col gap-1.5", colSpan)}>
      <div className="flex items-center justify-between">
        <Label htmlFor={labelId} className="text-[13px] font-medium text-foreground">
          {field.label}
          {field.required && <span className="ml-0.5 text-destructive">*</span>}
        </Label>
        {field.helper && !error && (
          <span className="text-[11px] text-muted-foreground">{field.helper}</span>
        )}
      </div>

      {renderControl(field, value, onChange, labelId, allValues, !!error)}

      {error && (
        <p className="text-[11px] font-medium text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

const invalidRing = "border-destructive focus-visible:ring-destructive/40";

/** Date picker that closes once a day is chosen: left open, it covers the fields below on a phone. */
function DateField({
  id,
  value,
  onChange,
  placeholder,
  invalid,
  min,
  max,
}: {
  id?: string;
  value?: string;
  onChange: (v: unknown) => void;
  placeholder?: string;
  invalid?: boolean;
  min?: Date;
  max?: Date;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          id={id}
          aria-invalid={invalid}
          className={cn(
            "w-full justify-start text-left font-normal",
            !value && "text-muted-foreground",
            invalid && invalidRing,
          )}
        >
          <CalendarIcon className="h-4 w-4 text-muted-foreground" />
          {value ? formatDateOnly(value) : placeholder ?? "Pick a date"}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          captionLayout="dropdown"
          startMonth={new Date(1950, 0)}
          endMonth={new Date(new Date().getFullYear() + 10, 11)}
          // Date-only: parse/emit the calendar day with no timezone shift,
          // so "picked the 10th" saves and reloads as the 10th everywhere.
          selected={parseDateOnly(value)}
          onSelect={(d) => {
            onChange(toDateOnlyString(d));
            setOpen(false);
          }}
          disabled={(day) => (min ? day < min : false) || (max ? day > max : false)}
          initialFocus
        />
      </PopoverContent>
    </Popover>
  );
}

function renderControl(
  field: FieldDef,
  value: unknown,
  onChange: (v: unknown) => void,
  id: string,
  allValues?: Record<string, unknown>,
  invalid?: boolean,
) {
  switch (field.type) {
    case "computed":
      return (
        <ComputedField field={field} allValues={allValues ?? {}} onChange={onChange} id={id} />
      );
    case "avatar":
      return <AvatarUploadField value={typeof value === "string" ? value : ""} onChange={onChange} id={id} />;
    case "file":
      return (
        <FileUploadField
          value={typeof value === "string" ? value : ""}
          onChange={onChange}
          id={id}
          category={field.uploadCategory ?? "documents"}
          accept={field.accept}
        />
      );
    case "textarea":
      return (
        <Textarea
          id={id}
          value={typeof value === "string" || typeof value === "number" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
          rows={field.rows ?? 3}
          className={cn("resize-none", invalid && invalidRing)}
          aria-invalid={invalid}
        />
      );
    case "select":
      return (
        <Select value={typeof value === "string" ? value : ""} onValueChange={onChange}>
          <SelectTrigger id={id} className={cn("w-full", invalid && invalidRing)} aria-invalid={invalid}>
            <SelectValue placeholder={field.placeholder ?? "Select..."} />
          </SelectTrigger>
          <SelectContent>
            {field.options?.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    case "date": {
      const { min, max } = getDateBounds(field, allValues ?? {});
      return (
        <DateField
          id={id}
          value={typeof value === "string" ? value : undefined}
          onChange={onChange}
          placeholder={field.placeholder}
          invalid={invalid}
          min={min}
          max={max}
        />
      );
    }
    case "toggle":
      return (
        <div className="flex h-9 items-center gap-2">
          <Switch checked={!!value} onCheckedChange={onChange} id={id} />
          <span className="text-[13px] text-muted-foreground">
            {value ? "Enabled" : "Disabled"}
          </span>
        </div>
      );
    case "checkbox":
      return (
        <div className="flex h-9 items-center gap-2">
          <Checkbox
            id={id}
            checked={!!value}
            onCheckedChange={(v) => onChange(!!v)}
          />
          <span className="text-[13px] text-muted-foreground">
            {field.placeholder}
          </span>
        </div>
      );
    case "password":
      return (
        <PasswordInput
          id={id}
          value={typeof value === "string" || typeof value === "number" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
          autoComplete="new-password"
          className={cn(invalid && invalidRing)}
          aria-invalid={invalid}
        />
      );
    case "tags":
      return <TagInput value={Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []} onChange={onChange} placeholder={field.placeholder} id={id} />;
    case "multiselect":
      return <MultiSelectField field={field} value={Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []} onChange={onChange} id={id} />;
    default:
      return (
        <Input
          id={id}
          type={field.type ?? "text"}
          value={typeof value === "string" || typeof value === "number" ? value : ""}
          onChange={(e) =>
            onChange(field.type === "number" && e.target.value !== "" ? Number(e.target.value) : e.target.value)
          }
          placeholder={field.placeholder}
          min={field.min}
          max={field.max}
          className={cn(invalid && invalidRing)}
          aria-invalid={invalid}
        />
      );
  }
}

function ComputedField({
  field,
  allValues,
  onChange,
  id,
}: {
  field: FieldDef;
  allValues: Record<string, unknown>;
  onChange: (v: unknown) => void;
  id: string;
}) {
  const dependencyValue = field.computeFrom ? allValues[field.computeFrom] : undefined;
  const computed = field.compute ? field.compute(dependencyValue) : dependencyValue;

  React.useEffect(() => {
    onChange(computed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed]);

  return (
    <div
      id={id}
      className="flex h-9 items-center rounded-md border border-input bg-muted/40 px-3 text-sm text-muted-foreground"
    >
      {computed === undefined || computed === null || Number.isNaN(computed)
        ? "—"
        : typeof computed === "number"
          ? computed.toLocaleString()
          : String(computed)}
    </div>
  );
}

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

function AvatarUploadField({
  value,
  onChange,
  id,
}: {
  value: string | undefined;
  onChange: (v: string) => void;
  id: string;
}) {
  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setError("Image must be under 5 MB");
      return;
    }
    setError(null);
    setUploading(true);
    try {
      const { uploadsApi } = await import("@/lib/api/uploads");
      const res = await uploadsApi.upload(file, "avatars");
      if (!res.success || !res.data?.url) {
        throw new Error(res.message || "Upload failed");
      }
      onChange(res.data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex items-center gap-4">
      <button
        type="button"
        id={id}
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        className="group relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-input bg-muted disabled:opacity-70"
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={value}
            alt="Avatar preview"
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        ) : (
          <ImageIcon className="h-5 w-5 text-muted-foreground" />
        )}
        <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-white opacity-0 transition-opacity group-hover:opacity-100">
          {uploading ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current/30 border-t-current" />
          ) : (
            <Camera className="h-4 w-4" />
          )}
        </span>
      </button>
      <div className="flex flex-col gap-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? "Uploading…" : value ? "Change photo" : "Upload photo"}
        </Button>
        <span className="text-[11px] text-muted-foreground">PNG or JPG, up to 5 MB</span>
        {error && <span className="text-[11px] font-medium text-destructive">{error}</span>}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFile}
      />
    </div>
  );
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;

function formatFileSize(bytes: number): string {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let val = bytes;
  let i = 0;
  while (val >= 1024 && i < units.length - 1) {
    val /= 1024;
    i++;
  }
  return `${val.toFixed(val >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}

/**
 * A "file" field's value is just the uploaded MinIO objectKey (string) —
 * everything else (size, mime type) is re-derived server-side from storage
 * when the record is created, so the client payload stays a single field.
 */
function FileUploadField({
  value,
  onChange,
  id,
  category,
  accept,
}: {
  value: string | undefined;
  onChange: (v: string) => void;
  id: string;
  category: "documents" | "resumes";
  accept?: string;
}) {
  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [uploaded, setUploaded] = React.useState<{ name: string; size: number } | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setError("File must be under 10 MB");
      return;
    }
    setError(null);
    setUploading(true);
    try {
      const { uploadsApi } = await import("@/lib/api/uploads");
      const res = await uploadsApi.upload(file, category);
      if (!res.success || !res.data?.objectKey) {
        throw new Error(res.message || "Upload failed");
      }
      setUploaded({ name: file.name, size: file.size });
      onChange(res.data.objectKey);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  if (value) {
    return (
      <div id={id} className="flex items-center gap-3 rounded-lg border border-input bg-card px-3 py-2">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15">
          <FileText className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-foreground" title={uploaded?.name ?? value}>
            {uploaded?.name ?? "Attached file"}
          </p>
          {uploaded && <p className="text-[11px] text-muted-foreground">{formatFileSize(uploaded.size)}</p>}
        </div>
        <Button type="button" variant="ghost" size="icon-sm" onClick={() => inputRef.current?.click()} disabled={uploading} aria-label="Replace file">
          {uploading ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current" /> : <FileUp className="h-4 w-4" />}
        </Button>
        <Button type="button" variant="ghost" size="icon-sm" onClick={() => { setUploaded(null); onChange(""); }} aria-label="Remove file">
          <X className="h-4 w-4" />
        </Button>
        <input ref={inputRef} type="file" accept={accept} className="hidden" onChange={handleFile} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        id={id}
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        className="flex h-24 w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-input bg-muted/20 text-muted-foreground transition-colors hover:border-primary/40 hover:bg-muted/40 disabled:opacity-70"
      >
        {uploading ? (
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
        ) : (
          <FileUp className="h-5 w-5" />
        )}
        <span className="text-[12px] font-medium">{uploading ? "Uploading…" : "Click to upload a file"}</span>
        <span className="text-[11px]">{category === "resumes" ? "PDF or Word" : "PDF, DOC, or image"} — up to 10 MB</span>
      </button>
      {error && <span className="text-[11px] font-medium text-destructive">{error}</span>}
      <input ref={inputRef} type="file" accept={accept} className="hidden" onChange={handleFile} />
    </div>
  );
}

function MultiSelectField({
  field,
  value,
  onChange,
  id,
}: {
  field: FieldDef;
  value: string[];
  onChange: (v: string[]) => void;
  id: string;
}) {
  const toggle = (v: string) => {
    onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  };
  return (
    <div id={id} className="flex flex-wrap gap-1.5">
      {field.options?.map((o) => {
        const active = value.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => toggle(o.value)}
            aria-pressed={active}
            className={cn(
              "rounded-full border px-3 py-1 text-[12px] font-medium transition-colors",
              active
                ? "border-primary bg-primary/10 text-primary"
                : "border-input text-muted-foreground hover:bg-muted/60",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function TagInput({
  value,
  onChange,
  placeholder,
  id,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  id: string;
}) {
  const [input, setInput] = React.useState("");
  const add = () => {
    const v = input.trim();
    if (v && !value.includes(v)) onChange([...value, v]);
    setInput("");
  };
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-input bg-card px-2 py-1.5 focus-within:ring-2 focus-within:ring-ring">
      {value.map((t) => (
        <span
          key={t}
          className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-[12px] font-medium text-primary"
        >
          {t}
          <button
            type="button"
            aria-label={`Remove ${t}`}
            onClick={() => onChange(value.filter((x) => x !== t))}
            className="text-primary/60 hover:text-primary"
          >
            ×
          </button>
        </span>
      ))}
      <input
        id={id}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            add();
          }
        }}
        // Saving or moving on without pressing Enter must not drop what was typed.
        onBlur={add}
        placeholder={value.length === 0 ? placeholder : "Add..."}
        className="flex-1 min-w-[80px] bg-transparent text-sm outline-none placeholder:text-muted-foreground"
      />
    </div>
  );
}

export function FormBuilder({
  fields,
  values,
  onChange,
  errors,
  className,
}: {
  fields: FieldDef[];
  values: Record<string, unknown>;
  onChange: (name: string, v: unknown) => void;
  errors?: Record<string, string>;
  className?: string;
}) {
  return (
    <div className={cn("grid grid-cols-1 gap-4 sm:grid-cols-2", className)}>
      {fields.map((f) => (
        <FormField
          key={f.name}
          field={f}
          value={values[f.name] ?? f.default}
          onChange={(v) => onChange(f.name, v)}
          error={errors?.[f.name]}
          allValues={values}
        />
      ))}
    </div>
  );
}
