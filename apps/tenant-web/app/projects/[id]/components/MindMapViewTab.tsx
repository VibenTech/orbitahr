"use client"

import { useMemo } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Sparkles, HelpCircle, Activity } from "lucide-react"

interface ApiTask {
  id: string
  title: string
  status: string
  priority: string
}

interface MindMapViewTabProps {
  tasks: ApiTask[]
  projectName: string
}

export function MindMapViewTab({ tasks, projectName }: MindMapViewTabProps) {
  // Generate visual positions for mind map nodes (e.g. radial placement)
  const nodes = useMemo(() => {
    const total = tasks.length
    if (total === 0) return []

    const centerX = 350
    const centerY = 200
    const radiusX = 220
    const radiusY = 120

    return tasks.map((task, index) => {
      const angle = (index / total) * 2 * Math.PI
      const x = centerX + radiusX * Math.cos(angle)
      const y = centerY + radiusY * Math.sin(angle)

      return {
        ...task,
        x,
        y
      }
    })
  }, [tasks])

  return (
    <Card className="border border-border/60 bg-white/40 dark:bg-zinc-950/20 backdrop-blur-sm shadow-sm overflow-hidden">
      <CardContent className="p-4 relative">
        {/* Whiteboard Controls Panel */}
        <div className="absolute top-6 left-6 z-10 p-2.5 rounded-lg bg-white/80 dark:bg-zinc-900/80 border border-border/50 shadow-md text-[10px] space-y-1 text-muted-foreground select-none">
          <p className="font-bold text-foreground uppercase tracking-widest flex items-center gap-1">
            <Activity className="h-3 w-3 text-indigo-500" /> canvas model
          </p>
          <p>• Central node is the Project</p>
          <p>• Branches represent Lists/Tasks</p>
          <p>• Connecting wires represent dependencies</p>
        </div>

        {/* Visual Map Render */}
        <div className="overflow-x-auto min-w-full scrollbar-thin">
          <div className="w-[700px] h-[400px] mx-auto relative border border-border/30 bg-muted/5 dark:bg-zinc-900/5 rounded-xl shadow-inner select-none">
            <svg className="absolute inset-0 w-full h-full pointer-events-none">
              {/* Radial branches matching connector lines */}
              {nodes.map(node => (
                <line
                  key={`line-${node.id}`}
                  x1={350}
                  y1={200}
                  x2={node.x}
                  y2={node.y}
                  stroke="rgba(99, 102, 241, 0.25)"
                  strokeWidth={1.5}
                  strokeDasharray="4 2"
                />
              ))}

              {/* Linear task dependencies representation mockup */}
              {nodes.length > 1 && (
                <path
                  d={`M ${nodes[0].x} ${nodes[0].y} Q 350 300 ${nodes[1].x} ${nodes[1].y}`}
                  fill="none"
                  stroke="rgba(168, 85, 247, 0.4)"
                  strokeWidth={1.5}
                  markerEnd="url(#arrow)"
                />
              )}
            </svg>

            {/* Central Main Project Hub Node */}
            <div 
              className="absolute w-28 h-12 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl shadow-lg border border-indigo-400 flex items-center justify-center text-center p-2 text-white font-semibold text-xs leading-tight transition-transform hover:scale-105 cursor-pointer z-10"
              style={{ left: "294px", top: "176px" }}
            >
              <span className="truncate">{projectName}</span>
            </div>

            {/* Orbiting Task Nodes */}
            {nodes.map(node => (
              <div
                key={node.id}
                className="absolute w-36 h-10 bg-white dark:bg-zinc-900 border border-border/60 hover:border-primary/40 rounded-lg shadow-sm flex items-center px-2 py-1 text-left text-[10px] leading-tight transition-transform hover:scale-105 cursor-pointer"
                style={{ 
                  left: `${node.x - 72}px`, 
                  top: `${node.y - 20}px` 
                }}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="font-semibold text-foreground truncate" title={node.title}>{node.title}</p>
                  <span className="text-[8px] text-muted-foreground uppercase font-bold tracking-wider">{node.status}</span>
                </div>
              </div>
            ))}

            {nodes.length === 0 && (
              <div 
                className="absolute left-0 right-0 text-center text-muted-foreground text-xs italic pointer-events-none"
                style={{ top: "244px" }}
              >
                No tasks available to construct map branches.
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
