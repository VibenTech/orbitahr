"use client"

import { useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { apiClient } from "@/lib/api"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Package,
  User,
  Building2,
  MapPin,
  Tag,
  Hash,
  CheckCircle2,
  AlertCircle,
  Wrench,
  Archive,
  UserCheck,
  Loader2,
} from "lucide-react"
import { useTranslation } from "react-i18next"

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  AVAILABLE:   { label: "Available",   color: "bg-green-100 text-green-800",   icon: CheckCircle2 },
  ASSIGNED:    { label: "Assigned",    color: "bg-blue-100 text-blue-800",     icon: UserCheck    },
  MAINTENANCE: { label: "Maintenance", color: "bg-yellow-100 text-yellow-800", icon: Wrench       },
  RETIRED:     { label: "Retired",     color: "bg-gray-100 text-gray-800",     icon: Archive      },
  LOST:        { label: "Lost",        color: "bg-red-100 text-red-800",       icon: AlertCircle  },
}

const CONDITION_CONFIG: Record<string, { label: string; color: string }> = {
  EXCELLENT: { label: "Excellent", color: "bg-emerald-100 text-emerald-800" },
  GOOD:      { label: "Good",      color: "bg-green-100 text-green-800"    },
  FAIR:      { label: "Fair",      color: "bg-yellow-100 text-yellow-800"  },
  POOR:      { label: "Poor",      color: "bg-orange-100 text-orange-800"  },
  DAMAGED:   { label: "Damaged",   color: "bg-red-100 text-red-800"        },
}

function Badge({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${className}`}>
      {children}
    </span>
  )
}

function Row({ icon: Icon, label, value }: { icon: any; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-3 border-b last:border-0">
      <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0 mt-0.5">
        <Icon className="h-4 w-4 text-gray-600" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">{label}</p>
        <div className="text-sm font-medium text-gray-900 mt-0.5">{value}</div>
      </div>
    </div>
  )
}

export default function ScanPage() {
  const { t } = useTranslation()
  const params = useSearchParams()
  const tag = params.get("tag") ?? ""

  const [asset, setAsset] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!tag) { setLoading(false); setError(t("scan.noAssetTag")); return }
    setLoading(true)
    apiClient.getPublicAssetByTag(tag)
      .then((res) => {
        if (res.success && res.data) setAsset(res.data)
        else setError(res.message ?? t("scan.assetNotFound"))
      })
      .catch(() => setError(t("scan.loadFailed")))
      .finally(() => setLoading(false))
  }, [tag])

  const statusCfg = asset ? (STATUS_CONFIG[asset.status] ?? { label: asset.status, color: "bg-gray-100 text-gray-800", icon: Package }) : null
  const conditionCfg = asset ? (CONDITION_CONFIG[asset.condition] ?? { label: asset.condition, color: "bg-gray-100 text-gray-800" }) : null

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-start px-4 pt-10 pb-16">
      {/* Header */}
      <div className="flex items-center gap-2 mb-8">
        <Package className="h-6 w-6 text-indigo-600" />
        <span className="text-lg font-bold text-gray-900 tracking-tight">WorkSyncPro</span>
      </div>

      <div className="w-full max-w-sm">
        {loading && (
          <div className="space-y-4 py-8">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <div className="space-y-2 pt-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-3/4" />
            </div>
          </div>
        )}

        {!loading && error && (
          <div className="bg-white rounded-2xl shadow-sm border p-8 text-center">
            <AlertCircle className="h-12 w-12 text-red-400 mx-auto mb-3" />
            <p className="text-base font-semibold text-gray-800 mb-1">{t("scan.assetNotFoundTitle")}</p>
            <p className="text-sm text-gray-500">{error}</p>
            {tag && <p className="text-xs text-gray-400 mt-3 font-mono">{tag}</p>}
          </div>
        )}

        {!loading && asset && statusCfg && conditionCfg && (
          <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">
            {/* Asset header */}
            <div className="bg-indigo-600 px-5 py-4 text-white">
              <p className="text-xs font-medium opacity-75 uppercase tracking-wide mb-0.5">{t("scan.assetDetails")}</p>
              <h1 className="text-xl font-bold leading-tight">{asset.name}</h1>
              <p className="text-xs opacity-75 font-mono mt-1">{asset.assetTag}</p>
            </div>

            {/* Badges row */}
            <div className="flex flex-wrap gap-2 px-5 py-3 border-b bg-gray-50">
              {statusCfg && (
                <Badge className={statusCfg.color}>
                  <statusCfg.icon className="h-3 w-3" />
                  {statusCfg.label}
                </Badge>
              )}
              {conditionCfg && (
                <Badge className={conditionCfg.color}>
                  {conditionCfg.label}
                </Badge>
              )}
            </div>

            {/* Detail rows */}
            <div className="px-5">
              <Row icon={Tag} label={t("scan.category")} value={asset.category} />

              {asset.serialNumber && (
                <Row icon={Hash} label={t("scan.serialNumber")} value={<span className="font-mono">{asset.serialNumber}</span>} />
              )}

              {asset.location && (
                <Row icon={MapPin} label={t("scan.location")} value={asset.location} />
              )}

              {asset.assignedTo ? (
                <Row
                  icon={User}
                  label={t("scan.assignedTo")}
                  value={
                    <span>
                      {asset.assignedTo.firstName} {asset.assignedTo.lastName}
                      {asset.assignedTo.department?.name && (
                        <span className="text-gray-500 font-normal"> · {asset.assignedTo.department.name}</span>
                      )}
                    </span>
                  }
                />
              ) : (
                <Row icon={User} label={t("scan.assignedTo")} value={<span className="text-gray-400">{t("scan.unassigned")}</span>} />
              )}

              {asset.description && (
                <Row icon={Package} label={t("common.description")} value={<span className="text-gray-600 font-normal">{asset.description}</span>} />
              )}
            </div>

            <div className="px-5 py-4 bg-gray-50 border-t">
              <p className="text-[10px] text-gray-400 text-center">
                {t("scan.footerHint")}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
