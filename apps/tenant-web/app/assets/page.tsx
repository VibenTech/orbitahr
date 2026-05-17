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

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  AVAILABLE:   { label: 'Available',   color: 'bg-green-100 text-green-800',  icon: CheckCircle2 },
  ASSIGNED:    { label: 'Assigned',    color: 'bg-blue-100 text-blue-800',    icon: UserCheck    },
  MAINTENANCE: { label: 'Maintenance', color: 'bg-yellow-100 text-yellow-800', icon: Wrench       },
  RETIRED:     { label: 'Retired',     color: 'bg-gray-100 text-gray-800',    icon: Archive      },
  LOST:        { label: 'Lost',        color: 'bg-red-100 text-red-800',      icon: AlertCircle  },
}

const CONDITION_COLORS: Record<string, string> = {
  EXCELLENT: 'bg-emerald-100 text-emerald-800',
  GOOD:      'bg-green-100 text-green-800',
  FAIR:      'bg-yellow-100 text-yellow-800',
  POOR:      'bg-orange-100 text-orange-800',
  DAMAGED:   'bg-red-100 text-red-800',
}

export default function AssetsPage() {
  const { user } = useAuthStore()
  const role = user?.role ?? 'EMPLOYEE'
  const isAdminOrHR = role === 'ADMIN' || role === 'HR'
  const canManage = role === 'ADMIN' || role === 'HR' || role === 'MANAGER'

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
  const { data: statsData } = useAssetStats()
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
            Asset Management
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {isAdminOrHR
              ? 'Track, assign, and manage company assets'
              : 'View assets assigned to you'}
          </p>
        </div>
        {isAdminOrHR && (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            New Asset
          </Button>
        )}
      </div>

      {/* Stats */}
      {canManage && stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {Object.entries(STATUS_CONFIG).map(([key, cfg]) => {
            const Icon = cfg.icon
            const count = stats[key.toLowerCase() as keyof typeof stats] ?? 0
            return (
              <Card key={key} className="cursor-pointer hover:shadow-sm transition-shadow" onClick={() => { setStatusFilter(key); setPage(1) }}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-muted-foreground">{cfg.label}</p>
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
            placeholder="Search by name, tag, or serial number..."
            className="pl-9"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
          />
        </div>
        {canManage && (
          <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1) }}>
            <SelectTrigger className="w-full sm:w-44">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              {Object.entries(STATUS_CONFIG).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v.label}</SelectItem>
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
              Loading assets...
            </div>
          ) : assets.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 gap-2 text-muted-foreground">
              <Package className="h-10 w-10 opacity-30" />
              <p className="text-sm">No assets found</p>
              {isAdminOrHR && (
                <Button size="sm" variant="outline" onClick={() => setCreateOpen(true)}>
                  <Plus className="h-3.5 w-3.5 mr-1.5" />
                  Add your first asset
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Asset</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden md:table-cell">Category</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Status</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden lg:table-cell">Condition</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground hidden xl:table-cell">Assigned To</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {assets.map((asset: any) => {
                    const statusCfg = STATUS_CONFIG[asset.status] ?? { label: asset.status, color: 'bg-gray-100 text-gray-800', icon: HelpCircle }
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
                            {statusCfg.label}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 hidden lg:table-cell">
                          <Badge className={CONDITION_COLORS[asset.condition] ?? 'bg-gray-100 text-gray-800'} variant="secondary">
                            {asset.condition.charAt(0) + asset.condition.slice(1).toLowerCase()}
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
                                aria-label={`Open actions for asset ${asset.name ?? asset.id}`}
                              >
                                <MoreHorizontal className="h-4 w-4" aria-hidden />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => setDetailAssetId(asset.id)}>
                                <Eye className="h-4 w-4 mr-2" />
                                View Details
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => setBarcodeAsset(asset)}>
                                <QrCode className="h-4 w-4 mr-2" />
                                Barcode / Label
                              </DropdownMenuItem>
                              {canManage && (
                                <>
                                  <DropdownMenuSeparator />
                                  {!asset.assignedToId && asset.status === 'AVAILABLE' && (
                                    <DropdownMenuItem onClick={() => setAssignAsset(asset)}>
                                      <UserCheck className="h-4 w-4 mr-2" />
                                      Assign to Employee
                                    </DropdownMenuItem>
                                  )}
                                  {asset.assignedToId && (
                                    <DropdownMenuItem onClick={() => unassign.mutate({ id: asset.id })}>
                                      <UserMinus className="h-4 w-4 mr-2" />
                                      Unassign
                                    </DropdownMenuItem>
                                  )}
                                  {isAdminOrHR && (
                                    <>
                                      <DropdownMenuItem onClick={() => setEditAsset(asset)}>
                                        <Pencil className="h-4 w-4 mr-2" />
                                        Edit Asset
                                      </DropdownMenuItem>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem
                                        variant="destructive"
                                        onClick={() => setDeleteId(asset.id)}
                                        disabled={!!asset.assignedToId}
                                      >
                                        <Trash2 className="h-4 w-4 mr-2" />
                                        Delete
                                      </DropdownMenuItem>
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
            Showing {((page - 1) * (pagination.limit ?? 15)) + 1}–{Math.min(page * (pagination.limit ?? 15), pagination.total)} of {pagination.total}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={page >= pagination.totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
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
            <AlertDialogTitle>Delete Asset?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. The asset and all its history will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { if (deleteId) { deleteAsset.mutate(deleteId); setDeleteId(null) } }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
