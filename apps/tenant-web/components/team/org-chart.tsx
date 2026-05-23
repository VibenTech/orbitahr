"use client"

import { useOrgChart } from "@/lib/hooks/use-employees"
import { Card, CardContent } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ChevronDown, ChevronRight, Users, Briefcase } from "lucide-react"
import { useState } from "react"
import { cn } from "@/lib/utils"

interface OrgNode {
  id: string
  name: string
  avatarUrl: string | null
  position: string | null
  role: string
  children: OrgNode[]
}

function OrgChartNode({ node, level = 0 }: { node: OrgNode, level?: number }) {
  const [isExpanded, setIsExpanded] = useState(true)
  const hasChildren = node.children.length > 0

  return (
    <div className="flex flex-col">
      <div className={cn(
        "flex items-center gap-3 p-3 rounded-xl border border-border bg-card shadow-sm hover:shadow-md transition-all group relative",
        level === 0 ? "border-primary/40 bg-primary/5" : ""
      )}>
        {/* Connector line for children */}
        {hasChildren && isExpanded && (
          <div className="absolute left-[22px] top-full h-4 w-px bg-border" />
        )}
        
        <div className="relative">
          <Avatar className="h-10 w-10 border-2 border-background shadow-sm">
            <AvatarImage src={node.avatarUrl ?? ""} />
            <AvatarFallback className="bg-primary/10 text-primary font-bold">
              {node.name.split(" ").map(n => n[0]).join("")}
            </AvatarFallback>
          </Avatar>
          {hasChildren && (
            <button 
              onClick={() => setIsExpanded(!isExpanded)}
              className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full bg-background border border-border flex items-center justify-center text-muted-foreground hover:text-primary shadow-sm"
            >
              {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
            </button>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
             <p className="text-sm font-bold truncate text-foreground">{node.name}</p>
             <span className="text-[9px] font-black uppercase tracking-tighter text-muted-foreground/50">{node.role}</span>
          </div>
          <div className="flex items-center gap-1.5 mt-0.5">
            <Briefcase className="h-3 w-3 text-muted-foreground/60" />
            <p className="text-xs text-muted-foreground truncate">{node.position ?? "No Position"}</p>
          </div>
        </div>

        {hasChildren && (
          <div className="hidden group-hover:flex items-center gap-1 absolute -right-2 top-1/2 -translate-y-1/2 translate-x-full bg-muted px-2 py-1 rounded-md border border-border shadow-sm z-10 animate-in fade-in slide-in-from-left-1">
            <Users className="h-3 w-3 text-muted-foreground" />
            <span className="text-[10px] font-bold">{node.children.length} reports</span>
          </div>
        )}
      </div>

      {hasChildren && isExpanded && (
        <div className="ml-5 mt-4 flex flex-col gap-4 border-l border-border pl-6">
          {node.children.map((child) => (
            <OrgChartNode key={child.id} node={child} level={level + 1} />
          ))}
        </div>
      )}
    </div>
  )
}

export function OrgChart() {
  const { data, isLoading } = useOrgChart()

  if (isLoading) return <div className="py-20 text-center text-muted-foreground animate-pulse">Mapping organization structure...</div>

  const roots = data?.roots ?? []

  if (roots.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-12 flex flex-col items-center text-center">
          <Users className="h-12 w-12 text-muted-foreground/20 mb-3" />
          <p className="text-muted-foreground font-medium">No reporting structure found.</p>
          <p className="text-sm text-muted-foreground/60">Assign managers to employees to build the org chart.</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="p-1 max-w-3xl mx-auto">
      <div className="space-y-8">
        {roots.map((root: OrgNode) => (
          <OrgChartNode key={root.id} node={root} />
        ))}
      </div>
    </div>
  )
}
