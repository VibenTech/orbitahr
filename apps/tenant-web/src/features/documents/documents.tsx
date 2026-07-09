"use client";

import * as React from "react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Avatar, AvatarGroup } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  FileText,
  Upload,
  FolderPlus,
  Share2,
  Files,
  Folder,
  FolderOpen,
  HardDrive,
  Clock,
  CheckCircle2,
  FileSpreadsheet,
  FileImage,
  FileArchive,
  FileType,
  Presentation,
  Grid3x3,
  List,
  Download,
  Star,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { EntityRowActions, RowActions, RowActionPresets } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { useDocuments } from "@/hooks/use-entities";
import type { Document } from "@/types";
import { performBulkDelete } from "@/services/crud-dispatcher";

/* ----------------------------------------------------------------------------
 * Static reference data
 * -------------------------------------------------------------------------- */

const FOLDERS = [
  { id: "f1", name: "People Ops", count: 142, icon: Folder },
  { id: "f2", name: "Finance", count: 88, icon: Folder },
  { id: "f3", name: "Hiring", count: 64, icon: Folder },
  { id: "f4", name: "Design", count: 56, icon: Folder },
  { id: "f5", name: "Legal", count: 42, icon: Folder },
  { id: "f6", name: "IT", count: 38, icon: Folder },
  { id: "f7", name: "Leadership", count: 24, icon: Folder },
  { id: "f8", name: "Archive", count: 830, icon: Folder },
];

