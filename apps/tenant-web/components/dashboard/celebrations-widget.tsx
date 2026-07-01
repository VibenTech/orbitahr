"use client"

import { useQuery } from "@tanstack/react-query"
import { apiClient } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Cake, Star, PartyPopper } from "lucide-react"

import { useTranslation } from "react-i18next"

interface Celebration {
  id: string
  name: string
  avatarUrl: string | null
  dept: string | null
  type: "birthday" | "anniversary"
  years: number | null
  date: string
  daysAway: number
}

function initials(name: string) {
  return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
}

export function CelebrationsWidget() {
  const { t } = useTranslation()
  const { data, isLoading } = useQuery({
    queryKey: ["celebrations"],
    queryFn: async () => {
      const r = await apiClient.getUpcomingCelebrations(30)
      if (!r.success) throw new Error(r.message || t("common.failed", { defaultValue: "Failed" }))
      return r.data as Celebration[]
    },
    staleTime: 1000 * 60 * 10,
  })

  const items = data?.slice(0, 8) ?? []

  const getDaysLabel = (d: number) => {
    if (d === 0) return t("celebrations.today")
    if (d === 1) return t("celebrations.tomorrow")
    return t("celebrations.in_days", { count: d })
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <PartyPopper className="h-4 w-4 text-amber-500" />
          {t("celebrations.title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="h-9 w-9 rounded-full" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3 w-32" />
                <Skeleton className="h-2.5 w-20" />
              </div>
              <Skeleton className="h-5 w-16" />
            </div>
          ))
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">{t("celebrations.no_celebrations")}</p>
        ) : (
          items.map((item) => (
            <div key={`${item.id}-${item.type}`} className="flex items-center gap-3">
              <Avatar className="h-9 w-9">
                <AvatarImage src={item.avatarUrl ?? undefined} alt={`${item.name} avatar`} />
                <AvatarFallback className="text-xs">{initials(item.name)}</AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{item.name}</p>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  {item.type === "birthday" ? (
                    <Cake className="h-3 w-3 text-pink-500" />
                  ) : (
                    <Star className="h-3 w-3 text-amber-500" />
                  )}
                  {item.type === "birthday"
                    ? t("celebrations.birthday")
                    : item.years
                    ? t("celebrations.anniversary", { count: item.years })
                    : t("celebrations.work_anniversary")}
                  {item.dept && <span>· {item.dept}</span>}
                </div>
              </div>
              <Badge
                variant={item.daysAway === 0 ? "default" : "secondary"}
                className="text-xs shrink-0"
              >
                {getDaysLabel(item.daysAway)}
              </Badge>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  )
}
