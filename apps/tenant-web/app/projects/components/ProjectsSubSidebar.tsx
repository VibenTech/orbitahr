"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { 
  ChevronDown, 
  ChevronRight, 
  Folder, 
  FolderOpen,
  LayoutDashboard, 
  Plus, 
  Settings,
  Sparkles,
  Layers,
  Search,
  PlusCircle,
  PanelLeftClose,
  PanelLeftOpen
} from "lucide-react"
import { useTranslation } from "react-i18next"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"


interface SubSidebarProps {
  departments: any[]
  projects: any[]
  onCreateProject?: () => void
  onCreateSpace?: () => void
}

export function ProjectsSubSidebar({ 
  departments, 
  projects, 
  onCreateProject, 
  onCreateSpace 
}: SubSidebarProps) {
  const { t } = useTranslation()
  const pathname = usePathname()
  const [expandedSpaces, setExpandedSpaces] = useState<Record<string, boolean>>({
    all: true
  })

  // State to manage whether the sidebar is collapsed
  const [isCollapsed, setIsCollapsed] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("projects_sidebar_collapsed") === "true"
    }
    return false
  })

  const toggleCollapsed = () => {
    const next = !isCollapsed
    setIsCollapsed(next)
    if (typeof window !== "undefined") {
      localStorage.setItem("projects_sidebar_collapsed", String(next))
    }
  }

  const toggleSpace = (spaceId: string) => {
    setExpandedSpaces(prev => ({
      ...prev,
      [spaceId]: !prev[spaceId]
    }))
  }

  const getProjectsForSpace = (deptId: string) => {
    return projects.filter(p => p.departmentId === deptId)
  }

  return (
    <div className={cn(
      "border-r border-border/60 bg-sidebar/50 dark:bg-zinc-950/25 backdrop-blur-xl flex flex-col h-[calc(100vh-4rem)] select-none transition-all duration-300 ease-in-out shrink-0", 
      isCollapsed ? "w-16" : "w-64"
    )}>
      {/* Sidebar Header */}
      <div className={cn("p-4 border-b border-border/50 flex flex-col gap-3", isCollapsed && "items-center px-2")}>
        {!isCollapsed ? (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm shadow-md">
                PM
              </div>
              <div>
                <h2 className="text-[15px] font-bold tracking-tight leading-none text-sidebar-foreground">Project Hub</h2>
                <span className="text-[9px] text-sidebar-foreground/50 uppercase font-bold tracking-widest mt-1 block">Workspace</span>
              </div>
            </div>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={toggleCollapsed} 
              className="h-7 w-7 text-sidebar-foreground/60 hover:text-sidebar-accent-foreground hover:bg-sidebar-accent cursor-pointer rounded-md"
              title="Collapse Sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4">
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={toggleCollapsed} 
              className="h-8 w-8 text-sidebar-foreground/60 hover:text-sidebar-accent-foreground hover:bg-sidebar-accent cursor-pointer rounded-md"
              title="Expand Sidebar"
            >
              <PanelLeftOpen className="h-4.5 w-4.5" />
            </Button>
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm shadow-md shrink-0">
              PM
            </div>
          </div>
        )}

        {/* Global Dashboard Navigation */}
        <div className={cn("space-y-1 w-full", isCollapsed && "flex justify-center")}>
          {!isCollapsed ? (
            <Button
              asChild
              variant="ghost"
              size="sm"
              className={cn(
                "w-full justify-start gap-2.5 h-9.5 text-sm font-medium rounded-xl hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground cursor-pointer transition-all",
                pathname === "/projects" 
                  ? "bg-sidebar-accent text-sidebar-accent-foreground font-bold shadow-sm" 
                  : "text-sidebar-foreground/75"
              )}
            >
              <Link href="/projects">
                <LayoutDashboard className="h-4 w-4 shrink-0" />
                <span>Workspace Dashboard</span>
              </Link>
            </Button>
          ) : (
            <Button
              asChild
              variant="ghost"
              size="icon"
              className={cn(
                "h-9 w-9 rounded-lg flex items-center justify-center shrink-0 cursor-pointer hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors",
                pathname === "/projects" 
                  ? "bg-sidebar-accent text-sidebar-accent-foreground" 
                  : "text-sidebar-foreground/75"
              )}
              title="Workspace Dashboard"
            >
              <Link href="/projects">
                <LayoutDashboard className="h-4.5 w-4.5" />
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Spaces / Lists Navigation */}
      <div className="flex-1 overflow-hidden flex flex-col">
        <div className={cn("px-4 pt-4 pb-2 flex items-center justify-between", isCollapsed && "justify-center px-2")}>
          {!isCollapsed ? (
            <>
              <span className="text-[11px] font-bold text-sidebar-foreground/50 uppercase tracking-wider flex items-center gap-2">
                <Layers className="h-3.5 w-3.5 text-sidebar-foreground/40" /> SPACES
              </span>
              <div className="flex items-center gap-1">
                {onCreateSpace && (
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    onClick={onCreateSpace} 
                    className="h-6 w-6 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground rounded-md cursor-pointer flex items-center justify-center"
                    title="Create Space (Department)"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </>
          ) : (
            <span className="text-[10px] font-bold text-sidebar-foreground/60 uppercase tracking-widest" title="Spaces">
              <Layers className="h-4.5 w-4.5" />
            </span>
          )}
        </div>

        <ScrollArea className="flex-1 px-2">
          <div className={cn("space-y-1 py-2", isCollapsed && "flex flex-col items-center gap-1")}>
            {departments.map((dept) => {
              const isExpanded = expandedSpaces[dept.id] ?? false
              const spaceProjects = getProjectsForSpace(dept.id)
              const hasProjects = spaceProjects.length > 0
              const hasActiveProject = spaceProjects.some(p => pathname.startsWith(`/projects/${p.id}`))

              if (isCollapsed) {
                return (
                  <DropdownMenu key={dept.id} modal={false}>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        className={cn(
                          "h-9 w-9 rounded-lg p-0 flex items-center justify-center relative hover:bg-sidebar-accent hover:text-sidebar-accent-foreground cursor-pointer shrink-0 transition-colors",
                          hasActiveProject
                            ? "bg-sidebar-accent text-sidebar-accent-foreground"
                            : "text-sidebar-foreground/75"
                        )}
                        title={dept.name}
                      >
                        <div 
                          className="w-3 h-3 rounded-full shrink-0 shadow-sm border border-black/10" 
                          style={{ backgroundColor: dept.isActive === false ? "#9ca3af" : "#6366f1" }} 
                        />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent side="right" align="start" className="w-56 p-1.5 rounded-xl border border-border/80 shadow-lg bg-popover text-popover-foreground">
                      <div className="px-2 py-1.5 text-[10px] font-bold text-muted-foreground uppercase tracking-widest border-b border-border/50 mb-1">
                        {dept.name} Projects
                      </div>
                      {spaceProjects.map((p) => {
                        const isProjectActive = pathname.startsWith(`/projects/${p.id}`)
                        return (
                          <DropdownMenuItem key={p.id} asChild>
                            <Link 
                              href={`/projects/${p.id}`} 
                              className={cn(
                                "flex items-center gap-2 text-xs cursor-pointer py-1.5 px-2 rounded-md hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors",
                                isProjectActive && "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                              )}
                            >
                              <Folder className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                              <span className="truncate">{p.name}</span>
                            </Link>
                          </DropdownMenuItem>
                        )
                      })}
                      {spaceProjects.length === 0 && (
                        <div className="text-[10px] text-muted-foreground/60 italic px-2 py-1.5">
                          No Projects yet
                        </div>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )
              }

              return (
                <div key={dept.id} className="space-y-0.5">
                  <div 
                    className={cn(
                      "flex items-center justify-between group px-2.5 py-2 rounded-xl text-sm font-medium text-sidebar-foreground/80 hover:text-sidebar-accent-foreground hover:bg-sidebar-accent/50 transition-all cursor-pointer"
                    )}
                    onClick={() => toggleSpace(dept.id)}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sidebar-foreground/40 group-hover:text-sidebar-accent-foreground shrink-0 transition-colors">
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </span>
                      <div 
                        className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm border border-black/5" 
                        style={{ backgroundColor: dept.isActive === false ? "#9ca3af" : "#6366f1" }} 
                      />
                      <span className="truncate pr-1 text-sidebar-foreground/90 font-medium">{dept.name}</span>
                    </div>
                    {onCreateProject && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={(e) => {
                          e.stopPropagation()
                          onCreateProject()
                        }}
                        className="h-4 w-4 opacity-0 group-hover:opacity-100 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground rounded transition-all shrink-0 cursor-pointer"
                        title="Add List (Project)"
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    )}
                  </div>

                  {isExpanded && (
                    <div className="pl-6.5 space-y-0.5 mt-0.5">
                      {spaceProjects.map((p) => {
                        const isActive = pathname.startsWith(`/projects/${p.id}`)
                        return (
                          <Button
                            key={p.id}
                            asChild
                            variant="ghost"
                            size="sm"
                            className={cn(
                              "w-full justify-start gap-2 h-8.5 text-sm font-medium rounded-xl px-2.5 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-all",
                              isActive
                                ? "bg-sidebar-accent text-sidebar-accent-foreground font-bold shadow-sm"
                                : "text-sidebar-foreground/70"
                            )}
                          >
                            <Link href={`/projects/${p.id}`}>
                              {isActive ? (
                                <FolderOpen className="h-3.5 w-3.5 shrink-0 text-sidebar-accent-foreground" />
                              ) : (
                                <Folder className="h-3.5 w-3.5 shrink-0 text-sidebar-foreground/50" />
                              )}
                              <span className="truncate">{p.name}</span>
                            </Link>
                          </Button>
                        )
                      })}
                      {!hasProjects && (
                        <div className="text-[10px] text-sidebar-foreground/50 italic py-1 pl-6.5">
                          No Lists yet
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}

            {departments.length === 0 && (
              <div className="text-center py-6 text-xs text-sidebar-foreground/60">
                No Spaces found
              </div>
            )}
          </div>
        </ScrollArea>
      </div>

      {/* Sidebar Footer */}
      <div className={cn("p-3 border-t border-border/50 bg-muted/20 flex flex-col gap-2", isCollapsed && "items-center px-2")}>
        {!isCollapsed ? (
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-center gap-1.5 h-9.5 text-sm font-medium border-border/60 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground rounded-xl transition-all shadow-sm cursor-pointer"
            onClick={onCreateProject}
          >
            <PlusCircle className="h-4 w-4" />
            <span>New Project / List</span>
          </Button>
        ) : (
          <Button
            variant="outline"
            size="icon"
            className="h-9.5 w-9.5 flex items-center justify-center border-border/60 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground rounded-xl shadow-sm cursor-pointer"
            onClick={onCreateProject}
            title="New Project / List"
          >
            <PlusCircle className="h-4.5 w-4.5" />
          </Button>
        )}
      </div>
    </div>
  )
}

