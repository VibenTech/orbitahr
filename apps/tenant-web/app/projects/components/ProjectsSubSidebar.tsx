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
  PanelLeftOpen,
  Loader2
} from "lucide-react"
import { useTranslation } from "react-i18next"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { apiClient } from "@/lib/api"
import { toast } from "sonner"
import * as LucideIcons from "lucide-react"

const COLOR_MAP: Record<string, string> = {
  indigo: "#6366f1",
  blue: "#3b82f6",
  green: "#22c55e",
  red: "#ef4444",
  yellow: "#eab308",
  purple: "#a855f7",
  pink: "#ec4899",
  orange: "#f97316",
  gray: "#6b7280",
  rose: "#f43f5e",
  cyan: "#06b6d4",
}

const CURATED_COLORS = [
  { name: "indigo", value: "#6366f1" },
  { name: "blue", value: "#3b82f6" },
  { name: "cyan", value: "#06b6d4" },
  { name: "green", value: "#22c55e" },
  { name: "yellow", value: "#eab308" },
  { name: "orange", value: "#f97316" },
  { name: "red", value: "#ef4444" },
  { name: "rose", value: "#f43f5e" },
  { name: "pink", value: "#ec4899" },
  { name: "purple", value: "#a855f7" },
  { name: "gray", value: "#6b7280" },
]

const CURATED_ICONS = [
  "Layers",
  "Sparkles",
  "Target",
  "Briefcase",
  "Activity",
  "GraduationCap",
  "Heart",
  "Home",
  "Globe",
  "Users",
  "Star",
  "Settings"
]

function SpaceIcon({ name, color, className }: { name?: string | null; color?: string; className?: string }) {
  const hexColor = color ? (COLOR_MAP[color] || color) : "#6366f1"
  if (!name) {
    return (
      <div 
        className="w-3.5 h-3.5 rounded-full shrink-0 shadow-sm border border-black/10" 
        style={{ backgroundColor: hexColor }} 
      />
    )
  }
  const IconComponent = (LucideIcons as any)[name]
  if (!IconComponent) {
    return (
      <div 
        className="w-3.5 h-3.5 rounded-full shrink-0 shadow-sm border border-black/10" 
        style={{ backgroundColor: hexColor }} 
      />
    )
  }
  return <IconComponent className={className} style={{ color: hexColor }} />
}

interface SubSidebarProps {
  spaces: any[]
  projects: any[]
  onCreateProject?: () => void
  onSpaceCreated?: () => void
}

