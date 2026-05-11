"use client"

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Separator } from "@/components/ui/separator"
import { useAsset } from "@/lib/hooks/use-assets"
import { Loader2, Package, History } from "lucide-react"
import { format } from "date-fns"

const STATUS_COLORS: Record<string, string> = {
  AVAILABLE: 'bg-green-100 text-green-800',
  ASSIGNED: 'bg-blue-100 text-blue-800',
  MAINTENANCE: 'bg-yellow-100 text-yellow-800',
  RETIRED: 'bg-gray-100 text-gray-800',
  LOST: 'bg-red-100 text-red-800',
}

const CONDITION_COLORS: Record<string, string> = {
  EXCELLENT: 'bg-emerald-100 text-emerald-800',
  GOOD: 'bg-green-100 text-green-800',
  FAIR: 'bg-yellow-100 text-yellow-800',
  POOR: 'bg-orange-100 text-orange-800',
  DAMAGED: 'bg-red-100 text-red-800',
}

const ACTION_LABELS: Record<string, string> = {
  CREATED: 'Asset created',
  ASSIGNED: 'Assigned to employee',
  RETURNED: 'Returned / Unassigned',
  STATUS_CHANGED: 'Status changed',
}

interface Props {
  open: boolean
  onClose: () => void
  assetId: string | null
}

export function AssetDetailSheet({ open, onClose, assetId }: Props) {
  const { data, isLoading } = useAsset(assetId ?? '')

  const asset = data?.data

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Package className="h-5 w-5 text-primary" />
            Asset Details
          </SheetTitle>
        </SheetHeader>

        {isLoading && (
          <div className="flex items-center justify-center h-40">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        )}

        {asset && (
          <div className="mt-4 space-y-6">
            {/* Header */}
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold">{asset.name}</h2>
                  <p className="text-sm font-mono text-muted-foreground">{asset.assetTag}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge className={STATUS_COLORS[asset.status] ?? 'bg-gray-100 text-gray-800'} variant="secondary">
                    {asset.status.charAt(0) + asset.status.slice(1).toLowerCase()}
                  </Badge>
                  <Badge className={CONDITION_COLORS[asset.condition] ?? 'bg-gray-100 text-gray-800'} variant="secondary">
                    {asset.condition.charAt(0) + asset.condition.slice(1).toLowerCase()}
                  </Badge>
                </div>
              </div>
              {asset.description && (
                <p className="mt-2 text-sm text-muted-foreground">{asset.description}</p>
              )}
            </div>

            <Separator />

            {/* Details grid */}
            <div className="grid grid-cols-2 gap-3 text-sm">
              <Detail label="Category" value={asset.category} />
              <Detail label="Serial Number" value={asset.serialNumber} />
              <Detail label="Location" value={asset.location} />
              <Detail label="Purchase Date" value={asset.purchaseDate ? format(new Date(asset.purchaseDate), 'MMM d, yyyy') : undefined} />
              <Detail label="Purchase Price" value={asset.purchasePrice != null ? `$${Number(asset.purchasePrice).toLocaleString()}` : undefined} />
              <Detail label="Current Value" value={asset.currentValue != null ? `$${Number(asset.currentValue).toLocaleString()}` : undefined} />
            </div>

            {asset.notes && (
              <>
                <Separator />
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Notes</p>
                  <p className="text-sm">{asset.notes}</p>
                </div>
              </>
            )}

            {/* Assigned To */}
            {asset.assignedTo && (
              <>
                <Separator />
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">Currently Assigned To</p>
                  <div className="flex items-center gap-3">
                    <Avatar className="h-9 w-9">
                      <AvatarImage src={asset.assignedTo.avatar} />
                      <AvatarFallback>
                        {asset.assignedTo.firstName?.[0]}{asset.assignedTo.lastName?.[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-medium">{asset.assignedTo.firstName} {asset.assignedTo.lastName}</p>
                      <p className="text-xs text-muted-foreground">{asset.assignedTo.email}</p>
                      {asset.assignedTo.department?.name && (
                        <p className="text-xs text-muted-foreground">{asset.assignedTo.department.name}</p>
                      )}
                    </div>
                  </div>
                  {asset.assignedAt && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Since {format(new Date(asset.assignedAt), 'MMM d, yyyy')}
                    </p>
                  )}
                </div>
              </>
            )}

            {/* History */}
            {asset.history?.length > 0 && (
              <>
                <Separator />
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-1">
                    <History className="h-3.5 w-3.5" />
                    History
                  </p>
                  <div className="space-y-3">
                    {asset.history.map((entry: any) => (
                      <div key={entry.id} className="flex gap-3">
                        <div className="flex flex-col items-center">
                          <div className="h-2 w-2 rounded-full bg-primary mt-1.5 shrink-0" />
                          <div className="w-px flex-1 bg-border mt-1" />
                        </div>
                        <div className="pb-3 flex-1 min-w-0">
                          <p className="text-sm font-medium">{ACTION_LABELS[entry.action] ?? entry.action}</p>
                          {entry.assignedTo && (
                            <p className="text-xs text-muted-foreground">
                              Employee: {entry.assignedTo.firstName} {entry.assignedTo.lastName}
                            </p>
                          )}
                          {entry.previousStatus && entry.newStatus && (
                            <p className="text-xs text-muted-foreground">
                              {entry.previousStatus} → {entry.newStatus}
                            </p>
                          )}
                          {entry.notes && <p className="text-xs text-muted-foreground italic">{entry.notes}</p>}
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {format(new Date(entry.createdAt), 'MMM d, yyyy HH:mm')}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

function Detail({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-medium">{value}</p>
    </div>
  )
}
