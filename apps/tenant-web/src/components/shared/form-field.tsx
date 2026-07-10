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
import { CalendarIcon, ChevronDown, Check } from "lucide-react";
import { format } from "date-fns";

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
    | "date"
    | "daterange"
    | "toggle"
    | "checkbox"
    | "tags";
  placeholder?: string;
  options?: { label: string; value: string }[];
  /** For "select" fields: load `options` live from the backend instead of the static list above. */
  optionsSource?: "departments" | "positions" | "managers" | "currencies" | "employees" | "leaveTypes" | "schedules";
  required?: boolean;
  default?: any;
  helper?: string;
  /** Marks fields containing sensitive data (e.g. compensation) for RBAC-aware rendering */
  sensitive?: boolean;
  colSpan?: 1 | 2;
  min?: number;
  max?: number;
  rows?: number;
};

export function FormField({
  field,
  value,
  onChange,
  error,
}: {
  field: FieldDef;
  value: any;
  onChange: (v: any) => void;
  error?: string;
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

      {renderControl(field, value, onChange, labelId)}

      {error && <p className="text-[11px] font-medium text-destructive">{error}</p>}
    </div>
  );
}

function renderControl(field: FieldDef, value: any, onChange: (v: any) => void, id: string) {
  switch (field.type) {
    case "textarea":
      return (
        <Textarea
          id={id}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
          rows={field.rows ?? 3}
          className="resize-none"
        />
      );
    case "select":
      return (
        <Select value={value ?? ""} onValueChange={onChange}>
          <SelectTrigger id={id} className="w-full">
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
    case "date":
      return (
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              id={id}
              className={cn(
                "w-full justify-start text-left font-normal",
                !value && "text-muted-foreground",
              )}
            >
              <CalendarIcon className="h-4 w-4 text-muted-foreground" />
              {value ? format(new Date(value), "MMM d, yyyy") : field.placeholder ?? "Pick a date"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={value ? new Date(value) : undefined}
              onSelect={(d) => onChange(d?.toISOString())}
              initialFocus
            />
          </PopoverContent>
        </Popover>
      );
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
    case "tags":
      return <TagInput value={value ?? []} onChange={onChange} placeholder={field.placeholder} id={id} />;
    default:
      return (
        <Input
          id={id}
          type={field.type ?? "text"}
          value={value ?? ""}
          onChange={(e) =>
            onChange(field.type === "number" ? Number(e.target.value) : e.target.value)
          }
          placeholder={field.placeholder}
          min={field.min}
          max={field.max}
        />
      );
  }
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
  values: Record<string, any>;
  onChange: (name: string, v: any) => void;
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
        />
      ))}
    </div>
  );
}