export function ProjectsSubSidebar({ 
  spaces, 
  projects, 
  onCreateProject, 
  onSpaceCreated 
}: SubSidebarProps) {
  const { t } = useTranslation()
  const pathname = usePathname()
  
  // State for spaces sidebar
  const [expandedSpaces, setExpandedSpaces] = useState<Record<string, boolean>>({
    all: true
  })
  const [isCollapsed, setIsCollapsed] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("projects_sidebar_collapsed") === "true"
    }
    return false
  })

  // State for Space creation dialog
  const [showCreateSpaceModal, setShowCreateSpaceModal] = useState(false)
  const [spaceName, setSpaceName] = useState("")
  const [spaceDescription, setSpaceDescription] = useState("")
  const [selectedColor, setSelectedColor] = useState("indigo")
  const [selectedIcon, setSelectedIcon] = useState("Layers")
  const [isCreatingSpace, setIsCreatingSpace] = useState(false)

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

  const getProjectsForSpace = (spaceId: string) => {
    return projects.filter(p => p.spaceId === spaceId)
  }

  const handleCreateSpaceSubmit = async () => {
    if (!spaceName.trim()) return
    setIsCreatingSpace(true)
    try {
      const res = await apiClient.createSpace({
        name: spaceName.trim(),
        description: spaceDescription.trim() || undefined,
        color: selectedColor,
        icon: selectedIcon,
      })
      if (res.success) {
        toast.success("Space created successfully")
        setSpaceName("")
        setSpaceDescription("")
        setSelectedColor("indigo")
        setSelectedIcon("Layers")
        setShowCreateSpaceModal(false)
        if (onSpaceCreated) {
          onSpaceCreated()
        }
      } else {
        toast.error(res.message || "Failed to create space")
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create space")
    } finally {
      setIsCreatingSpace(false)
    }
  }

  return (
    <>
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
                  <LayoutDashboard className="h-4 w-4 shrink-0 text-indigo-500" />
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
                  <LayoutDashboard className="h-4.5 w-4.5 text-indigo-500" />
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
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    onClick={() => setShowCreateSpaceModal(true)} 
                    className="h-6 w-6 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground rounded-md cursor-pointer flex items-center justify-center text-sidebar-foreground/60"
                    title="Create Space"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </>
            ) : (
              <span className="text-[10px] font-bold text-sidebar-foreground/60 uppercase tracking-widest cursor-pointer" onClick={() => setShowCreateSpaceModal(true)} title="Create Space">
                <Layers className="h-4.5 w-4.5" />
              </span>
            )}
          </div>

          <ScrollArea className="flex-1 px-2">
            <div className={cn("space-y-1 py-2", isCollapsed && "flex flex-col items-center gap-1")}>
              {spaces.map((space) => {
                const isExpanded = expandedSpaces[space.id] ?? false
                const spaceProjects = getProjectsForSpace(space.id)
                const hasProjects = spaceProjects.length > 0
                const hasActiveProject = spaceProjects.some(p => pathname.startsWith(`/projects/${p.id}`))

                if (isCollapsed) {
                  return (
                    <DropdownMenu key={space.id} modal={false}>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          className={cn(
                            "h-9 w-9 rounded-lg p-0 flex items-center justify-center relative hover:bg-sidebar-accent hover:text-sidebar-accent-foreground cursor-pointer shrink-0 transition-colors",
                            hasActiveProject
                              ? "bg-sidebar-accent text-sidebar-accent-foreground"
                              : "text-sidebar-foreground/75"
                          )}
                          title={space.name}
                        >
                          <SpaceIcon name={space.icon} color={space.isActive === false ? "gray" : space.color} className="h-4.5 w-4.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent side="right" align="start" className="w-56 p-1.5 rounded-xl border border-border/80 shadow-lg bg-popover text-popover-foreground">
                        <div className="px-2 py-1.5 text-[10px] font-bold text-muted-foreground uppercase tracking-widest border-b border-border/50 mb-1">
                          {space.name} Projects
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
                  <div key={space.id} className="space-y-0.5">
                    <div 
                      className={cn(
                        "flex items-center justify-between group px-2.5 py-2 rounded-xl text-sm font-medium text-sidebar-foreground/80 hover:text-sidebar-accent-foreground hover:bg-sidebar-accent/50 transition-all cursor-pointer"
                      )}
                      onClick={() => toggleSpace(space.id)}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sidebar-foreground/40 group-hover:text-sidebar-accent-foreground shrink-0 transition-colors">
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                        </span>
                        <SpaceIcon name={space.icon} color={space.isActive === false ? "gray" : space.color} className="h-4 w-4 shrink-0" />
                        <span className="truncate pr-1 text-sidebar-foreground/90 font-medium">{space.name}</span>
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
                          title="Add Project"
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
                            No Projects yet
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}

              {spaces.length === 0 && (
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
              <PlusCircle className="h-4 w-4 text-indigo-500" />
              <span>New Project</span>
            </Button>
          ) : (
            <Button
              variant="outline"
              size="icon"
              className="h-9.5 w-9.5 flex items-center justify-center border-border/60 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground rounded-xl shadow-sm cursor-pointer"
              onClick={onCreateProject}
              title="New Project"
            >
              <PlusCircle className="h-4.5 w-4.5 text-indigo-500" />
            </Button>
          )}
        </div>
      </div>

      {/* Create Space Sheet */}
      <Sheet open={showCreateSpaceModal} onOpenChange={(open) => { if (!isCreatingSpace) setShowCreateSpaceModal(open) }}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle className="text-xl font-bold flex items-center gap-2">
              <Layers className="h-5 w-5 text-indigo-500" /> Create New Space
            </SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground mt-1">
              Spaces are high-level project containers. Customise your space with unique colors and icons.
            </SheetDescription>
          </SheetHeader>

          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {/* Space Name */}
              <div className="space-y-2">
                <Label htmlFor="space-name" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Space Name</Label>
                <Input
                  id="space-name"
                  value={spaceName}
                  onChange={(e) => setSpaceName(e.target.value)}
                  placeholder="e.g. Engineering, Marketing, Operations"
                  className="rounded-xl border-border/80 focus-visible:ring-indigo-500 text-sm h-10"
                />
              </div>

              {/* Description */}
              <div className="space-y-2">
                <Label htmlFor="space-description" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Description</Label>
                <Textarea
                  id="space-description"
                  value={spaceDescription}
                  onChange={(e) => setSpaceDescription(e.target.value)}
                  placeholder="What is this space for?"
                  rows={2}
                  className="rounded-xl border-border/80 focus-visible:ring-indigo-500 text-sm resize-none"
                />
              </div>

              {/* Color Picker */}
              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block">Theme Color</Label>
                <div className="flex flex-wrap gap-2.5 p-3 bg-muted/40 rounded-xl border border-border/40">
                  {CURATED_COLORS.map((c) => {
                    const isSelected = selectedColor === c.name
                    return (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() => setSelectedColor(c.name)}
                        className={cn(
                          "w-6 h-6 rounded-full border border-black/10 shadow-sm relative transition-transform hover:scale-110 cursor-pointer",
                          isSelected && "ring-2 ring-indigo-500 ring-offset-2 scale-110"
                        )}
                        style={{ backgroundColor: c.value }}
                        title={c.name}
                      />
                    )
                  })}
                </div>
              </div>

              {/* Icon Picker */}
              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block">Space Icon</Label>
                <div className="grid grid-cols-6 gap-2 p-3 bg-muted/40 rounded-xl border border-border/40">
                  {CURATED_ICONS.map((iconName) => {
                    const Icon = (LucideIcons as any)[iconName]
                    const isSelected = selectedIcon === iconName
                    if (!Icon) return null
                    return (
                      <button
                        key={iconName}
                        type="button"
                        onClick={() => setSelectedIcon(iconName)}
                        className={cn(
                          "h-10 rounded-lg flex items-center justify-center hover:bg-white/80 dark:hover:bg-zinc-800 transition-colors border border-transparent cursor-pointer text-muted-foreground",
                          isSelected && "bg-white dark:bg-zinc-900 border-border/80 text-indigo-600 dark:text-indigo-400 shadow-sm"
                        )}
                        title={iconName}
                      >
                        <Icon className="h-5 w-5" />
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowCreateSpaceModal(false)}
                disabled={isCreatingSpace}
                className="flex-1 rounded-xl border-border/85"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleCreateSpaceSubmit}
                disabled={!spaceName.trim() || isCreatingSpace}
                className="flex-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
              >
                {isCreatingSpace ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating...
                  </>
                ) : (
                  "Create Space"
                )}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
