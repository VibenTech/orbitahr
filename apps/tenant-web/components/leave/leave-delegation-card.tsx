"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { UserCog, Trash2, Plus } from "lucide-react"
import { apiClient } from "@/lib/api"
import { useUser } from "@/lib/stores/auth-store"
import {
  useLeaveDelegations,
  useCreateLeaveDelegation,
  useDeleteLeaveDelegation,
} from "@/lib/hooks/use-leave"
import { useTranslation } from "react-i18next"

/**
 * Lets a manager designate an acting approver (delegate) for their team's leave,
 * optionally limited to an out-of-office date window.
 */
export function LeaveDelegationCard() {
  const { t } = useTranslation()
  const user = useUser()
  const { data: delegations = [] } = useLeaveDelegations(Boolean(user))
  const createDelegation = useCreateLeaveDelegation()
  const deleteDelegation = useDeleteLeaveDelegation()

  const [delegateId, setDelegateId] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")

  const { data: employees = [] } = useQuery({
    queryKey: ["delegation-employee-options"],
    queryFn: async () => {
      const res = await apiClient.getEmployees({ isActive: true, limit: 200 } as any)
      return res.success && res.data ? res.data : []
    },
    enabled: Boolean(user),
  })

  const candidates = employees.filter((e: any) => e.id !== user?.id)

  const handleAdd = async () => {
    if (!delegateId) return
    await createDelegation.mutateAsync({
      delegateId,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    })
    setDelegateId("")
    setStartDate("")
    setEndDate("")
  }

  const fmt = (d?: string | null) => (d ? new Date(d).toLocaleDateString() : null)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <UserCog className="h-5 w-5" />
          {t("leave.delegation.title")}
        </CardTitle>
        <CardDescription>
          {t("leave.delegation.description")}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {delegations.length > 0 && (
          <div className="space-y-2">
            {delegations.map((d: any) => {
              const range = [fmt(d.startDate), fmt(d.endDate)].filter(Boolean)
              return (
                <div key={d.id} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
                  <div>
                    <span className="font-medium">
                      {d.delegate?.firstName} {d.delegate?.lastName}
                    </span>
                    <span className="ml-2 text-muted-foreground">
                      {range.length === 2 ? `${range[0]} – ${range[1]}` : range.length === 1 ? `from ${range[0]}` : t("leave.delegation.open_ended")}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => deleteDelegation.mutate(d.id)}
                    disabled={deleteDelegation.isPending}
                    aria-label={t("leave.delegation.remove")}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              )
            })}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
          <div className="space-y-1 lg:col-span-2">
            <Label>{t("leave.delegation.delegate_label")}</Label>
            <Select value={delegateId} onValueChange={setDelegateId}>
              <SelectTrigger>
                <SelectValue placeholder={t("leave.delegation.select_teammate", "Select a teammate")} />
              </SelectTrigger>
              <SelectContent>
                {candidates.map((e: any) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.firstName} {e.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>{t("leave.delegation.start_date")}</Label>
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>{t("leave.delegation.end_date")}</Label>
            <Input type="date" value={endDate} min={startDate || undefined} onChange={(e) => setEndDate(e.target.value)} />
          </div>
        </div>
        <Button onClick={handleAdd} disabled={!delegateId || createDelegation.isPending}>
          <Plus className="mr-2 h-4 w-4" />
          {createDelegation.isPending ? t("common.adding", "Adding…") : t("leave.delegation.add")}
        </Button>
      </CardContent>
    </Card>
  )
}
