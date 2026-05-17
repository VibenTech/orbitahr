"use client"

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Card, CardContent } from "@/components/ui/card"
import { useAsset } from "@/lib/hooks/use-assets"
import {
  Loader2,
  Package,
  History,
  Tag,
  Barcode,
  MapPin,
  CalendarDays,
  DollarSign,
  TrendingDown,
  FileText,
  UserCheck,
  Building2,
} from "lucide-react"
import { format } from "date-fns"

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  AVAILABLE:   { label: 'Available',   color: 'bg-green-100 text-green-800 border-green-200' },
  ASSIGNED:    { label: 'Assigned',    color: 'bg-blue-100 text-blue-800 border-blue-200'   },
  MAINTENANCE: { label: 'Maintenance', color: 'bg-yellow-100 text-yellow-800 border-yellow-200' },
  RETIRED:     { label: 'Retired',     color: 'bg-gray-100 text-gray-800 border-gray-200'   },
  LOST:        { label: 'Lost',        color: 'bg-red-100 text-red-800 border-red-200'       },
}

const CONDITION_CONFIG: Record<string, { label: string; color: string }> = {
  EXCELLENT: { label: 'Excellent', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  GOOD:      { label: 'Good',      color: 'bg-green-100 text-green-800 border-green-200'       },
  FAIR:      { label: 'Fair',      color: 'bg-yellow-100 text-yellow-800 border-yellow-200'    },
  POOR:      { label: 'Poor',      color: 'bg-orange-100 text-orange-800 border-orange-200'    },
  DAMAGED:   { label: 'Damaged',   color: 'bg-red-100 text-red-800 border-red-200'             },
}

const ACTION_LABELS: Record<string, string> = {
  CREATED:        'Asset created',
  ASSIGNED:       'Assigned to employee',
  RETURNED:       'Returned / Unassigned',
  STATUS_CHANGED: 'Status changed',
}

const ACTION_COLORS: Record<string, string> = {
  CREATED:        'bg-blue-500',
  ASSIGNED:       'bg-green-500',
  RETURNED:       'bg-orange-500',
  STATUS_CHANGED: 'bg-purple-500',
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
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto p-0">
        <div className="sticky top-0 z-10 bg-background border-b px-6 py-4">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2 text-base">
              <Package className="h-4 w-4 text-primary shrink-0" />
              Asset Details
            </SheetTitle>
          </SheetHeader>
        </div>

        {isLoading && (
          <div className="flex flex-col items-center justify-center h-60 gap-3 text-muted-foreground">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
            <p className="text-sm">Loading asset details...</p>
          </div>
        )}

        {asset && (
          <div className="px-6 py-5 space-y-6">
            {/* Hero section */}
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="h-11 w-11 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <Package className="h-5 w-5 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold leading-tight truncate">{asset.name}</h2>
                    <p className="text-xs font-mono text-muted-foreground mt-0.5 flex items-center gap-1">
                      <Tag className="h-3 w-3" />
                      {asset.assetTag}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <Badge
                    className={`${STATUS_CONFIG[asset.status]?.color ?? 'bg-gray-100 text-gray-800'} border text-xs font-medium`}
                    variant="secondary"
                  >
                    {STATUS_CONFIG[asset.status]?.label ?? asset.status}
                  </Badge>
                  <Badge
                    className={`${CONDITION_CONFIG[asset.condition]?.color ?? 'bg-gray-100 text-gray-800'} border text-xs font-medium`}
                    variant="secondary"
                  >
                    {CONDITION_CONFIG[asset.condition]?.label ?? asset.condition}
                  </Badge>
                </div>
              </div>

              {asset.description && (
                <p className="text-sm text-muted-foreground leading-relaxed bg-muted/50 rounded-md px-3 py-2">
                  {asset.description}
                </p>
              )}
            </div>

            {/* Details grid */}
            <div>
              <SectionHeading>Asset Information</SectionHeading>
              <div className="grid grid-cols-2 gap-2 mt-3">
                <InfoTile icon={<Building2 className="h-3.5 w-3.5" />} label="Category" value={asset.category} />
                <InfoTile icon={<Barcode className="h-3.5 w-3.5" />} label="Serial Number" value={asset.serialNumber} />
                <InfoTile icon={<MapPin className="h-3.5 w-3.5" />} label="Location" value={asset.location} />
                <InfoTile
                  icon={<CalendarDays className="h-3.5 w-3.5" />}
                  label="Purchase Date"
                  value={asset.purchaseDate ? format(new Date(asset.purchaseDate), 'MMM d, yyyy') : null}
                />
                <InfoTile
                  icon={<DollarSign className="h-3.5 w-3.5" />}
                  label="Purchase Price"
                  value={asset.purchasePrice != null ? `$${Number(asset.purchasePrice).toLocaleString()}` : null}
                />
                <InfoTile
                  icon={<TrendingDown className="h-3.5 w-3.5" />}
                  label="Current Value"
                  value={asset.currentValue != null ? `$${Number(asset.currentValue).toLocaleString()}` : null}
                />
              </div>
            </div>

            {asset.notes && (
              <div>
                <SectionHeading>Notes</SectionHeading>
                <div className="mt-2 flex gap-2 bg-muted/40 rounded-md px-3 py-2.5">
                  <FileText className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
                  <p className="text-sm text-muted-foreground leading-relaxed">{asset.notes}</p>
                </div>
              </div>
            )}

            {/* Assigned To */}
            {asset.assignedTo && (
              <div>
                <SectionHeading>Currently Assigned To</SectionHeading>
                <Card className="mt-3 border-blue-100">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-10 w-10 border-2 border-blue-100">
                        <AvatarImage src={asset.assignedTo.avatar} alt={`${asset.assignedTo.firstName} ${asset.assignedTo.lastName} avatar`} />
                        <AvatarFallback className="bg-blue-50 text-blue-700 text-sm font-medium">
                          {asset.assignedTo.firstName?.[0]}{asset.assignedTo.lastName?.[0]}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-sm truncate">
                          {asset.assignedTo.firstName} {asset.assignedTo.lastName}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">{asset.assignedTo.email}</p>
                        {asset.assignedTo.department?.name && (
                          <p className="text-xs text-muted-foreground">{asset.assignedTo.department.name}</p>
                        )}
                      </div>
                      <div className="shrink-0 text-right">
                        <UserCheck className="h-4 w-4 text-blue-500 ml-auto mb-1" />
                        {asset.assignedAt && (
                          <p className="text-[11px] text-muted-foreground whitespace-nowrap">
                            since {format(new Date(asset.assignedAt), 'MMM d, yyyy')}
                          </p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* History */}
            {asset.history?.length > 0 && (
              <div>
                <SectionHeading icon={<History className="h-3.5 w-3.5" />}>History</SectionHeading>
                <div className="mt-3 relative">
                  <div className="absolute left-[7px] top-0 bottom-0 w-px bg-border" />
                  <div className="space-y-0">
                    {asset.history.map((entry: any, idx: number) => (
                      <div key={entry.id} className="flex gap-4 pb-4 last:pb-0">
                        <div className={`h-3.5 w-3.5 rounded-full mt-0.5 shrink-0 ring-2 ring-background ${ACTION_COLORS[entry.action] ?? 'bg-gray-400'}`} />
                        <div className="flex-1 min-w-0 pt-0">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-medium leading-tight">
                              {ACTION_LABELS[entry.action] ?? entry.action}
                            </p>
                            <p className="text-[11px] text-muted-foreground whitespace-nowrap shrink-0">
                              {format(new Date(entry.createdAt), 'MMM d, HH:mm')}
                            </p>
                          </div>
                          {entry.assignedTo && (
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {entry.assignedTo.firstName} {entry.assignedTo.lastName}
                            </p>
                          )}
                          {entry.previousStatus && entry.newStatus && (
                            <p className="text-xs text-muted-foreground mt-0.5">
                              <span className="font-mono">{entry.previousStatus}</span>
                              {' → '}
                              <span className="font-mono">{entry.newStatus}</span>
                            </p>
                          )}
                          {entry.notes && (
                            <p className="text-xs text-muted-foreground italic mt-0.5">{entry.notes}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

function SectionHeading({ children, icon }: { children: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
      {icon}
      {children}
    </p>
  )
}

function InfoTile({ icon, label, value }: { icon: React.ReactNode; label: string; value?: string | null }) {
  if (!value) return null
  return (
    <div className="bg-muted/40 rounded-md px-3 py-2.5 space-y-0.5">
      <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1">
        {icon}
        {label}
      </p>
      <p className="text-sm font-medium truncate">{value}</p>
    </div>
  )
}
