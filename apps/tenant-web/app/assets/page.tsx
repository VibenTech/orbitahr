"use client"

import { useState } from "react"
import { useDebounce } from "@/lib/hooks/use-debounce"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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

const STATUS_STYLE: Record<string, { color: string; icon: typeof CheckCircle2; labelKey: string }> = {
  AVAILABLE:   { color: 'bg-green-100 text-green-800',  icon: CheckCircle2, labelKey: 'assets.status.available' },
  ASSIGNED:    { color: 'bg-blue-100 text-blue-800',    icon: UserCheck,    labelKey: 'assets.status.assigned' },
  MAINTENANCE: { color: 'bg-yellow-100 text-yellow-800', icon: Wrench,       labelKey: 'assets.status.maintenance' },
  RETIRED:     { color: 'bg-gray-100 text-gray-800',    icon: Archive,      labelKey: 'assets.status.retired' },
  LOST:        { color: 'bg-red-100 text-red-800',      icon: AlertCircle,  labelKey: 'assets.status.lost' },
}

const CONDITION_COLORS: Record<string, string> = {
  EXCELLENT: 'bg-emerald-100 text-emerald-800',
  GOOD:      'bg-green-100 text-green-800',
  FAIR:      'bg-yellow-100 text-yellow-800',
  POOR:      'bg-orange-100 text-orange-800',
  DAMAGED:   'bg-red-100 text-red-800',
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Package className="h-6 w-6 text-primary" />
            {t("assets.title")}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {isAdminOrHR ? t("assets.subtitleManage") : t("assets.subtitleView")}
          </p>
        </div>
        {canCreate && (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            {t("assets.newAsset")}
          </Button>
        )}
      </div>

      {/* Stats */}
      {canManage && stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {Object.entries(STATUS_STYLE).map(([key, cfg]) => {
            const Icon = cfg.icon
            const count = stats[key.toLowerCase() as keyof typeof stats] ?? 0
            return (
              <Card key={key} className="cursor-pointer hover:shadow-sm transition-shadow" onClick={() => { setStatusFilter(key); setPage(1) }}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-muted-foreground">{t(cfg.labelKey)}</p>
                      <p className="text-2xl font-bold">{count}</p>
                    </div>
                    <Icon className="h-6 w-6 text-muted-foreground" />
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t("assets.searchPlaceholder")}
            className="pl-9"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
          />
        </div>
        {canManage && (
          <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1) }}>
            <SelectTrigger className="w-full sm:w-44">
              <SelectValue placeholder={t("assets.allStatuses")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">{t("assets.allStatuses")}</SelectItem>
              {Object.entries(STATUS_STYLE).map(([k, v]) => (
                <SelectItem key={k} value={k}>{t(v.labelKey)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Asset Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
              {t("assets.loading")}
            </div>
          ) : assets.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 gap-2 text-muted-foreground">
              <Package className="h-10 w-10 opacity-30" />
              <p className="text-sm">{t("assets.empty")}</p>
              {isAdminOrHR && (
                <Button size="sm" variant="outline" onClick={() => setCreateOpen(true)}>
                  <Plus className="h-3.5 w-3.5 mr-1.5" />
                  {t("assets.addFirst")}
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">{t("assets.colAsset")}</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden md:table-cell">{t("assets.colCategory")}</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">{t("assets.colStatus")}</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden lg:table-cell">{t("assets.colCondition")}</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden xl:table-cell">{t("assets.colAssigned")}</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground">{t("assets.colActions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {assets.map((asset: any) => {
                    const statusCfg = STATUS_STYLE[asset.status] ?? { labelKey: '', color: 'bg-gray-100 text-gray-800', icon: HelpCircle }
                    return (
                      <tr key={asset.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3">
                          <div>
                            <p className="font-medium">{asset.name}</p>
                            <p className="text-xs text-muted-foreground font-mono">{asset.assetTag}</p>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">{asset.category}</td>
                        <td className="px-4 py-3">
                          <Badge className={statusCfg.color} variant="secondary">
                            {statusCfg.labelKey ? t(statusCfg.labelKey) : asset.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 hidden lg:table-cell">
                          <Badge className={CONDITION_COLORS[asset.condition] ?? 'bg-gray-100 text-gray-800'} variant="secondary">
                            {t(`assets.condition.${asset.condition.toLowerCase()}`, { defaultValue: asset.condition })}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 hidden xl:table-cell">
                          {asset.assignedTo ? (
                            <div className="flex items-center gap-2">
                              <Avatar className="h-6 w-6">
                                <AvatarImage src={asset.assignedTo.avatar} alt={`${asset.assignedTo.firstName} ${asset.assignedTo.lastName} avatar`} />
                                <AvatarFallback className="text-[10px]">
                                  {asset.assignedTo.firstName?.[0]}{asset.assignedTo.lastName?.[0]}
                                </AvatarFallback>
                              </Avatar>
                              <span className="text-sm">{asset.assignedTo.firstName} {asset.assignedTo.lastName}</span>
                            </div>
                          ) : (
                            <span className="text-muted-foreground text-xs">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <DropdownMenu modal={false}>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                aria-label={t("assets.openActions", { name: asset.name ?? asset.id })}
                              >
                                <MoreHorizontal className="h-4 w-4" aria-hidden />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => setDetailAssetId(asset.id)}>
                                <Eye className="h-4 w-4 mr-2" />
                                {t("assets.viewDetails")}
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => setBarcodeAsset(asset)}>
                                <QrCode className="h-4 w-4 mr-2" />
                                {t("assets.barcode")}
                              </DropdownMenuItem>
                              {canManage && (
                                <>
                                  <DropdownMenuSeparator />
                                  {!asset.assignedToId && asset.status === 'AVAILABLE' && (
                                    <DropdownMenuItem onClick={() => setAssignAsset(asset)}>
                                      <UserCheck className="h-4 w-4 mr-2" />
                                      {t("assets.assign")}
                                    </DropdownMenuItem>
                                  )}
                                  {asset.assignedToId && (
                                    <DropdownMenuItem onClick={() => unassign.mutate({ id: asset.id })}>
                                      <UserMinus className="h-4 w-4 mr-2" />
                                      {t("assets.unassign")}
                                    </DropdownMenuItem>
                                  )}
                                  {(canEdit || canDelete) && (
                                    <>
                                      {canEdit && (
                                        <DropdownMenuItem onClick={() => setEditAsset(asset)}>
                                          <Pencil className="h-4 w-4 mr-2" />
                                          {t("assets.edit")}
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
                                            <Trash2 className="h-4 w-4 mr-2" />
                                            {t("common.delete")}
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
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            {t("common.showing_range", {
              start: ((page - 1) * (pagination.limit ?? 15)) + 1,
              end: Math.min(page * (pagination.limit ?? 15), pagination.total),
              total: pagination.total,
            })}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>{t("common.previous")}</Button>
            <Button variant="outline" size="sm" disabled={page >= pagination.totalPages} onClick={() => setPage(p => p + 1)}>{t("common.next")}</Button>
          </div>
        </div>
      )}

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

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={(v) => !v && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("assets.deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("assets.deleteDesc")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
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