const FILE_TYPE_META: Record<string, { icon: typeof FileText; tone: string; label: string }> = {
  pdf: { icon: FileText, tone: "bg-destructive/10 text-destructive ring-destructive/20", label: "PDF" },
  doc: { icon: FileType, tone: "bg-info/10 text-info ring-info/20", label: "DOC" },
  docx: { icon: FileType, tone: "bg-info/10 text-info ring-info/20", label: "DOCX" },
  xlsx: { icon: FileSpreadsheet, tone: "bg-success/10 text-success ring-success/20", label: "XLSX" },
  xls: { icon: FileSpreadsheet, tone: "bg-success/10 text-success ring-success/20", label: "XLS" },
  png: { icon: FileImage, tone: "bg-accent text-accent-foreground ring-accent/30", label: "PNG" },
  jpg: { icon: FileImage, tone: "bg-accent text-accent-foreground ring-accent/30", label: "JPG" },
  jpeg: { icon: FileImage, tone: "bg-accent text-accent-foreground ring-accent/30", label: "JPEG" },
  img: { icon: FileImage, tone: "bg-accent text-accent-foreground ring-accent/30", label: "IMG" },
  zip: { icon: FileArchive, tone: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25", label: "ZIP" },
  pptx: { icon: Presentation, tone: "bg-primary/10 text-primary ring-primary/15", label: "PPTX" },
  ppt: { icon: Presentation, tone: "bg-primary/10 text-primary ring-primary/15", label: "PPT" },
  txt: { icon: FileText, tone: "bg-secondary text-foreground ring-border", label: "TXT" },
};

function getFileMeta(fileType: string) {
  const key = (fileType || "").toLowerCase();
  return FILE_TYPE_META[key] ?? { icon: FileText, tone: "bg-secondary text-foreground ring-border", label: (fileType || "FILE").toUpperCase() };
}

const TEMPLATES = [
  { id: "t1", name: "Offer Letter", category: "Hiring", uses: 42, updated: "Mar 22, 2025" },
  { id: "t2", name: "Employment Contract", category: "Hiring", uses: 38, updated: "Mar 18, 2025" },
  { id: "t3", name: "Performance Review", category: "Talent", uses: 156, updated: "Apr 02, 2025" },
  { id: "t4", name: "Exit Interview", category: "Offboarding", uses: 24, updated: "Feb 14, 2025" },
  { id: "t5", name: "Expense Report", category: "Finance", uses: 312, updated: "Mar 30, 2025" },
  { id: "t6", name: "PIP Template", category: "Talent", uses: 18, updated: "Jan 28, 2025" },
];

type Signature = {
  id: string;
  document: string;
  signer: string;
  status: "Awaiting" | "Signed" | "Declined" | "Expired";
  sent: string;
  expires: string;
};

const SIGNATURES: Signature[] = [
  { id: "s1", document: "Vendor MSA — Acme Co.pdf", signer: "Alex Morgan", status: "Awaiting", sent: "Apr 12, 2025", expires: "Apr 26, 2025" },
  { id: "s2", document: "Offer Letter — Lena Park.pdf", signer: "Lena Park", status: "Awaiting", sent: "Apr 11, 2025", expires: "Apr 25, 2025" },
  { id: "s3", document: "Employment Contract — Ravi D.pdf", signer: "Ravi Deshpande", status: "Signed", sent: "Apr 09, 2025", expires: "Apr 23, 2025" },
  { id: "s4", document: "Q1 Board Resolution.pdf", signer: "Jordan Ellis", status: "Signed", sent: "Apr 08, 2025", expires: "Apr 22, 2025" },
  { id: "s5", document: "NDA — Contractor X.pdf", signer: "Maya Cohen", status: "Awaiting", sent: "Apr 14, 2025", expires: "Apr 28, 2025" },
  { id: "s6", document: "Stock Option Grant.pdf", signer: "Marcus Reid", status: "Awaiting", sent: "Apr 13, 2025", expires: "Apr 27, 2025" },
  { id: "s7", document: "Property Lease Addendum.pdf", signer: "Felipe Costa", status: "Declined", sent: "Apr 06, 2025", expires: "Apr 20, 2025" },
  { id: "s8", document: "Old Service Agreement.pdf", signer: "Diego Torres", status: "Expired", sent: "Mar 10, 2025", expires: "Mar 24, 2025" },
];

const SIG_TONE: Record<Signature["status"], "warning" | "success" | "destructive" | "secondary"> = {
  Awaiting: "warning",
  Signed: "success",
  Declined: "destructive",
  Expired: "secondary",
};

/* ----------------------------------------------------------------------------
 * Helpers
 * -------------------------------------------------------------------------- */

function fmtDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/* ----------------------------------------------------------------------------
 * Signature columns (static — not Document CRUD)
 * -------------------------------------------------------------------------- */

const sigColumns: Column<Signature>[] = [
  {
    key: "document",
    header: "Document",
    sortValue: (r) => r.document,
    cell: (r) => (
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-destructive/10 text-destructive ring-1 ring-destructive/20">
          <FileText className="h-4 w-4" />
        </div>
        <span className="font-medium text-foreground">{r.document}</span>
      </div>
    ),
  },
  {
    key: "signer",
    header: "Signer",
    sortValue: (r) => r.signer,
    cell: (r) => (
      <div className="flex items-center gap-2">
        <Avatar name={r.signer} size="xs" />
        <span className="text-[13px]">{r.signer}</span>
      </div>
    ),
  },
  {
    key: "status",
    header: "Status",
    sortValue: (r) => r.status,
    cell: (r) => <Badge variant={SIG_TONE[r.status]} dot>{r.status}</Badge>,
  },
  {
    key: "sent",
    header: "Sent",
    sortValue: (r) => r.sent,
    cell: (r) => <span className="tabular-nums text-[13px]">{r.sent}</span>,
  },
  {
    key: "expires",
    header: "Expires",
    sortValue: (r) => r.expires,
    cell: (r) => <span className="tabular-nums text-[13px] text-muted-foreground">{r.expires}</span>,
  },
  {
    key: "actions",
    header: "Actions",
    align: "right",
    hideable: false,
    cell: (r) => (
      <div className="flex items-center justify-end gap-1">
        {r.status === "Awaiting" && (
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success(`Opening ${r.document} for signature…`)}>
            <FileText className="h-3.5 w-3.5" /> Sign
          </Button>
        )}
        <RowActions items={RowActionPresets.generic(r.document)} />
      </div>
    ),
  },
];

/* ----------------------------------------------------------------------------
 * Module
 * -------------------------------------------------------------------------- */

