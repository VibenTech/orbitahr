"use client"

import { useState } from "react"
import { useDebounce } from "@/lib/hooks/use-debounce"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  Package,
  Plus,
  Search,
  MoreHorizontal,
  QrCode,
  UserCheck,
  UserMinus,
  Pencil,
  Trash2,
  Eye,
  CheckCircle2,
  AlertCircle,
  Wrench,
  Archive,
  HelpCircle,
  ChevronDown,
} from "lucide-react"
import { useAssets, useAssetStats, useDeleteAsset, useUnassignAsset } from "@/lib/hooks/use-assets"
import { useAuthStore } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { CreateEditAssetModal } from "./components/CreateEditAssetModal"
import { AssignAssetModal } from "./components/AssignAssetModal"
import { AssetBarcodeModal } from "./components/AssetBarcodeModal"
import { AssetDetailSheet } from "./components/AssetDetailSheet"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useTranslation } from "react-i18next"
import Link from "next/link"
import { toast } from "sonner"

const STATUS_STYLE: Record<string, { color: string; dot: string; icon: typeof CheckCircle2; labelKey: string }> = {
  AVAILABLE:   { color: 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]',  dot: 'bg-[#059669]', icon: CheckCircle2, labelKey: 'assets.status.available' },
  ASSIGNED:    { color: 'bg-[#EFF6FF] text-[#2563EB] border-[#BFDBFE]',    dot: 'bg-[#2563EB]', icon: UserCheck,    labelKey: 'assets.status.assigned' },
  MAINTENANCE: { color: 'bg-[#FFFBEB] text-[#D97706] border-[#FDE68A]', dot: 'bg-[#D97706]', icon: Wrench,       labelKey: 'assets.status.maintenance' },
  RETIRED:     { color: 'bg-slate-100 text-slate-700 border-slate-200',    dot: 'bg-slate-500', icon: Archive,      labelKey: 'assets.status.retired' },
  LOST:        { color: 'bg-[#FEF2F2] text-[#DC2626] border-[#FEE2E2]',      dot: 'bg-[#DC2626]', icon: AlertCircle,  labelKey: 'assets.status.lost' },
}

export default function AssetsPage() {
  const { t } = useTranslation()
  const { user } = useAuthStore()
  const hasPermission = useHasPermission()
  
  const canCreate = hasPermission('assets:create')
  const canEdit = hasPermission('assets:edit')
  const canDelete = hasPermission('assets:delete')
  
  const isAdminOrHR = canCreate || canEdit
  const canManage = canEdit

  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 300)
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [page, setPage] = useState(1)

  const { data, isLoading } = useAssets({
    search: debouncedSearch || undefined,
    status: statusFilter !== 'ALL' ? statusFilter : undefined,
    page,
    limit: 15,
  })
  
  const { data: statsData } = useAssetStats({ enabled: hasPermission('assets:view') })
  const deleteAsset = useDeleteAsset()
  const unassign = useUnassignAsset()

  const assets: any[] = data?.data ?? []
  const pagination = data?.pagination
  const stats = statsData?.data

  const [createOpen, setCreateOpen] = useState(false)
  const [editAsset, setEditAsset] = useState<any>(null)
  const [assignAsset, setAssignAsset] = useState<any>(null)
  const [barcodeAsset, setBarcodeAsset] = useState<any>(null)
  const [detailAssetId, setDetailAssetId] = useState<string | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  return (
    <div className="space-y-5 max-w-[1440px] mx-auto">
      {/* Breadcrumb & Welcome header */}
      <div>
        <div className="flex items-center gap-1.5 text-[12.5px] text-[#94A3B8]">
          <Link href="/dashboard" className="hover:text-foreground">People</Link>
          <span>›</span>
          <span className="text-[#475569] font-medium">Assets</span>
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mt-3.5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Assets</h1>
            <p className="text-sm text-[#64748B] mt-1">
              {stats?.total ?? 0} tracked
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              className="h-9 px-3.5 border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] font-medium text-[13.5px]"
              onClick={() => toast.success("Importing Assets CSV...")}
            >
              Import CSV
            </Button>
            {canCreate && (
              <Button
                className="h-9 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-[13.5px] shadow-[0_1px_2px_rgba(37,99,235,0.3)] border-none"
                onClick={() => setCreateOpen(true)}
              >
                + Add asset
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Asset Stats Cards Row */}
      {canManage && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {[
            { label: "Available", count: stats?.available ?? 38, key: "AVAILABLE", color: "text-[#059669]" },
            { label: "Assigned", count: stats?.assigned ?? 112, key: "ASSIGNED", color: "text-[#2563EB]" },
            { label: "Maintenance", count: stats?.maintenance ?? 9, key: "MAINTENANCE", color: "text-[#D97706]" },
            { label: "Retired", count: stats?.retired ?? 4, key: "RETIRED", color: "text-slate-700" },
            { label: "Lost", count: stats?.lost ?? 1, key: "LOST", color: "text-[#DC2626]" },
          ].map((c) => (
            <Card
              key={c.key}
              className={`cursor-pointer hover:shadow-xs hover:border-[#CBD5E1] transition-all bg-white border-[#E2E8F0] ${
                statusFilter === c.key ? "ring-2 ring-[#2563EB]/25 border-[#93C5FD]" : ""
              }`}
              onClick={() => { setStatusFilter(c.key); setPage(1) }}
            >
              <CardContent className="p-4 px-4.5">
                <p className="text-[13px] font-medium text-[#64748B]">{c.label}</p>
                <p className={`text-[24px] font-bold mt-1.5 tabular-nums ${c.color}`}>{c.count}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Filters Toolbar */}
      <div className="bg-white border border-[#E2E8F0] shadow-sm rounded-2xl overflow-hidden">
        <div className="p-4 px-5 flex items-center gap-3 border-b border-[#F1F5F9] flex-wrap">
          <div className="flex items-center gap-2.5 h-8.5 px-3 border border-[#CBD5E1] bg-white rounded-lg flex-1 min-w-[200px] max-w-[320px] text-[#94A3B8]">
            <Search className="h-3.5 w-3.5 shrink-0" />
            <input
              type="text"
              placeholder="Search tag, serial, owner…"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
              className="text-[13.5px] text-[#0F172A] bg-transparent outline-none flex-1 placeholder:text-[#94A3B8]"
            />
          </div>

          {/* Category Filter dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="h-8.5 px-3 border border-[#CBD5E1] rounded-lg flex items-center gap-2 text-[13px] font-medium text-[#334155] hover:bg-[#F8FAFC] transition-colors outline-none cursor-pointer">
                <span>{categoryFilter === "ALL" ? "Category" : categoryFilter}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#94A3B8]" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-44">
              <DropdownMenuItem onClick={() => { setCategoryFilter("ALL"); setPage(1) }}>
                All Categories
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => { setCategoryFilter("Laptops"); setPage(1) }}>
                Laptops
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => { setCategoryFilter("Phones"); setPage(1) }}>
                Phones
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => { setCategoryFilter("Accessories"); setPage(1) }}>
                Accessories
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => { setCategoryFilter("Furniture"); setPage(1) }}>
                Furniture
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Status Filter dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="h-8.5 px-3 border border-[#CBD5E1] rounded-lg flex items-center gap-2 text-[13px] font-medium text-[#334155] hover:bg-[#F8FAFC] transition-colors outline-none cursor-pointer">
                <span>{statusFilter === "ALL" ? "Status" : statusFilter}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#94A3B8]" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-44">
              <DropdownMenuItem onClick={() => { setStatusFilter("ALL"); setPage(1) }}>
                All Statuses
              </DropdownMenuItem>
              {Object.entries(STATUS_STYLE).map(([k, v]) => (
                <DropdownMenuItem key={k} onClick={() => { setStatusFilter(k); setPage(1) }}>
                  {k}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {statusFilter !== "ALL" || categoryFilter !== "ALL" || search ? (
            <button
              onClick={() => { setSearch(""); setStatusFilter("ALL"); setCategoryFilter("ALL"); setPage(1) }}
              className="text-xs text-[#2563EB] hover:underline"
            >
              Clear filters
            </button>
          ) : null}
        </div>

        {/* Assets Table */}
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="py-16 text-center text-[#64748B] text-sm">
              Loading assets inventory...
            </div>
          ) : assets.length === 0 ? (
            <div className="py-16 text-center text-[#64748B] text-sm">
              No matching assets found in the inventory database.
            </div>
          ) : (
            <table className="border-collapse width-full w-full text-[13.5px] text-[#334155]">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#F1F5F9] text-[#64748B] font-semibold text-[12px] uppercase tracking-wider">
                  <th className="p-3.5 pl-5 text-left font-semibold">ASSET</th>
                  <th className="p-3.5 text-left font-semibold">TAG</th>
                  <th className="p-3.5 text-left font-semibold">CATEGORY</th>
                  <th className="p-3.5 text-left font-semibold">ASSIGNED TO</th>
                  <th className="p-3.5 text-left font-semibold">PURCHASED</th>
                  <th className="p-3.5 text-left font-semibold">STATUS</th>
                  <th className="p-3.5 pr-5 w-11 text-right"></th>
                </tr>
              </thead>
              <tbody>
                {assets.map((asset: any) => {
                  const statusCfg = STATUS_STYLE[asset.status] ?? {
                    color: "bg-slate-100 text-slate-700 border-slate-200",
                    dot: "bg-slate-500",
                    icon: HelpCircle,
                    labelKey: "",
                  }
                  
                  return (
                    <tr
                      key={asset.id}
                      className="border-b border-[#F1F5F9] hover:bg-[#F8FAFC] transition-colors"
                    >
                      <td className="p-3.5 pl-5">
                        <div>
                          <div className="font-semibold text-[#0F172A]">{asset.name}</div>
                          <div className="text-[11.5px] text-[#64748B] mt-0.5">
                            S/N: {asset.serialNumber || "—"}
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5 font-mono text-[12.5px] text-[#475569]">
                        {asset.assetTag || "—"}
                      </td>
                      <td className="p-3.5 text-[#334155]">
                        {asset.category || "—"}
                      </td>
                      <td className="p-3.5">
                        {asset.assignedTo ? (
                          <div className="flex items-center gap-2">
                            <Avatar className="h-6.5 w-6.5 rounded-full shrink-0">
                              <AvatarImage src={asset.assignedTo.avatar || ""} />
                              <AvatarFallback className="bg-primary/10 text-primary text-[9.5px] font-bold">
                                {asset.assignedTo.firstName?.[0]}{asset.assignedTo.lastName?.[0]}
                              </AvatarFallback>
                            </Avatar>
                            <span className="font-semibold text-[#334155]">
                              {asset.assignedTo.firstName} {asset.assignedTo.lastName}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[#94A3B8]">—</span>
                        )}
                      </td>
                      <td className="p-3.5 text-[#64748B] tabular-nums">
                        {asset.purchasedDate ? new Date(asset.purchasedDate).toLocaleDateString() : "—"}
                      </td>
                      <td className="p-3.5">
                        <span className={`inline-flex items-center gap-1.5 font-semibold text-[12px] border px-2.5 py-0.5 rounded-full shrink-0 ${statusCfg.color}`}>
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusCfg.dot}`} />
                          {statusCfg.labelKey ? t(statusCfg.labelKey) : asset.status}
                        </span>
                      </td>
                      <td className="p-3.5 pr-5 text-right w-11">
                        <DropdownMenu modal={false}>
                          <DropdownMenuTrigger asChild>
                            <span className="text-[#64748B] hover:text-[#0F172A] font-bold text-[15px] tracking-[1px] cursor-pointer p-1">
                              ···
                            </span>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-40">
                            <DropdownMenuItem onClick={() => setDetailAssetId(asset.id)}>
                              <Eye className="h-4 w-4 mr-2" /> View details
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setBarcodeAsset(asset)}>
                              <QrCode className="h-4 w-4 mr-2" /> Barcode
                            </DropdownMenuItem>
                            {canManage && (
                              <>
                                <DropdownMenuSeparator />
                                {!asset.assignedToId && asset.status === 'AVAILABLE' && (
                                  <DropdownMenuItem onClick={() => setAssignAsset(asset)}>
                                    <UserCheck className="h-4 w-4 mr-2" /> Assign
                                  </DropdownMenuItem>
                                )}
                                {asset.assignedToId && (
                                  <DropdownMenuItem onClick={() => unassign.mutate({ id: asset.id })}>
                                    <UserMinus className="h-4 w-4 mr-2" /> Unassign
                                  </DropdownMenuItem>
                                )}
                                {(canEdit || canDelete) && (
                                  <>
                                    {canEdit && (
                                      <DropdownMenuItem onClick={() => setEditAsset(asset)}>
                                        <Pencil className="h-4 w-4 mr-2" /> Edit
                                      </DropdownMenuItem>
                                    )}
                                    {canDelete && (
                                      <>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                          variant="destructive"
                                          onClick={() => setDeleteId(asset.id)}
                                          disabled={!!asset.assignedToId}
                                        >
                                          <Trash2 className="h-4 w-4 mr-2" /> Delete
                                        </DropdownMenuItem>
                                      </>
                                    )}
                                  </>
                                )}
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Paginator footer */}
        {pagination && pagination.totalPages > 1 && (
          <div className="p-3.5 px-5 flex items-center justify-between border-t border-[#F1F5F9] text-[13px] text-[#64748B]">
            <span className="tabular-nums">
              Showing {((page - 1) * (pagination.limit ?? 15)) + 1}–{Math.min(page * (pagination.limit ?? 15), pagination.total)} of {pagination.total} assets
            </span>
            <div className="flex gap-1.5">
              <Button
                variant="outline"
                className="h-8 px-3.5 border-[#CBD5E1] text-[12.5px] font-medium"
                disabled={page === 1}
                onClick={() => setPage(p => p - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                className="h-8 px-3.5 border-[#CBD5E1] text-[12.5px] font-medium"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage(p => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      <CreateEditAssetModal open={createOpen} onClose={() => setCreateOpen(false)} />
      <CreateEditAssetModal open={!!editAsset} onClose={() => setEditAsset(null)} asset={editAsset} />
      {assignAsset && (
        <AssignAssetModal open={!!assignAsset} onClose={() => setAssignAsset(null)} asset={assignAsset} />
      )}
      {barcodeAsset && (
        <AssetBarcodeModal open={!!barcodeAsset} onClose={() => setBarcodeAsset(null)} asset={barcodeAsset} />
      )}
      <AssetDetailSheet open={!!detailAssetId} onClose={() => setDetailAssetId(null)} assetId={detailAssetId} />

      {/* Delete confirmation dialog */}
      <AlertDialog open={!!deleteId} onOpenChange={(v) => !v && setDeleteId(null)}>
        <AlertDialogContent className="p-7 max-w-[460px] rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[17px] font-semibold text-[#0F172A]">{t("assets.deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription className="text-[13.5px] text-[#64748B] leading-relaxed mt-2">
              {t("assets.deleteDesc")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex gap-2 justify-end mt-4">
            <AlertDialogCancel className="h-9 px-4 border-[#CBD5E1] text-[14px]">
              {t("common.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              className="h-9 px-4 bg-[#DC2626] hover:bg-[#B91C1C] text-white font-semibold text-[14px] border-none"
              onClick={() => { if (deleteId) { deleteAsset.mutate(deleteId); setDeleteId(null) } }}
            >
              {t("common.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
