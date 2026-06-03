"use client"

import { useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Sparkles, Calendar, Activity, CheckCircle, BarChart2 } from "lucide-react"

interface ApiTask {
  id: string
  title: string
  status: string
  priority: string
  storyPoints?: number | null
  tags?: string[]
}

interface SprintBoardViewTabProps {
  tasks: ApiTask[]
}

export function SprintBoardViewTab({ tasks }: SprintBoardViewTabProps) {
  // Sort tasks into Active Sprint, Upcoming Sprint, and Backlog
  const sprints = useMemo(() => {
    const active = tasks.filter(t => t.tags?.includes("sprint-1") || t.status === "IN_PROGRESS" || t.status === "REVIEW")
    const upcoming = tasks.filter(t => t.tags?.includes("sprint-2") || (t.status === "TODO" && !t.tags?.includes("backlog")))
    const backlog = tasks.filter(t => t.tags?.includes("backlog") || (t.status === "TODO" && t.tags?.includes("backlog")) || (!t.tags?.includes("sprint-1") && !t.tags?.includes("sprint-2") && t.status === "TODO"))

    const getStoryPoints = (taskList: ApiTask[]) => {
      return taskList.reduce((acc, t) => acc + (t.storyPoints || 2), 0)
    }

    const getCompletedPoints = (taskList: ApiTask[]) => {
      return taskList.filter(t => t.status === "COMPLETED").reduce((acc, t) => acc + (t.storyPoints || 2), 0)
    }

    return {
      active: {
        tasks: active,
        points: getStoryPoints(active),
        completed: getCompletedPoints(active),
        progress: active.length > 0 ? Math.round((active.filter(t => t.status === "COMPLETED").length / active.length) * 100) : 0
      },
      upcoming: {
        tasks: upcoming,
        points: getStoryPoints(upcoming)
      },
      backlog: {
        tasks: backlog,
        points: getStoryPoints(backlog)
      }
    }
  }, [tasks])

  return (
    <div className="space-y-6">
      {/* Sprints KPI Headers */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Active Sprint Summary */}
        <Card className="border border-border/60 bg-white/40 dark:bg-zinc-950/20 backdrop-blur-sm shadow-sm relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-indigo-500" />
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Active Sprint (Sprint 1)</span>
              <Badge className="bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500/15 border-none">Active</Badge>
            </div>
            <CardTitle className="text-lg font-semibold text-foreground flex items-center gap-1.5 mt-2">
              <Sparkles className="h-4.5 w-4.5 text-indigo-500" /> Q3 Milestone Alpha
            </CardTitle>
            <CardDescription className="text-[10px] flex items-center gap-1">
              <Calendar className="h-3 w-3" /> June 1 - June 15
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-2">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground font-medium">Story Points Complete:</span>
              <span className="font-semibold text-foreground">{sprints.active.completed} / {sprints.active.points} SP</span>
            </div>
            <Progress value={sprints.active.progress} className="h-2 bg-muted/60" />
            <div className="flex justify-between text-[10px] text-muted-foreground pt-1">
              <span>Velocity Target: 85%</span>
              <span>Actual: {sprints.active.progress}%</span>
            </div>
          </CardContent>
        </Card>

        {/* Sprint Burndown mockup widget */}
        <Card className="border border-border/60 bg-white/40 dark:bg-zinc-950/20 backdrop-blur-sm shadow-sm md:col-span-2">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
              <Activity className="h-4 w-4 text-emerald-500" /> Interactive Burndown Chart
            </CardTitle>
          </CardHeader>
          <CardContent className="h-32 flex flex-col justify-end pt-2">
            {/* Visual CSS-based Burndown Slope */}
            <div className="flex-1 flex items-end justify-between px-6 border-b border-l border-border/50 relative pb-1">
              {/* Ideal Burndown Line (Dotted Overlay) */}
              <div 
                className="absolute border-t border-dashed border-muted-foreground/30 origin-bottom-left"
                style={{
                  left: "24px",
                  right: "24px",
                  bottom: "4px",
                  top: "24px",
                  transform: "rotate(10deg)"
                }}
              />
              {/* Actual Burndown Bars */}
              <div className="flex flex-col items-center gap-1 w-8">
                <span className="text-[9px] font-bold text-indigo-500">24SP</span>
                <div className="w-4 h-24 bg-indigo-500/20 border border-indigo-500/40 rounded-t-sm" />
                <span className="text-[8px] text-muted-foreground">Day 1</span>
              </div>
              <div className="flex flex-col items-center gap-1 w-8">
                <span className="text-[9px] font-bold text-indigo-500">20SP</span>
                <div className="w-4 h-20 bg-indigo-500/20 border border-indigo-500/40 rounded-t-sm" />
                <span className="text-[8px] text-muted-foreground">Day 3</span>
              </div>
              <div className="flex flex-col items-center gap-1 w-8">
                <span className="text-[9px] font-bold text-indigo-500">16SP</span>
                <div className="w-4 h-16 bg-indigo-500/40 border border-indigo-500/60 rounded-t-sm" />
                <span className="text-[8px] text-muted-foreground">Day 5</span>
              </div>
              <div className="flex flex-col items-center gap-1 w-8">
                <span className="text-[9px] font-bold text-indigo-500">12SP</span>
                <div className="w-4 h-12 bg-indigo-500/50 border border-indigo-500/70 rounded-t-sm" />
                <span className="text-[8px] text-muted-foreground">Day 7</span>
              </div>
              <div className="flex flex-col items-center gap-1 w-8">
                <span className="text-[9px] font-bold text-emerald-500">6SP</span>
                <div className="w-4 h-6 bg-emerald-500/40 border border-emerald-500/60 rounded-t-sm" />
                <span className="text-[8px] text-muted-foreground">Day 9</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Sprints Kanban columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Active Sprint Column */}
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h4 className="text-xs font-bold text-foreground uppercase tracking-widest flex items-center gap-1.5">
              <CheckCircle className="h-4 w-4 text-indigo-500" /> Active Sprint ({sprints.active.tasks.length})
            </h4>
            <span className="text-[10px] text-muted-foreground font-semibold">{sprints.active.points} SP</span>
          </div>
          <div className="space-y-2">
            {sprints.active.tasks.map(task => (
              <Card key={task.id} className="p-3 border border-border/50 hover:border-primary/30 hover:shadow-sm transition-all cursor-pointer">
                <h5 className="text-xs font-semibold text-foreground truncate">{task.title}</h5>
                <div className="flex items-center justify-between mt-3 text-[10px] text-muted-foreground">
                  <Badge variant="outline" className="text-[8px] border-border/60 py-0 px-1.5 uppercase font-bold">{task.status}</Badge>
                  <span className="font-bold text-indigo-500">{task.storyPoints || 2} SP</span>
                </div>
              </Card>
            ))}
            {sprints.active.tasks.length === 0 && (
              <div className="text-center py-6 text-muted-foreground/60 text-[10px] italic">No active tasks</div>
            )}
          </div>
        </div>

        {/* Upcoming Sprint Column */}
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h4 className="text-xs font-bold text-foreground uppercase tracking-widest flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-amber-500" /> Upcoming Sprint ({sprints.upcoming.tasks.length})
            </h4>
            <span className="text-[10px] text-muted-foreground font-semibold">{sprints.upcoming.points} SP</span>
          </div>
          <div className="space-y-2">
            {sprints.upcoming.tasks.map(task => (
              <Card key={task.id} className="p-3 border border-border/50 hover:border-primary/30 hover:shadow-sm transition-all cursor-pointer">
                <h5 className="text-xs font-semibold text-foreground truncate">{task.title}</h5>
                <div className="flex items-center justify-between mt-3 text-[10px] text-muted-foreground">
                  <Badge variant="outline" className="text-[8px] border-border/60 py-0 px-1.5 uppercase font-bold">{task.priority}</Badge>
                  <span className="font-bold text-amber-500">{task.storyPoints || 2} SP</span>
                </div>
              </Card>
            ))}
            {sprints.upcoming.tasks.length === 0 && (
              <div className="text-center py-6 text-muted-foreground/60 text-[10px] italic">No upcoming tasks</div>
            )}
          </div>
        </div>

        {/* Backlog Column */}
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h4 className="text-xs font-bold text-foreground uppercase tracking-widest flex items-center gap-1.5">
              <BarChart2 className="h-4 w-4 text-zinc-500" /> Product Backlog ({sprints.backlog.tasks.length})
            </h4>
            <span className="text-[10px] text-muted-foreground font-semibold">{sprints.backlog.points} SP</span>
          </div>
          <div className="space-y-2">
            {sprints.backlog.tasks.map(task => (
              <Card key={task.id} className="p-3 border border-border/50 hover:border-primary/30 hover:shadow-sm transition-all cursor-pointer">
                <h5 className="text-xs font-semibold text-foreground truncate">{task.title}</h5>
                <div className="flex items-center justify-between mt-3 text-[10px] text-muted-foreground">
                  <Badge variant="outline" className="text-[8px] border-border/60 py-0 px-1.5 uppercase font-bold">{task.priority}</Badge>
                  <span className="font-bold text-zinc-500">{task.storyPoints || 2} SP</span>
                </div>
              </Card>
            ))}
            {sprints.backlog.tasks.length === 0 && (
              <div className="text-center py-6 text-muted-foreground/60 text-[10px] italic">Backlog empty</div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
