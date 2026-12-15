"use client";

import * as React from "react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  OrbitaDialog,
  OrbitaDialogContent,
  OrbitaDialogHeader,
  OrbitaDialogBody,
  OrbitaDialogFooter,
} from "@/components/ui/orbita-dialog";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import {
  FileText,
  Upload,
  FolderPlus,
  Files,
  Folder,
  FolderOpen,
  HardDrive,
  Clock,
  FileSpreadsheet,
  FileImage,
  FileArchive,
  FileType,
  Presentation,
  Grid3x3,
  List,
  Download,
  Star,
  Users,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Eye,
  Trash2,
  Archive,
  Pencil,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { openActionById, openEditSheet } from "@/lib/orbita/action-registry";
import { openConfirm } from "@/lib/orbita/modal-store";
import { EntityRowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { useDocuments, useDocumentFolders, useDocumentTemplates, useEmployeeDocuments, useEmployees } from "@/hooks/use-entities";
import {
  useDocumentStats,
  useEmployeeDocumentStats,
  useSignDocument,
  useDeclineDocument,
  useRemindSigner,
  useVerifyEmployeeDocument,
  useGenerateFromTemplate,
} from "@/hooks/use-documents-data";
import { useUser } from "@/lib/stores/auth-store";
import { usePermission, useCan, useCanExport } from "@/hooks/use-permission";
import type { Document, DocumentTemplate, EmployeeDocument } from "@/types";

/* ----------------------------------------------------------------------------
 * Helpers
 * -------------------------------------------------------------------------- */

const FILE_TYPE_META: Record<string, { icon: typeof FileText; tone: string; label: string }> = {
  pdf: { icon: FileText, tone: "bg-destructive/10 text-destructive ring-destructive/20", label: "PDF" },
  doc: { icon: FileType, tone: "bg-info/10 text-info ring-info/20", label: "DOC" },
  docx: { icon: FileType, tone: "bg-info/10 text-info ring-info/20", label: "DOCX" },
  xlsx: { icon: FileSpreadsheet, tone: "bg-success/10 text-success ring-success/20", label: "XLSX" },
  xls: { icon: FileSpreadsheet, tone: "bg-success/10 text-success ring-success/20", label: "XLS" },
  png: { icon: FileImage, tone: "bg-accent text-accent-foreground ring-accent/30", label: "PNG" },
  jpg: { icon: FileImage, tone: "bg-accent text-accent-foreground ring-accent/30", label: "JPG" },
  jpeg: { icon: FileImage, tone: "bg-accent text-accent-foreground ring-accent/30", label: "JPEG" },
  webp: { icon: FileImage, tone: "bg-accent text-accent-foreground ring-accent/30", label: "WEBP" },
  zip: { icon: FileArchive, tone: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25", label: "ZIP" },
  pptx: { icon: Presentation, tone: "bg-primary/10 text-primary ring-primary/15", label: "PPTX" },
  ppt: { icon: Presentation, tone: "bg-primary/10 text-primary ring-primary/15", label: "PPT" },
  txt: { icon: FileText, tone: "bg-secondary text-foreground ring-border", label: "TXT" },
};

function getFileMeta(fileType: string) {
  const key = (fileType || "").toLowerCase();
  return FILE_TYPE_META[key] ?? { icon: FileText, tone: "bg-secondary text-foreground ring-border", label: (fileType || "FILE").toUpperCase() };
}

/** The API files archived documents here; they stay out of every other list. */
const ARCHIVED_FOLDER = "Archived";

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

const SIG_TONE: Record<string, "warning" | "success" | "destructive" | "secondary"> = {
  awaiting: "warning",
  signed: "success",
  declined: "destructive",
  expired: "secondary",
  none: "secondary",
};

/** Client-side CSV export — no server round trip needed for what's already loaded. */
function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  if (rows.length === 0) {
    toast.error("Nothing to export");
    return;
  }
  const headers = Object.keys(rows[0]!);
  const escape = (v: unknown) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers.join(","), ...rows.map((r) => headers.map((h) => escape(r[h])).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  toast.success(`Exported ${rows.length} row(s)`);
}

function exportDocuments(docs: Document[]) {
  downloadCsv(
    `documents-${new Date().toISOString().slice(0, 10)}.csv`,
    docs.map((d) => ({
      Name: d.name, Folder: d.folder, Owner: d.owner, Visibility: d.visibility,
      Type: d.fileType, Size: d.size, "Requires signature": d.requireSignature ? "Yes" : "No",
      "Signature status": d.signatureStatus, "Uploaded": fmtDate(d.uploadedDate),
    })),
  );
}

/* ----------------------------------------------------------------------------
 * Module
 * -------------------------------------------------------------------------- */

export function DocumentsModule() {
  const canExport = useCanExport("document");
  const [view, setView] = React.useState<"grid" | "list">("grid");
  const [selectedFolder, setSelectedFolder] = React.useState<string | null>(null);
  // A signature notice links to ?tab=esign, so the signer lands on what they need to sign.
  const [activeTab, setActiveTab] = React.useState("all");
  React.useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tab") === "esign") setActiveTab("esign");
  }, []);

  const user = useUser();
  const { scope: employeeDocScope } = usePermission("document", "view");
  const canManageLibrary = useCan("document", "edit");
  const canViewAllEmployeeDocs = employeeDocScope === "all";

  // ─── Live data ────────────────────────────────────
  const { items: allDocuments, isLoading, error: docError, refetch: refetchDocs } = useDocuments();
  const { items: folders } = useDocumentFolders();
  const { data: stats } = useDocumentStats();

  const documents = allDocuments.filter((d) => d.folder !== ARCHIVED_FOLDER);
  const archivedDocs = allDocuments.filter((d) => d.folder === ARCHIVED_FOLDER);
  const sharedDocs = documents.filter((d) => d.visibility !== "private" && (!user?.employeeId || d.ownerEmployeeId !== user.employeeId));
  const myDocs = documents.filter((d) => d.ownerEmployeeId === user?.employeeId);
  const signatureDocs = documents.filter((d) => d.requireSignature);
  const folderDocs = selectedFolder === ARCHIVED_FOLDER ? archivedDocs : selectedFolder ? documents.filter((d) => d.folder === selectedFolder) : documents;

  return (
    <ModuleScaffold>
      <PageHeader
        title="Documents"
        description={`${documents.length} document${documents.length === 1 ? "" : "s"} you can open`}
        icon={<FileText className="h-5 w-5" />}
        breadcrumbs={[{ label: "Resources" }, { label: "Documents" }]}
        actions={
          <React.Fragment>
            {canManageLibrary && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openActionById("create-document-folder")}>
                <FolderPlus className="h-4 w-4" /> New folder
              </Button>
            )}
            {canExport && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => exportDocuments(folderDocs)}>
                <Download className="h-4 w-4" /> Export
              </Button>
            )}
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("upload-document")}>
              <Upload className="h-4 w-4" /> Upload
            </Button>
          </React.Fragment>
        }
      />

      {/* KPI row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Documents" value={isLoading ? "—" : documents.length} icon={Files} tone="primary" />
        <StatCard label="Shared" value={isLoading ? "—" : sharedDocs.length} icon={Users} tone="info" />
        <StatCard label="Pending Review" value={stats ? stats.pendingReview : "—"} icon={Clock} tone="warning"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">{stats?.pendingReview ?? 0} awaiting signature</span>
              <button className="font-medium text-primary hover:underline" onClick={() => setActiveTab("esign")}>Review →</button>
            </div>
          }
        />
        <StatCard label="Storage Used" value={stats?.storageUsed ?? "—"} icon={HardDrive} tone="success" />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="all"><Files className="h-3.5 w-3.5" /> All</TabsTrigger>
          <TabsTrigger value="mine"><FileText className="h-3.5 w-3.5" /> My Documents</TabsTrigger>
          <TabsTrigger value="shared"><Users className="h-3.5 w-3.5" /> Shared</TabsTrigger>
          {canManageLibrary && (
            <TabsTrigger value="templates"><FileType className="h-3.5 w-3.5" /> Templates</TabsTrigger>
          )}
          <TabsTrigger value="esign"><FileText className="h-3.5 w-3.5" /> E-Signatures</TabsTrigger>
          {canViewAllEmployeeDocs && (
            <TabsTrigger value="employee-docs"><ShieldCheck className="h-3.5 w-3.5" /> Employee Documents</TabsTrigger>
          )}
        </TabsList>

        {/* ALL — file browser */}
        <TabsContent value="all">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_1fr]">
            <Card className="lg:sticky lg:top-6 lg:self-start">
              <CardHeader className="pb-3">
                <CardTitle className="text-[14px]">Folders</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <nav className="space-y-1">
                  <button
                    onClick={() => setSelectedFolder(null)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                      selectedFolder === null ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted/40 hover:text-foreground",
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <FolderOpen className="h-4 w-4" />
                      All Documents
                    </span>
                    <span className="tabular-nums">{documents.length}</span>
                  </button>
                  {folders.map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setSelectedFolder(f.name)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] transition-colors",
                        selectedFolder === f.name ? "bg-primary/10 font-medium text-primary" : "text-muted-foreground hover:bg-muted/40 hover:text-foreground",
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Folder className="h-4 w-4 shrink-0" />
                        <span className="truncate">{f.name}</span>
                      </span>
                      <span className="tabular-nums">{f.count}</span>
                    </button>
                  ))}
                  {canManageLibrary && archivedDocs.length > 0 && (
                    <button
                      onClick={() => setSelectedFolder(ARCHIVED_FOLDER)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] transition-colors",
                        selectedFolder === ARCHIVED_FOLDER ? "bg-primary/10 font-medium text-primary" : "text-muted-foreground hover:bg-muted/40 hover:text-foreground",
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <Archive className="h-4 w-4 shrink-0" /> Archived
                      </span>
                      <span className="tabular-nums">{archivedDocs.length}</span>
                    </button>
                  )}
                  {folders.length === 0 && (
                    <p className="px-2.5 py-2 text-[12px] text-muted-foreground">{canManageLibrary ? "No folders yet — create one to organize documents." : "No folders yet."}</p>
                  )}
                </nav>
              </CardContent>
            </Card>

            <Card className="min-w-0">
              <CardHeader className="flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle className="text-[14px]">{selectedFolder ?? "All Documents"}</CardTitle>
                  <CardDescription className="text-[12px]">{folderDocs.length} files</CardDescription>
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-border p-0.5">
                  <button
                    onClick={() => setView("grid")}
                    aria-label="Grid view"
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-md transition-colors",
                      view === "grid" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Grid3x3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => setView("list")}
                    aria-label="List view"
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-md transition-colors",
                      view === "list" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <List className="h-3.5 w-3.5" />
                  </button>
                </div>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="flex items-center justify-center py-16">
                    <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
                  </div>
                ) : folderDocs.length === 0 ? (
                  <EmptyState
                    icon={Files}
                    title="No documents found"
                    description="Upload a document to get started."
                    primaryLabel="Upload"
                    primaryAction={() => openActionById("upload-document")}
                  />
                ) : view === "grid" ? (
                  <DocGrid docs={folderDocs} />
                ) : (
                  <DocList docs={folderDocs} />
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* MY DOCUMENTS */}
        <TabsContent value="mine">
          <Card>
            <CardHeader>
              <CardTitle>My Documents</CardTitle>
              <CardDescription>Files you own</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex items-center justify-center py-16">
                  <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
                </div>
              ) : myDocs.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title="No documents owned"
                  description="Documents you own will appear here."
                  primaryLabel="Upload"
                  primaryAction={() => openActionById("upload-document")}
                />
              ) : (
                <DocList docs={myDocs} />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* SHARED */}
        <TabsContent value="shared">
          <Card>
            <CardHeader>
              <CardTitle>Shared with me</CardTitle>
              <CardDescription>Team and company documents from other people</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex items-center justify-center py-16">
                  <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
                </div>
              ) : sharedDocs.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="No shared documents"
                  description="Documents others have shared will appear here."
                />
              ) : (
                <DocList docs={sharedDocs} />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TEMPLATES */}
        {canManageLibrary && (
          <TabsContent value="templates">
            <TemplatesTab />
          </TabsContent>
        )}

        {/* E-SIGNATURES */}
        <TabsContent value="esign">
          <ESignTab docs={signatureDocs} currentEmployeeId={user?.employeeId ?? null} isError={!!docError} onRetry={refetchDocs} />
        </TabsContent>

        {/* EMPLOYEE DOCUMENTS — HR/Admin only */}
        {canViewAllEmployeeDocs && (
          <TabsContent value="employee-docs">
            <EmployeeDocumentsTab />
          </TabsContent>
        )}
      </Tabs>
    </ModuleScaffold>
  );
}

