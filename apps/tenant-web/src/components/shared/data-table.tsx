"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { useCanExport } from "@/hooks/use-permission";
import { resolveModuleForPath } from "@/lib/orbita/nav-access";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Search,
  Settings2,
  Download,
  MoreHorizontal,
  Inbox,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export type Column<T> = {
  key: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  sortValue?: (row: T) => string | number;
  className?: string;
  headerClassName?: string;
  width?: string;
  sticky?: boolean;
  align?: "left" | "right" | "center";
  hideable?: boolean;
  defaultHidden?: boolean;
  /** Text for this column in the built-in CSV export. Falls back to the row field, then sortValue. */
  exportValue?: (row: T) => string | number | null | undefined;
};

export type DataTableProps<T> = {
  columns: Column<T>[];
  data: T[];
  searchPlaceholder?: string;
  searchKeys?: (keyof T | ((row: T) => string))[];
  getRowId: (row: T) => string;
  onRowClick?: (row: T) => void;
  pageSize?: number;
  bulkActions?: {
    label: string;
    icon?: React.ComponentType<{ className?: string }>;
    onClick: (selected: T[]) => void;
    variant?: "default" | "destructive" | "outline";
  }[];
  toolbar?: React.ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyIcon?: React.ComponentType<{ className?: string }>;
  /** When true, the table shows an error state instead of the empty state — so a
   *  failed fetch is not mistaken for a genuinely empty result. */
  isError?: boolean;
  /** Optional message for the error state (falls back to a generic one). */
  errorMessage?: string;
  /** Optional retry handler — renders a "Try again" button in the error state. */
  onRetry?: () => void;
  onPrimaryAction?: () => void;
  primaryActionLabel?: string;
  exportable?: boolean;
  /** Called when the toolbar "Export" button is clicked (exports all filtered rows, not just selected).
   *  Without it, the table downloads the rows it is showing (after search) as a CSV of the visible columns. */
  onExport?: () => void;
  /** File name (without extension) for the built-in CSV export. */
  exportFileName?: string;
  stickyFirstColumn?: boolean;
  defaultSort?: { key: string; dir: "asc" | "desc" };
  caption?: string;
};

function columnWidthStyle(width?: string): React.CSSProperties | undefined {
  // Most columns use Tailwind utilities (for example `w-[120px]`); a few
  // older columns provide a raw CSS length such as `60px`.
  return width && /^(\d+(?:\.\d+)?)(px|rem|em|%)$/.test(width)
    ? { width }
    : undefined;
}

/** Pixels a column needs to stay readable, taken from its declared width. */
function columnMinPx(width?: string): number {
  const px = width?.match(/(\d+)px/);
  return px ? Number(px[1]) : 140;
}

