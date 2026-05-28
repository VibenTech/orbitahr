"use client"

import { useQuery } from "@tanstack/react-query"
import { apiClient } from "@/lib/api"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { AlertTriangle, CheckCircle2, Clock, Users } from "lucide-react"
import { cn } from "@/lib/utils"
import { useTranslation } from "react-i18next"

interface WorkforceMember {
  userId: string
  name: string
  avatarUrl: string | null
  department: string
  activeTaskCount: number
  status: 'OVERLOADED' | 'BUSY' | 'AVAILABLE'
  tasks: { id: string; title: string; priority: string; project: { name: string } }[]
}

function WorkforceContent() {
  const { t } = useTranslation()
  const { data: utilization = [], isLoading } = useQuery({
    queryKey: ["workforce-utilization"],
    queryFn: async () => {
      const res = await apiClient.request<WorkforceMember[]>("/api/analytics/workforce")
      return res.data || []
    },
  })

  if (isLoading) return <div className="p-8 text-center text-muted-foreground">{t("workforce.loading")}</div>

  return (
    <div className="space-y-6 p-1">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t("workforce.title")}</h1>
        <p className="text-muted-foreground">{t("workforce.subtitle")}</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {utilization.map((member) => (
          <Card key={member.userId} className="overflow-hidden border-0 shadow-md">
            <CardHeader className="pb-3 border-b bg-muted/30">
              <div className="flex items-center gap-3">
                <Avatar className="h-10 w-10 border border-border">
                  <AvatarImage src={member.avatarUrl ?? ""} />
                  <AvatarFallback>{member.name.split(" ").map(n => n[0]).join("")}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <CardTitle className="text-sm font-bold truncate">{member.name}</CardTitle>
                  <CardDescription className="text-[10px] uppercase tracking-wider">{member.department}</CardDescription>
                </div>
                <Badge className={cn(
                  "text-[9px] font-bold px-1.5 py-0.5",
                  member.status === 'OVERLOADED' ? "bg-red-100 text-red-700 border-red-200" :
                  member.status === 'BUSY' ? "bg-orange-100 text-orange-700 border-orange-200" :
                  "bg-green-100 text-green-700 border-green-200"
                )}>
                  {t(`workforce.status.${member.status.toLowerCase()}`)}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground font-medium flex items-center gap-1">
                    <Clock className="h-3 w-3" /> {t("workforce.activeTasks")}
                  </span>
                  <span className="font-bold">{member.activeTaskCount}</span>
                </div>
                <Progress 
                  value={Math.min((member.activeTaskCount / 5) * 100, 100)} 
                  className={cn(
                    "h-1.5",
                    member.activeTaskCount > 5 ? "[&>div]:bg-red-500" : 
                    member.activeTaskCount > 3 ? "[&>div]:bg-orange-500" : 
                    "[&>div]:bg-green-500"
                  )}
                />
              </div>

              <div className="space-y-2">
                <p className="text-[10px] font-bold uppercase text-muted-foreground tracking-widest">{t("workforce.recentAssignments")}</p>
                {member.tasks.length === 0 ? (
                   <p className="text-xs text-muted-foreground italic py-1">{t("workforce.noActiveTasks")}</p>
                ) : (
                  <div className="space-y-2">
                    {member.tasks.slice(0, 3).map(task => (
                      <div key={task.id} className="rounded border border-border/50 p-2 bg-surface-sunken">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[11px] font-medium leading-tight line-clamp-1">{task.title}</p>
                          <Badge variant="outline" className="text-[8px] h-3 px-1 border-primary/20 text-primary uppercase">{task.project.name}</Badge>
                        </div>
                      </div>
                    ))}
                    {member.tasks.length > 3 && (
                      <p className="text-[10px] text-center text-muted-foreground pt-1">
                        {t("workforce.moreActiveTasks", { count: member.tasks.length - 3 })}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      
      {utilization.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="py-12 flex flex-col items-center text-center">
            <Users className="h-12 w-12 text-muted-foreground/30 mb-3" />
            <p className="text-muted-foreground">{t("workforce.empty")}</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export default function WorkforceUtilizationPage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <WorkforceContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