export function DocumentsModule() {
  const [view, setView] = React.useState<"grid" | "list">("grid");

  // ─── TanStack Query data ────────────────────────────────────
  const { items: documents, isLoading } = useDocuments();

  // ─── KPI stats (computed from live data) ────────────────────
  const sharedCount = documents.filter((d) => d.visibility !== "private").length;
  const pendingReview = documents.filter((d) => d.requireSignature).length;

  // Filtered views
  const myDocs = documents.filter((d) => d.owner === "Tom Walsh" || d.owner === "Priya Patel" || d.owner === "Sarah Chen");
  const sharedDocs = documents.filter((d) => d.visibility !== "private");

  return (
    <ModuleScaffold>
      <PageHeader
        title="Documents"
        description={`${documents.length} centralized document repository`}
        icon={<FileText className="h-5 w-5" />}
        breadcrumbs={[{ label: "Resources" }, { label: "Documents" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("New folder dialog opened")}>
              <FolderPlus className="h-4 w-4" /> New folder
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Share dialog opened")}>
              <Share2 className="h-4 w-4" /> Share
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("upload-document")}>
              <Upload className="h-4 w-4" /> Upload
            </Button>
          </React.Fragment>
        }
      />

      {/* KPI row — computed from live data */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Documents" value={isLoading ? "—" : documents.length} change={6} changeLabel="vs last month" icon={Files} tone="primary" />
        <StatCard label="Shared" value={isLoading ? "—" : sharedCount} change={12} changeLabel="vs last month" icon={Share2} tone="info" />
        <StatCard label="Pending Review" value={isLoading ? "—" : pendingReview} icon={Clock} tone="warning"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">{pendingReview} awaiting signature</span>
              <button className="font-medium text-primary hover:underline">Review →</button>
            </div>
          }
        />
        <StatCard label="Storage Used" value="4.2 GB" change={8} changeLabel="of 50 GB" icon={HardDrive} tone="success" />
      </div>

      <Tabs defaultValue="all" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="all"><Files className="h-3.5 w-3.5" /> All</TabsTrigger>
          <TabsTrigger value="mine"><FileText className="h-3.5 w-3.5" /> My Documents</TabsTrigger>
          <TabsTrigger value="shared"><Share2 className="h-3.5 w-3.5" /> Shared</TabsTrigger>
          <TabsTrigger value="templates"><FileType className="h-3.5 w-3.5" /> Templates</TabsTrigger>
          <TabsTrigger value="esign"><FileText className="h-3.5 w-3.5" /> E-Signatures</TabsTrigger>
        </TabsList>

        {/* ALL — file browser */}
        <TabsContent value="all">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_1fr]">
            {/* Folder tree sidebar */}
            <Card className="lg:sticky lg:top-6 lg:self-start">
              <CardHeader className="pb-3">
                <CardTitle className="text-[14px]">Folders</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <nav className="space-y-1">
                  <button className="flex w-full items-center justify-between rounded-lg bg-primary/10 px-2.5 py-1.5 text-[13px] font-medium text-primary">
                    <span className="flex items-center gap-2">
                      <FolderOpen className="h-4 w-4" />
                      All Documents
                    </span>
                    <span className="tabular-nums">{documents.length}</span>
                  </button>
                  {FOLDERS.map((f) => (
                    <button
                      key={f.id}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] text-muted-foreground transition-colors hover:bg-muted/40 hover:text-foreground"
                    >
                      <span className="flex items-center gap-2">
                        <f.icon className="h-4 w-4" />
                        {f.name}
                      </span>
                      <span className="tabular-nums">{f.count}</span>
                    </button>
                  ))}
                </nav>
              </CardContent>
            </Card>

            {/* File browser right side */}
            <Card className="min-w-0">
              <CardHeader className="flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle className="text-[14px]">All Documents</CardTitle>
                  <CardDescription className="text-[12px]">{documents.length} files</CardDescription>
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
                ) : documents.length === 0 ? (
                  <EmptyState
                    icon={Files}
                    title="No documents found"
                    description="Upload a document to get started."
                    primaryLabel="Upload"
                    primaryAction={() => openActionById("upload-document")}
                  />
                ) : view === "grid" ? (
                  <DocGrid docs={documents} />
                ) : (
                  <DocList docs={documents} />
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
              <CardDescription>Documents others have shared with you</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex items-center justify-center py-16">
                  <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
                </div>
              ) : sharedDocs.length === 0 ? (
                <EmptyState
                  icon={Share2}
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
        <TabsContent value="templates">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TEMPLATES.map((t) => (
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
                    <span>{t.uses} uses</span>
                    <span>Updated {t.updated}</span>
                  </div>
                </CardContent>
                <CardFooter className="gap-2">
                  <Button variant="outline" size="sm" className="flex-1 gap-1.5" onClick={() => toast.success(`Previewing ${t.name}…`)}>
                    <FileText className="h-3.5 w-3.5" /> Preview
                  </Button>
                  <Button variant="gradient" size="sm" className="flex-1 gap-1.5" onClick={() => toast.success(`New doc from ${t.name} template…`)}>
                    Use template
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* E-SIGNATURES */}
        <TabsContent value="esign">
          <Card>
            <CardHeader>
              <CardTitle>E-Signatures</CardTitle>
              <CardDescription>Documents pending or completed signature</CardDescription>
            </CardHeader>
            <CardContent>
              <DataTable<Signature>
                columns={sigColumns}
                data={SIGNATURES}
                getRowId={(r) => r.id}
                searchKeys={["document", "signer"]}
                searchPlaceholder="Search documents..."
                pageSize={8}
                defaultSort={{ key: "sent", dir: "desc" }}
                bulkActions={[
                  { label: "Send reminder", onClick: (sel) => toast.success(`Reminder sent for ${sel.length} document${sel.length > 1 ? "s" : ""}`) },
                  { label: "Export", onClick: () => quickExport("esignatures") },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

/* ----------------------------------------------------------------------------
 * Subcomponents
 * -------------------------------------------------------------------------- */

function DocGrid({ docs }: { docs: Document[] }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {docs.map((doc) => {
        const meta = getFileMeta(doc.fileType);
        const Icon = meta.icon;
        return (
          <div
            key={doc.id}
            className="group flex flex-col gap-3 rounded-xl border border-border bg-card p-4 transition-all hover:border-primary/30 hover:shadow-premium-lg"
          >
            <div className="flex items-start justify-between">
              <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl ring-1", meta.tone)}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="flex items-center gap-0.5">
                {doc.requireSignature && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />}
                <div onClick={(e) => e.stopPropagation()}>
                  <EntityRowActions
                    entity="documents"
                    id={doc.id}
                    name={doc.name}
                    editActionId="upload-document"
                  />
                </div>
              </div>
            </div>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-foreground" title={doc.name}>
                {doc.name}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {doc.folder} · {meta.label} · {doc.size}
              </p>
            </div>
            <div className="mt-auto flex items-center justify-between border-t border-border pt-3">
              {doc.tags.length > 0 ? (
                <AvatarGroup
                  names={doc.tags.slice(0, 3).map((t) => ({ name: t }))}
                  max={3}
                  size="xs"
                />
              ) : (
                <span className="text-[11px] text-muted-foreground">{doc.visibility}</span>
              )}
              <span className="text-[11px] tabular-nums text-muted-foreground">{fmtDate(doc.uploadedDate)}</span>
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
                      <p className="truncate text-[13px] font-medium text-foreground" title={doc.name}>
                        {doc.name}
                      </p>
                      <p className="text-[11px] text-muted-foreground">{doc.folder}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    <Avatar name={doc.owner} size="xs" />
                    <span className="text-[12px] text-muted-foreground">{doc.owner}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-[12px] tabular-nums text-muted-foreground">{fmtDate(doc.uploadedDate)}</td>
                <td className="px-4 py-3 text-right text-[12px] tabular-nums text-muted-foreground">{doc.size}</td>
                <td className="px-4 py-3">
                  {doc.tags.length > 0 ? (
                    <AvatarGroup names={doc.tags.slice(0, 3).map((s) => ({ name: s }))} max={3} size="xs" />
                  ) : (
                    <span className="text-[11px] text-muted-foreground">{doc.visibility}</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-0.5">
                    {doc.requireSignature && <Badge variant="warning" size="sm">Review</Badge>}
                    {!doc.requireSignature && <Badge variant="success" size="sm" dot>Approved</Badge>}
                    <Button variant="ghost" size="icon-sm" aria-label="Download" onClick={() => quickExport("document")}>
                      <Download className="h-4 w-4" />
                    </Button>
                    <div onClick={(e) => e.stopPropagation()}>
                      <EntityRowActions
                        entity="documents"
                        id={doc.id}
                        name={doc.name}
                        editActionId="upload-document"
                      />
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