export function DataTable<T extends object>({
  columns,
  data,
  searchPlaceholder = "Search...",
  searchKeys,
  getRowId,
  onRowClick,
  pageSize = 10,
  bulkActions,
  toolbar,
  emptyTitle = "No results found",
  emptyDescription = "Try adjusting your search or filters to find what you're looking for.",
  emptyIcon: EmptyIcon = Inbox,
  isError = false,
  errorMessage,
  onRetry,
  onPrimaryAction,
  primaryActionLabel,
  exportable = true,
  onExport,
  exportFileName,
  stickyFirstColumn = true,
  defaultSort,
  caption,
}: DataTableProps<T>) {
  // The page a table sits on decides which module's Export right applies.
  const ownerModule = resolveModuleForPath(usePathname());
  const moduleExport = useCanExport(ownerModule ?? "");
  const mayExport = !ownerModule || moduleExport;
  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [sort, setSort] = React.useState<{ key: string; dir: "asc" | "desc" } | null>(
    defaultSort ?? null,
  );
  const [page, setPage] = React.useState(1);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [hiddenCols, setHiddenCols] = React.useState<Set<string>>(
    new Set(columns.filter((c) => c.defaultHidden).map((c) => c.key)),
  );

  const visibleColumns = columns.filter((c) => !hiddenCols.has(c.key));

  // Filter
  const filtered = React.useMemo(() => {
    if (!debouncedSearch.trim()) return data;
    const q = debouncedSearch.toLowerCase();
    return data.filter((row) => {
      if (searchKeys) {
        return searchKeys.some((k) => {
          const val = typeof k === "function" ? k(row) : String(row[k] ?? "");
          return val.toLowerCase().includes(q);
        });
      }
      return Object.values(row).some((v) => String(v ?? "").toLowerCase().includes(q));
    });
  }, [data, debouncedSearch, searchKeys]);

  // Sort
  const sorted = React.useMemo(() => {
    if (!sort) return filtered;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sortValue) return filtered;
    const arr = [...filtered].sort((a, b) => {
      const av = col.sortValue!(a);
      const bv = col.sortValue!(b);
      if (typeof av === "number" && typeof bv === "number") return av - bv;
      return String(av).localeCompare(String(bv));
    });
    return sort.dir === "desc" ? arr.reverse() : arr;
  }, [filtered, sort, columns]);

  // Paginate
  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paged = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  React.useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  React.useEffect(() => {
    if (currentPage > totalPages) setPage(totalPages);
  }, [totalPages, currentPage]);

  const allOnPageSelected =
    paged.length > 0 && paged.every((r) => selected.has(getRowId(r)));
  const someSelected = paged.some((r) => selected.has(getRowId(r)));

  const toggleAll = () => {
    const next = new Set(selected);
    if (allOnPageSelected) {
      paged.forEach((r) => next.delete(getRowId(r)));
    } else {
      paged.forEach((r) => next.add(getRowId(r)));
    }
    setSelected(next);
  };

  const toggleRow = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const toggleSort = (key: string) => {
    setSort((prev) => {
      if (prev?.key !== key) return { key, dir: "asc" };
      if (prev.dir === "asc") return { key, dir: "desc" };
      return null;
    });
  };

  // Built-in export: what the user sees (search + sort applied, every page), visible columns only.
  const exportVisibleRows = () => {
    if (sorted.length === 0) {
      toast.error("Nothing to export");
      return;
    }
    const cols = visibleColumns.filter((c) => c.key !== "actions" && c.header.trim() !== "");
    const text = (row: T, col: Column<T>): string => {
      let v: unknown = col.exportValue
        ? col.exportValue(row)
        : (row as Record<string, unknown>)[col.key];
      if (v === undefined || v === null || typeof v === "object") v = col.sortValue ? col.sortValue(row) : "";
      // sortValue sometimes hands back a timestamp in ms
      if (typeof v === "number" && v > 1e11 && v < 1e14) return new Date(v).toISOString().slice(0, 10);
      // ISO timestamps read better as plain dates in a spreadsheet
      if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T[\d:.]+Z?$/.test(v)) return v.slice(0, 10);
      return v === undefined || v === null ? "" : String(v);
    };
    const esc = (v: string) => (/[",\n\r]/.test(v) || /^[=+\-@]/.test(v) ? `"${(/^[=+\-@]/.test(v) ? "'" : "") + v.replace(/"/g, '""')}"` : v);
    const lines = [cols.map((c) => esc(c.header)).join(","), ...sorted.map((r) => cols.map((c) => esc(text(r, c))).join(","))];
    const blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const fallbackName = (caption || window.location.pathname.split("/").filter(Boolean).join("-") || "export")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    a.download = `${exportFileName ?? fallbackName}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${sorted.length} row${sorted.length === 1 ? "" : "s"}`);
  };

  const selectedRows = sorted.filter((r) => selected.has(getRowId(r)));
  const hasSelection = bulkActions && bulkActions.length > 0;

  return (
    <div className="flex flex-col gap-3">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-2">
          <div className="relative max-w-xs flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={searchPlaceholder}
              className="h-9 pl-9"
            />
          </div>
          {toolbar}
        </div>
        <div className="flex items-center gap-2">
          {exportable && mayExport && (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={onExport ?? exportVisibleRows}>
              <Download className="h-4 w-4" />
              Export
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5">
                <Settings2 className="h-4 w-4" />
                Columns
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel className="text-xs text-muted-foreground">
                Toggle columns
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {columns
                .filter((c) => c.hideable !== false)
                .map((c) => (
                  <DropdownMenuItem
                    key={c.key}
                    onClick={() => {
                      const next = new Set(hiddenCols);
                      if (next.has(c.key)) next.delete(c.key);
                      else next.add(c.key);
                      setHiddenCols(next);
                    }}
                    className="gap-2 cursor-pointer"
                  >
                    <Checkbox checked={!hiddenCols.has(c.key)} className="pointer-events-none" />
                    <span>{c.header}</span>
                  </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Bulk action bar */}
      {hasSelection && selectedRows.length > 0 && (
        <div className="flex items-center justify-between rounded-lg border border-primary/20 bg-primary/5 px-4 py-2.5 animate-fade-in">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-medium text-primary">{selectedRows.length} selected</span>
            <button
              onClick={() => setSelected(new Set())}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              Clear
            </button>
          </div>
          <div className="flex items-center gap-2">
            {bulkActions!.map((a, i) => (
              <Button
                key={a.label || i}
                size="sm"
                variant={a.variant ?? "outline"}
                onClick={() => {
                  a.onClick(selectedRows);
                  setSelected(new Set());
                }}
                className="gap-1.5"
              >
                {a.icon && <a.icon className="h-3.5 w-3.5" />}
                {a.label}
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Table */}
      <div className="relative overflow-hidden rounded-xl border border-border bg-card shadow-premium">
        <div className="overflow-x-auto scrollbar-thin">
          {/* A fixed-layout table ignores per-column min widths, so the total is
              set here: narrow screens scroll instead of crushing columns. */}
          <table
            className="w-full table-fixed border-collapse text-sm"
            style={{ minWidth: visibleColumns.reduce((sum, col) => sum + columnMinPx(col.width), hasSelection ? 40 : 0) }}
          >
            {caption && <caption className="sr-only">{caption}</caption>}
            <thead>
              <tr className="border-b border-border bg-muted/40">
                {hasSelection && (
                  <th className="sticky left-0 z-30 w-10 bg-[color-mix(in_srgb,var(--muted)_40%,var(--card))] px-3 py-2.5">
                    <Checkbox
                      checked={allOnPageSelected ? true : someSelected ? "indeterminate" : false}
                      onCheckedChange={toggleAll}
                    />
                  </th>
                )}
                {visibleColumns.map((col, i) => {
                  const isSticky = stickyFirstColumn && (col.sticky ?? (i === 0 && !hasSelection));
                  const isSorted = sort?.key === col.key;
                  return (
                    <th
                      key={col.key}
                      style={columnWidthStyle(col.width)}
                      className={cn(
                        "px-4 py-2.5 text-left text-[12px] font-semibold uppercase tracking-wide text-muted-foreground whitespace-nowrap",
                        col.width,
                        col.align === "right" && "text-right",
                        col.align === "center" && "text-center",
                        col.headerClassName,
                        isSticky && "sticky left-0 z-20 bg-[color-mix(in_srgb,var(--muted)_40%,var(--card))]",
                        hasSelection && isSticky && "left-10",
                        col.sortValue && "cursor-pointer hover:text-foreground select-none",
                      )}
                      onClick={() => col.sortValue && toggleSort(col.key)}
                    >
                      <span
                        className={cn(
                          "inline-flex items-center gap-1",
                          col.align === "right" && "flex-row-reverse",
                        )}
                      >
                        {col.header}
                        {col.sortValue && (
                          <span className="text-muted-foreground/60">
                            {isSorted ? (
                              sort?.dir === "asc" ? (
                                <ArrowUp className="h-3 w-3 text-primary" />
                              ) : (
                                <ArrowDown className="h-3 w-3 text-primary" />
                              )
                            ) : (
                              <ArrowUpDown className="h-3 w-3" />
                            )}
                          </span>
                        )}
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {isError ? (
                <tr>
                  <td colSpan={visibleColumns.length + (hasSelection ? 1 : 0)} className="p-0">
                    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
                        <AlertTriangle className="h-6 w-6" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">Couldn&apos;t load this data</p>
                        <p className="mt-1 text-[13px] text-muted-foreground max-w-xs">
                          {errorMessage ?? "Something went wrong fetching these records. This is not an empty list — please try again."}
                        </p>
                      </div>
                      {onRetry && (
                        <Button size="sm" variant="outline" onClick={onRetry} className="mt-1">
                          Try again
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : paged.length === 0 ? (
                <tr>
                  <td colSpan={visibleColumns.length + (hasSelection ? 1 : 0)} className="p-0">
                    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                        <EmptyIcon className="h-6 w-6" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">{emptyTitle}</p>
                        <p className="mt-1 text-[13px] text-muted-foreground max-w-xs">
                          {emptyDescription}
                        </p>
                      </div>
                      {primaryActionLabel && onPrimaryAction && (
                        <Button size="sm" onClick={onPrimaryAction} className="mt-1">
                          {primaryActionLabel}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                paged.map((row, ri) => {
                  const id = getRowId(row);
                  const isSelected = selected.has(id);
                  return (
                    <tr
                      key={id}
                      data-state={isSelected ? "selected" : undefined}
                      onClick={() => onRowClick?.(row)}
                      className={cn(
                        "group border-b border-border/60 transition-colors",
                        ri === paged.length - 1 && "border-b-0",
                        onRowClick && "cursor-pointer",
                        "hover:bg-muted/40",
                        isSelected && "bg-primary/5",
                      )}
                    >
                      {hasSelection && (
                        <td
                          className="sticky left-0 z-10 w-10 bg-card px-3 py-3 group-hover:bg-[color-mix(in_srgb,var(--muted)_40%,var(--card))] group-data-[state=selected]:bg-[color-mix(in_srgb,var(--primary)_5%,var(--card))]"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleRow(id)}
                          />
                        </td>
                      )}
                      {visibleColumns.map((col, i) => {
                        const isSticky =
                          stickyFirstColumn && (col.sticky ?? (i === 0 && !hasSelection));
                        return (
                          <td
                            key={col.key}
                            style={columnWidthStyle(col.width)}
                            className={cn(
                              "px-4 py-3 align-middle text-foreground overflow-hidden",
                              col.width,
                              col.align === "right" && "text-right",
                              col.align === "center" && "text-center",
                              col.className,
                              isSticky &&
                                "sticky left-0 z-10 bg-card group-hover:bg-[color-mix(in_srgb,var(--muted)_40%,var(--card))] group-data-[state=selected]:bg-[color-mix(in_srgb,var(--primary)_5%,var(--card))]",
                              hasSelection && isSticky && "left-10",
                            )}
                          >
                            {col.cell(row)}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {sorted.length > 0 && (
          <div className="flex flex-col gap-3 border-t border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[13px] text-muted-foreground">
              Showing{" "}
              <span className="font-medium text-foreground">
                {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, sorted.length)}
              </span>{" "}
              of <span className="font-medium text-foreground">{sorted.length}</span> results
            </p>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => setPage(1)}
                disabled={currentPage === 1}
              >
                <ChevronsLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="px-2 text-[13px] tabular-nums text-muted-foreground">
                Page <span className="font-medium text-foreground">{currentPage}</span> of {totalPages}
              </span>
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => setPage(totalPages)}
                disabled={currentPage === totalPages}
              >
                <ChevronsRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