/* ----------------------------------------------------------------------------
 * Subcomponents — file browser
 * -------------------------------------------------------------------------- */

function DocGrid({ docs }: { docs: Document[] }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {docs.map((doc) => {
        const meta = getFileMeta(doc.fileType);
        const Icon = meta.icon;
        return (
          <div
            key={doc.id}
            className="group flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card p-4 transition-all hover:border-primary/30 hover:shadow-premium-lg"
          >
            <div className="flex items-start justify-between">
              <a href={doc.fileUrl ?? undefined} target="_blank" rel="noreferrer" className={cn("flex h-10 w-10 items-center justify-center rounded-xl ring-1", meta.tone)}>
                <Icon className="h-5 w-5" />
              </a>
              <div className="flex items-center gap-0.5">
                {doc.requireSignature && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />}
                <div onClick={(e) => e.stopPropagation()}>
                  <EntityRowActions entity="documents" module="document" id={doc.id} name={doc.name} editActionId="upload-document" archived={doc.folder === ARCHIVED_FOLDER} />
                </div>
              </div>
            </div>
            <div className="min-w-0">
              <a href={doc.fileUrl ?? undefined} target="_blank" rel="noreferrer" className="block truncate text-[13px] font-medium text-foreground hover:underline" title={doc.name}>
                {doc.name}
              </a>
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                {doc.folder} · {meta.label} · {doc.size}
              </p>
            </div>
            <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3">
              <span className="min-w-0 truncate text-[11px] text-muted-foreground" title={doc.tags.join(", ") || undefined}>
                <span className="capitalize">{doc.visibility}</span>
                {doc.tags.length > 0 && ` · ${doc.tags.join(", ")}`}
              </span>
              <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{fmtDate(doc.uploadedDate)}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function DocList({ docs }: { docs: Document[] }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/40">
            <th className="px-4 py-2.5 text-left text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">Name</th>
            <th className="px-4 py-2.5 text-left text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">Owner</th>
            <th className="px-4 py-2.5 text-left text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">Modified</th>
            <th className="px-4 py-2.5 text-right text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">Size</th>
            <th className="px-4 py-2.5 text-left text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">Shared</th>
            <th className="px-4 py-2.5"></th>
          </tr>
        </thead>
        <tbody>
          {docs.map((doc) => {
            const meta = getFileMeta(doc.fileType);
            const Icon = meta.icon;
            return (
              <tr key={doc.id} className="border-b border-border/60 transition-colors last:border-b-0 hover:bg-muted/40">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className={cn("flex h-8 w-8 items-center justify-center rounded-lg ring-1", meta.tone)}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <a href={doc.fileUrl ?? undefined} target="_blank" rel="noreferrer" className="block truncate text-[13px] font-medium text-foreground hover:underline" title={doc.name}>
                        {doc.name}
                      </a>
                      <p className="text-[11px] text-muted-foreground">{doc.folder}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    <EmployeeAvatar name={doc.owner} size="xs" />
                    <span className="text-[12px] text-muted-foreground">{doc.owner}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-[12px] tabular-nums text-muted-foreground">{fmtDate(doc.uploadedDate)}</td>
                <td className="px-4 py-3 text-right text-[12px] tabular-nums text-muted-foreground">{doc.size}</td>
                <td className="px-4 py-3">
                  <span className="text-[11px] text-muted-foreground capitalize">{doc.visibility}</span>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-0.5">
                    {doc.requireSignature && <Badge variant={SIG_TONE[doc.signatureStatus]} size="sm">{doc.signatureStatus}</Badge>}
                    <Button variant="ghost" size="icon-sm" aria-label="Download" asChild>
                      <a href={doc.fileUrl ?? undefined} target="_blank" rel="noreferrer">
                        <Download className="h-4 w-4" />
                      </a>
                    </Button>
                    <div onClick={(e) => e.stopPropagation()}>
                      <EntityRowActions entity="documents" module="document" id={doc.id} name={doc.name} editActionId="upload-document" archived={doc.folder === ARCHIVED_FOLDER} />
                    </div>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Templates tab
 * -------------------------------------------------------------------------- */

function TemplatesTab() {
  const { items: templates, isLoading } = useDocumentTemplates();
  const [useTemplateFor, setUseTemplateFor] = React.useState<DocumentTemplate | null>(null);
  const canManageTemplates = useCan("document", "edit");

  return (
    <>
      {canManageTemplates && (
        <div className="mb-4 flex justify-end">
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openActionById("create-document-template")}>
            <FileType className="h-3.5 w-3.5" /> New template
          </Button>
        </div>
      )}
      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
        </div>
      ) : templates.length === 0 ? (
        <EmptyState
          icon={FileType}
          title="No templates yet"
          description="Create a reusable template to generate offer letters, contracts, and more."
          primaryLabel={canManageTemplates ? "New template" : undefined}
          primaryAction={canManageTemplates ? () => openActionById("create-document-template") : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((t) => (
            <Card key={t.id} interactive>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
                    <FileType className="h-5 w-5" />
                  </div>
                  <Badge variant="secondary" size="sm">{t.category}</Badge>
                </div>
                <CardTitle className="mt-2">{t.name}</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="flex items-center justify-between border-t border-border pt-3 text-[12px] text-muted-foreground">
                  <span>{t.usageCount} uses</span>
                  <span>Updated {fmtDate(t.updatedAt)}</span>
                </div>
              </CardContent>
              <CardFooter className="gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1 gap-1.5"
                  onClick={() => window.open(`/api/document-templates/${t.id}/preview`, "_blank")}
                >
                  <Eye className="h-3.5 w-3.5" /> Preview
                </Button>
                {canManageTemplates && (
                  <Button variant="outline" size="sm" aria-label={`Edit ${t.name}`} onClick={() => openEditSheet("create-document-template", t.id, "documentTemplates", { title: `Edit ${t.name}` })}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                )}
                {/* Issuing a letter files it on the employee's record: document:edit (API). */}
                {canManageTemplates && (
                  <Button variant="gradient" size="sm" className="flex-1 gap-1.5" onClick={() => setUseTemplateFor(t)}>
                    Use template
                  </Button>
                )}
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
      <UseTemplateDialog template={useTemplateFor} onClose={() => setUseTemplateFor(null)} />
    </>
  );
}

function UseTemplateDialog({ template, onClose }: { template: DocumentTemplate | null; onClose: () => void }) {
  const { items: employees } = useEmployees();
  const [employeeId, setEmployeeId] = React.useState("");
  const generate = useGenerateFromTemplate();

  React.useEffect(() => {
    setEmployeeId("");
  }, [template]);

  const handleConfirm = async () => {
    if (!template || !employeeId) return;
    try {
      await generate.mutateAsync({ templateId: template.id, employeeId });
      toast.success(`${template.name} generated and filed to the employee's documents`);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to generate document");
    }
  };

  return (
    <OrbitaDialog open={!!template} onOpenChange={(v) => !v && onClose()}>
      <OrbitaDialogContent size="sm">
        <OrbitaDialogHeader title="Use template" description={template ? `Generate "${template.name}" for an employee` : undefined} />
        <OrbitaDialogBody>
          <Select value={employeeId} onValueChange={setEmployeeId}>
            <SelectTrigger>
              <SelectValue placeholder="Select employee..." />
            </SelectTrigger>
            <SelectContent>
              {employees.map((e) => (
                <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </OrbitaDialogBody>
        <OrbitaDialogFooter>
          <Button variant="outline" onClick={onClose} disabled={generate.isPending}>Cancel</Button>
          <Button onClick={handleConfirm} disabled={!employeeId || generate.isPending} className="gap-1.5">
            {generate.isPending && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current" />}
            Generate
          </Button>
        </OrbitaDialogFooter>
      </OrbitaDialogContent>
    </OrbitaDialog>
  );
}

/* ----------------------------------------------------------------------------
 * E-Signatures tab
 * -------------------------------------------------------------------------- */

/** Sign / Decline for the person a document is waiting on. */
function SignActions({ doc }: { doc: Document }) {
  const sign = useSignDocument();
  const decline = useDeclineDocument();
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="gap-1.5"
        disabled={sign.isPending}
        onClick={() =>
          openConfirm({
            title: `Sign "${doc.name}"?`,
            description: "Your signature is recorded with today's date and the sender is notified. Open the document first if you haven't read it.",
            confirmLabel: "Sign",
            onConfirm: () => sign.mutateAsync(doc.id).then(() => { toast.success(`${doc.name} signed`); }).catch((e) => { toast.error(e.message); }),
          })
        }
      >
        <FileText className="h-3.5 w-3.5" /> Sign
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className="text-destructive"
        disabled={decline.isPending}
        onClick={() =>
          openConfirm({
            title: `Decline to sign "${doc.name}"?`,
            description: "The sender is told you declined. They will need to send it again.",
            tone: "destructive",
            confirmLabel: "Decline",
            onConfirm: () => decline.mutateAsync(doc.id).then(() => { toast.success("Signature declined"); }).catch((e) => { toast.error(e.message); }),
          })
        }
      >
        Decline
      </Button>
    </>
  );
}

function ESignTab({ docs, currentEmployeeId, isError, onRetry }: { docs: Document[]; currentEmployeeId: string | null; isError?: boolean; onRetry?: () => void }) {
  const remind = useRemindSigner();
  const canRemind = useCan("document", "edit");
  const canExport = useCanExport("document");
  const isMine = (d: Document) => d.signatureStatus === "awaiting" && !!currentEmployeeId && d.signerEmployeeId === currentEmployeeId;
  const toSign = docs.filter(isMine);

  const columns: Column<Document>[] = [
    {
      key: "name",
      header: "Document",
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-destructive/10 text-destructive ring-1 ring-destructive/20">
            <FileText className="h-4 w-4" />
          </div>
          <a href={r.fileUrl ?? undefined} target="_blank" rel="noreferrer" className="font-medium text-foreground hover:underline">{r.name}</a>
        </div>
      ),
    },
    {
      key: "signer",
      header: "Signer",
      sortValue: (r) => r.signerName ?? "",
      cell: (r) => (
        <div className="flex items-center gap-2">
          <EmployeeAvatar name={r.signerName ?? "?"} size="xs" />
          <span className="text-[13px]">{r.signerName ?? "—"}</span>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (r) => r.signatureStatus,
      cell: (r) => <Badge variant={SIG_TONE[r.signatureStatus]} dot className="capitalize">{r.signatureStatus}</Badge>,
    },
    {
      key: "sent",
      header: "Sent",
      sortValue: (r) => r.sentAt ?? "",
      cell: (r) => <span className="tabular-nums text-[13px]">{fmtDate(r.sentAt)}</span>,
    },
    {
      key: "expires",
      header: "Expires",
      sortValue: (r) => r.expiresAt ?? "",
      cell: (r) => <span className="tabular-nums text-[13px] text-muted-foreground">{fmtDate(r.expiresAt)}</span>,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      hideable: false,
      width: "260px",
      cell: (r) => {
        return (
          <div className="flex items-center justify-end gap-1">
            {isMine(r) && <SignActions doc={r} />}
            {canRemind && !isMine(r) && r.signerEmployeeId && (r.signatureStatus === "awaiting" || r.signatureStatus === "declined") && (
              <Button
                variant="outline"
                size="sm"
                disabled={remind.isPending}
                onClick={() =>
                  remind.mutate(r.id, {
                    onSuccess: () => toast.success(r.signatureStatus === "declined" ? `Sent to ${r.signerName} again` : `Reminder sent to ${r.signerName}`),
                    onError: (e) => toast.error(e.message),
                  })
                }
              >
                {r.signatureStatus === "declined" ? "Send again" : "Remind"}
              </Button>
            )}
            <Button variant="ghost" size="icon-sm" aria-label="View" disabled={!r.fileUrl} onClick={() => r.fileUrl && window.open(r.fileUrl, "_blank")}>
              <Eye className="h-4 w-4" />
            </Button>
            <EntityRowActions entity="documents" module="document" id={r.id} name={r.name} editActionId="upload-document" />
          </div>
        );
      },
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>E-Signatures</CardTitle>
        <CardDescription>Documents pending or completed signature</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Above the table: its action column is off-screen on a phone, and signing is what most people come here for. */}
        {toSign.length > 0 && (
          <div className="rounded-lg border border-warning/40 bg-warning/10 p-3">
            <p className="text-[13px] font-semibold text-foreground">Waiting for your signature</p>
            <ul className="mt-2 divide-y divide-border">
              {toSign.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <a href={d.fileUrl ?? undefined} target="_blank" rel="noreferrer" className="min-w-0 break-words text-[13px] font-medium text-foreground hover:underline">
                    {d.name}
                  </a>
                  <div className="flex items-center gap-1">
                    <SignActions doc={d} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
        <DataTable<Document>
          columns={columns}
          data={docs}
          isError={isError}
          onRetry={onRetry}
          getRowId={(r) => r.id}
          searchKeys={["name", "signerName"]}
          searchPlaceholder="Search documents..."
          pageSize={8}
          defaultSort={{ key: "sent", dir: "desc" }}
          onExport={() => exportDocuments(docs)}
          bulkActions={[
            ...(canRemind ? [{
              label: "Send reminder",
              onClick: async (sel: Document[]) => {
                const awaiting = sel.filter((d) => d.signatureStatus === "awaiting");
                if (awaiting.length === 0) { toast.error("No documents in the selection are awaiting signature"); return; }
                try {
                  await Promise.all(awaiting.map((d) => remind.mutateAsync(d.id)));
                  toast.success(`Reminder sent for ${awaiting.length} document${awaiting.length > 1 ? "s" : ""}`);
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Couldn't send every reminder");
                }
              },
            }] : []),
            ...(canExport ? [{ label: "Export", onClick: (sel: Document[]) => exportDocuments(sel) }] : []),
          ]}
        />
      </CardContent>
    </Card>
  );
}

/* ----------------------------------------------------------------------------
 * Employee Documents tab — HR/Admin dossier across every employee
 * -------------------------------------------------------------------------- */

function EmployeeDocumentsTab() {
  const { items: docs, isLoading, remove } = useEmployeeDocuments({ all: true }, { enabled: true });
  const { data: stats } = useEmployeeDocumentStats();
  const verify = useVerifyEmployeeDocument();
  const canEdit = useCan("document", "edit");
  const canDelete = useCan("document", "delete");

  const columns: Column<EmployeeDocument>[] = [
    {
      key: "employee",
      header: "Employee",
      sortValue: (r) => r.employeeName ?? "",
      cell: (r) => (
        <div className="flex items-center gap-2.5">
          <EmployeeAvatar name={r.employeeName ?? "?"} size="xs" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.employeeName ?? "—"}</p>
            <p className="text-[11px] text-muted-foreground">{r.department ?? "—"}</p>
          </div>
        </div>
      ),
    },
    {
      key: "title",
      header: "Document",
      sortValue: (r) => r.title,
      cell: (r) => (
        <a href={r.fileUrl} target="_blank" rel="noreferrer" className="text-[13px] font-medium text-foreground hover:underline">
          {r.title}
        </a>
      ),
    },
    {
      key: "category",
      header: "Category",
      sortValue: (r) => r.category,
      cell: (r) => <Badge variant="secondary" size="sm" className="capitalize">{r.category.replace(/_/g, " ").toLowerCase()}</Badge>,
    },
    {
      key: "expiry",
      header: "Expiry",
      sortValue: (r) => r.expiryDate ?? "",
      cell: (r) => {
        if (!r.expiryDate) return <span className="text-[12px] text-muted-foreground">—</span>;
        const daysLeft = (new Date(r.expiryDate).getTime() - Date.now()) / 86_400_000;
        const expired = daysLeft < 0;
        const soon = daysLeft >= 0 && daysLeft <= 30;
        return (
          <span className={cn("flex items-center gap-1 text-[12px] tabular-nums", expired ? "text-destructive" : soon ? "text-warning" : "text-muted-foreground")}>
            {(expired || soon) && <AlertTriangle className="h-3.5 w-3.5" />}
            {fmtDate(r.expiryDate)}
          </span>
        );
      },
    },
    {
      key: "verified",
      header: "Verified",
      sortValue: (r) => (r.isVerified ? 1 : 0),
      cell: (r) => (
        <Button
          variant="ghost"
          size="sm"
          className={cn("gap-1.5", r.isVerified ? "text-success" : "text-muted-foreground")}
          disabled={!canEdit || verify.isPending}
          onClick={() => verify.mutate({ id: r.id, isVerified: !r.isVerified }, { onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't update the document") })}
        >
          {r.isVerified ? <ShieldCheck className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
          {r.isVerified ? "Verified" : "Unverified"}
        </Button>
      ),
    },
    ...(canDelete ? [{
      key: "actions",
      header: "Actions",
      align: "right" as const,
      hideable: false,
      cell: (r: EmployeeDocument) => (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Delete"
          onClick={() =>
            openConfirm({
              title: `Delete ${r.title}?`,
              description: `It is removed from ${r.employeeName ?? "the employee"}'s record.`,
              tone: "destructive",
              confirmLabel: "Delete",
              onConfirm: () =>
                remove(r.id).catch(() => undefined),
            })
          }
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      ),
    }] : []),
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Documents on file" value={stats ? stats.totalDocuments : "—"} icon={Files} tone="primary" />
        <StatCard label="Verified" value={stats ? stats.verified : "—"} icon={ShieldCheck} tone="success" />
        <StatCard label="Expiring within 30 days" value={stats ? stats.expiringSoon : "—"} icon={AlertTriangle} tone="warning" />
        <StatCard
          label="Employees missing documents"
          value={stats ? stats.employeesMissingDocuments : "—"}
          icon={Users}
          tone="info"
          footer={
            stats ? (
              <span className="text-[12px] text-muted-foreground">
                {stats.employeesWithDocuments} of {stats.totalEmployees} employees on file
              </span>
            ) : undefined
          }
        />
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Employee Legal Documents</CardTitle>
            <CardDescription>Contracts, ID, visas and compliance documents across every employee</CardDescription>
          </div>
          <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("upload-employee-document")}>
            <Upload className="h-4 w-4" /> Upload
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            </div>
          ) : docs.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title="No employee documents on file"
              description="Upload a contract, ID, or compliance document for an employee to get started."
              primaryLabel="Upload"
              primaryAction={() => openActionById("upload-employee-document")}
            />
          ) : (
            <DataTable<EmployeeDocument>
              columns={columns}
              data={docs}
              getRowId={(r) => r.id}
              searchKeys={["title", "employeeName", "category"]}
              searchPlaceholder="Search employee documents..."
              pageSize={10}
              onExport={() =>
                downloadCsv(
                  `employee-documents-${new Date().toISOString().slice(0, 10)}.csv`,
                  docs.map((d) => ({
                    Employee: d.employeeName ?? "", Department: d.department ?? "", Document: d.title,
                    Category: d.category, Expiry: d.expiryDate ?? "", Verified: d.isVerified ? "Yes" : "No",
                  })),
                )
              }
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
