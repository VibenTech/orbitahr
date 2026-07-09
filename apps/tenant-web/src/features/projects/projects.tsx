"use client";

import * as React from "react";
import { Avatar, AvatarGroup } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  OrbitaSheet, OrbitaSheetContent, OrbitaSheetHeader, OrbitaSheetBody, OrbitaSheetFooter,
} from "@/components/ui/orbita-sheet";
import { FormBuilder, type FieldDef } from "@/components/shared/form-field";
import {
  FolderKanban, Plus, LayoutGrid, List, Calendar, BarChart3, Settings2,
  Search, ChevronDown, Flag, CheckCircle2, Circle,
  CalendarDays, MessageSquare, Filter, Star, X, Menu,
  Folder, Code, Palette, Rocket, Users, Clock,
  ChevronRight, Trash2, Pencil, GripVertical, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useProjects, useTasks, useSpaces, useEmployees } from "@/hooks/use-entities";
import type { Project, Task, Space, User } from "@/types";
import {
  DndContext, DragOverlay, useDraggable, useDroppable,
  PointerSensor, useSensor, useSensors, closestCorners,
  type DragEndEvent, type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";

// ─── Constants ───

const PRIORITY_CONFIG: Record<string, { label: string; color: string; icon: LucideIcon }> = {
  URGENT: { label: "Urgent", color: "text-destructive bg-destructive/10", icon: Flag },
  HIGH: { label: "High", color: "text-orange-600 bg-orange-500/10", icon: Flag },
  MEDIUM: { label: "Medium", color: "text-primary bg-primary/10", icon: Flag },
  LOW: { label: "Low", color: "text-muted-foreground bg-muted", icon: Flag },
};

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  TODO: { label: "To Do", color: "bg-secondary text-secondary-foreground" },
  IN_PROGRESS: { label: "In Progress", color: "bg-primary/10 text-primary" },
  IN_REVIEW: { label: "In Review", color: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning" },
  COMPLETED: { label: "Done", color: "bg-success/10 text-success" },
  CANCELLED: { label: "Cancelled", color: "bg-destructive/10 text-destructive" },
};

const SPACE_ICONS: Record<string, LucideIcon> = { code: Code, palette: Palette, rocket: Rocket };
const SPACE_COLORS: Record<string, string> = {
  blue: "from-blue-500 to-indigo-600",
  violet: "from-violet-500 to-purple-600",
  emerald: "from-emerald-500 to-teal-600",
};

const EMPLOYEE_NAMES: Record<string, string> = {
  e1: "Alex Morgan", e2: "Sarah Chen", e3: "Marcus Reid", e4: "Priya Patel",
  e5: "Diego Torres", e6: "Aisha Khan", e7: "Tom Walsh", e8: "Elena Rossi",
  e9: "James Park", e10: "Nora Lindqvist", e11: "Omar Haddad", e12: "Lisa Chang",
};

type ViewMode = "board" | "list" | "calendar" | "workload" | "team";

// ─── Main Module ───

export function ProjectsModule() {
  const { items: spaces } = useSpaces();
  const { items: projects } = useProjects();
  const { items: tasks } = useTasks();
  const { items: employees } = useEmployees();

  const [selectedSpaceId, setSelectedSpaceId] = React.useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = React.useState<string | null>(null);
  const [view, setView] = React.useState<ViewMode>("board");
  const [search, setSearch] = React.useState("");
  const [selectedTask, setSelectedTask] = React.useState<Task | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = React.useState(false);
  const [createTaskOpen, setCreateTaskOpen] = React.useState(false);

  // Auto-select first space and project
  React.useEffect(() => {
    if (!selectedSpaceId && spaces.length > 0) setSelectedSpaceId(spaces[0].id);
  }, [spaces, selectedSpaceId]);

  React.useEffect(() => {
    if (!selectedProjectId && projects.length > 0) {
      const firstInSpace = projects.find((p) => p.spaceId === selectedSpaceId);
      if (firstInSpace) setSelectedProjectId(firstInSpace.id);
    }
  }, [projects, selectedSpaceId, selectedProjectId]);

  const currentProject = projects.find((p) => p.id === selectedProjectId);
  const projectTasks = tasks.filter((t) => t.projectId === selectedProjectId);
  const filteredTasks = search
    ? projectTasks.filter((t) => t.title.toLowerCase().includes(search.toLowerCase()))
    : projectTasks;

  const taskStats = {
    total: projectTasks.length,
    todo: projectTasks.filter((t) => t.status === "TODO").length,
    inProgress: projectTasks.filter((t) => t.status === "IN_PROGRESS").length,
    inReview: projectTasks.filter((t) => t.status === "IN_REVIEW").length,
    done: projectTasks.filter((t) => t.status === "COMPLETED").length,
  };

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* ─── Mobile sidebar overlay ─── */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileSidebarOpen(false)} />
          <div className="absolute left-0 top-0 h-full w-64 animate-slide-in">
            <SpaceSidebar
              spaces={spaces}
              projects={projects}
              selectedSpaceId={selectedSpaceId}
              selectedProjectId={selectedProjectId}
              onSelectSpace={(id) => { setSelectedSpaceId(id); setMobileSidebarOpen(false); }}
              onSelectProject={(id) => { setSelectedProjectId(id); setMobileSidebarOpen(false); }}
              mobile
            />
          </div>
        </div>
      )}

      {/* ─── Desktop Space Sidebar ─── */}
      <SpaceSidebar
        spaces={spaces}
        projects={projects}
        selectedSpaceId={selectedSpaceId}
        selectedProjectId={selectedProjectId}
        onSelectSpace={setSelectedSpaceId}
        onSelectProject={setSelectedProjectId}
      />

      {/* ─── Main Content ─── */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {currentProject ? (
          <ProjectView
            project={currentProject}
            tasks={filteredTasks}
            allTasks={projectTasks}
            view={view}
            onViewChange={setView}
            search={search}
            onSearch={setSearch}
            taskStats={taskStats}
            onSelectTask={setSelectedTask}
            spaces={spaces}
            employees={employees}
            onCreateTask={() => setCreateTaskOpen(true)}
            onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          />
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <div className="text-center">
              <FolderKanban className="mx-auto h-12 w-12 text-muted-foreground/40" />
              <p className="mt-3 text-sm font-medium text-foreground">Select a project</p>
              <p className="text-[13px] text-muted-foreground">Choose a project from the sidebar to get started</p>
            </div>
          </div>
        )}
      </div>

      {/* ─── Task Detail Slide-over ─── */}
      {selectedTask && (
        <TaskDetail task={selectedTask} onClose={() => setSelectedTask(null)} />
      )}

      {/* ─── Create Task Sheet ─── */}
      {createTaskOpen && currentProject && (
        <CreateTaskSheet
          projectId={currentProject.id}
          projectName={currentProject.name}
          employees={employees}
          onClose={() => setCreateTaskOpen(false)}
        />
      )}
    </div>
  );
}

/* ─── Space Sidebar ─── */

function SpaceSidebar({
  spaces, projects, selectedSpaceId, selectedProjectId, onSelectSpace, onSelectProject, mobile,
}: {
  spaces: Space[];
  projects: Project[];
  selectedSpaceId: string | null;
  selectedProjectId: string | null;
  onSelectSpace: (id: string) => void;
  onSelectProject: (id: string) => void;
  mobile?: boolean;
}) {
  return (
    <aside className={cn(
      "w-60 shrink-0 border-r border-border bg-card flex-col",
      mobile ? "flex h-full" : "hidden lg:flex",
    )}>
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-4">
        <FolderKanban className="h-4 w-4 text-primary" />
        <span className="text-sm font-semibold">Projects</span>
        <Button variant="ghost" size="icon-sm" className="ml-auto" onClick={() => toast.success("Create space — opening form")}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin p-2">
        {spaces.map((space) => {
          const spaceProjects = projects.filter((p) => p.spaceId === space.id);
          const isActive = selectedSpaceId === space.id;
          const Icon = SPACE_ICONS[space.icon ?? "code"] ?? Code;
          return (
            <div key={space.id} className="mb-1">
              <button
                onClick={() => onSelectSpace(space.id)}
                className={cn("flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors", isActive ? "bg-muted" : "hover:bg-muted/50")}
              >
                <div className={cn("flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br text-white", SPACE_COLORS[space.color ?? "blue"])}>
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <span className="flex-1 truncate text-[13px] font-medium text-foreground">{space.name}</span>
                <ChevronDown className={cn("h-3.5 w-3.5 text-muted-foreground transition-transform", isActive && "rotate-180")} />
              </button>

              {isActive && (
                <div className="ml-3 mt-0.5 border-l border-border pl-2">
                  {spaceProjects.map((project) => {
                    const isSel = selectedProjectId === project.id;
                    return (
                      <button
                        key={project.id}
                        onClick={() => onSelectProject(project.id)}
                        className={cn("flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors", isSel ? "bg-primary/10 text-primary" : "hover:bg-muted/50 text-muted-foreground")}
                      >
                        <Folder className={cn("h-3.5 w-3.5 shrink-0", isSel ? "text-primary" : "text-muted-foreground/60")} />
                        <span className="flex-1 truncate text-[13px]">{project.name}</span>
                      </button>
                    );
                  })}
                  <button onClick={() => toast.success("Create project — opening form")} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12px] text-muted-foreground/60 transition-colors hover:bg-muted/50">
                    <Plus className="h-3.5 w-3.5" /> New project
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}

/* ─── Project View ─── */

function ProjectView({
  project, tasks, allTasks, view, onViewChange, search, onSearch, taskStats, onSelectTask, spaces, employees, onCreateTask, onOpenMobileSidebar,
}: {
  project: Project;
  tasks: Task[];
  allTasks: Task[];
  view: ViewMode;
  onViewChange: (v: ViewMode) => void;
  search: string;
  onSearch: (v: string) => void;
  taskStats: { total: number; todo: number; inProgress: number; inReview: number; done: number };
  onSelectTask: (t: Task) => void;
  spaces: Space[];
  employees: User[];
  onCreateTask: () => void;
  onOpenMobileSidebar: () => void;
}) {
  const space = spaces.find((s) => s.id === project.spaceId);
  const progress = taskStats.total > 0 ? Math.round((taskStats.done / taskStats.total) * 100) : 0;

  const views: { id: ViewMode; label: string; icon: LucideIcon }[] = [
    { id: "board", label: "Board", icon: LayoutGrid },
    { id: "list", label: "List", icon: List },
    { id: "calendar", label: "Calendar", icon: Calendar },
    { id: "workload", label: "Workload", icon: BarChart3 },
    { id: "team", label: "Team", icon: Users },
  ];

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Project Header */}
      <div className="shrink-0 border-b border-border bg-card px-4 py-3 lg:px-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-start gap-2">
            {/* Mobile menu button — inline beside breadcrumb */}
            <button
              onClick={() => onOpenMobileSidebar()}
              className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card transition-colors hover:bg-muted lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
                <span className="hidden sm:inline">{space?.name}</span>
                <ChevronRight className="hidden h-3 w-3 sm:inline" />
                <span className="truncate font-medium text-foreground">{project.name}</span>
              </div>
              <h1 className="mt-0.5 text-lg font-semibold tracking-tight lg:text-xl">{project.name}</h1>
              <p className="mt-0.5 hidden text-[13px] text-muted-foreground sm:block">{project.description}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="hidden sm:inline-flex" onClick={() => toast.success("Project settings — opening")}>
              <Settings2 className="h-4 w-4" />
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={onCreateTask}>
              <Plus className="h-4 w-4" /> <span className="hidden sm:inline">New Task</span>
            </Button>
          </div>
        </div>

        {/* Stats bar */}
        <div className="mt-3 flex flex-wrap items-center gap-2 lg:gap-4">
          <div className="flex items-center gap-2">
            <div className="h-1.5 w-20 rounded-full bg-muted overflow-hidden lg:w-32">
              <div className="h-full rounded-full bg-success transition-all" style={{ width: `${progress}%` }} />
            </div>
            <span className="text-[12px] font-medium tabular-nums text-muted-foreground">{progress}%</span>
          </div>
          <span className="hidden text-[12px] text-muted-foreground lg:inline">·</span>
          <span className="text-[12px] text-muted-foreground">{taskStats.total} tasks</span>
          <Badge variant="secondary" size="sm">{taskStats.todo} To Do</Badge>
          <Badge variant="default" size="sm">{taskStats.inProgress} Active</Badge>
          <Badge variant="warning" size="sm" className="hidden sm:inline-flex">{taskStats.inReview} Review</Badge>
          <Badge variant="success" size="sm">{taskStats.done} Done</Badge>
        </div>
      </div>

      {/* View Toolbar */}
      <div className="flex shrink-0 items-center gap-2 border-b border-border bg-card px-4 py-2 lg:px-6">
        <div className="flex items-center gap-0.5 overflow-x-auto scrollbar-thin rounded-lg border border-border bg-muted/50 p-0.5">
          {views.map((v) => (
            <button
              key={v.id}
              onClick={() => onViewChange(v.id)}
              className={cn("flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12px] font-medium transition-all", view === v.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
            >
              <v.icon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{v.label}</span>
            </button>
          ))}
        </div>

        <div className="relative ml-auto w-32 sm:w-48">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Search tasks…"
            className="h-8 w-full rounded-lg border border-border bg-card pl-8 pr-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <Button variant="ghost" size="icon-sm" onClick={() => toast.success("Filters — opening panel")}>
          <Filter className="h-4 w-4 text-muted-foreground" />
        </Button>
      </div>

      {/* View Content */}
      <div className="min-h-0 flex-1 overflow-hidden">
        {view === "board" && <BoardView tasks={tasks} project={project} onSelectTask={onSelectTask} />}
        {view === "list" && <ListView tasks={tasks} onSelectTask={onSelectTask} />}
        {view === "calendar" && <CalendarView tasks={tasks} onSelectTask={onSelectTask} />}
        {view === "workload" && <WorkloadView tasks={allTasks} />}
        {view === "team" && <TeamView project={project} tasks={allTasks} employees={employees} />}
      </div>
    </div>
  );
}

/* ─── Board View (Kanban with drag & drop) ─── */

function BoardView({ tasks, project, onSelectTask }: { tasks: Task[]; project: Project; onSelectTask: (t: Task) => void }) {
  const columns = (project.kanbanColumns ?? [
    { id: "col-todo", label: "To Do", color: "secondary" },
    { id: "col-progress", label: "In Progress", color: "primary" },
    { id: "col-review", label: "In Review", color: "warning" },
    { id: "col-done", label: "Done", color: "success" },
  ]) as { id: string; label: string; color: string }[];

  const [activeId, setActiveId] = React.useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const [localTasks, setLocalTasks] = React.useState(tasks);

  React.useEffect(() => setLocalTasks(tasks), [tasks]);

  const handleDragStart = (e: DragStartEvent) => setActiveId(e.active.id as string);
  const handleDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = e;
    if (!over) return;
    const taskId = active.id as string;
    const targetCol = over.id as string;
    setLocalTasks((prev) => prev.map((t) => {
      if (t.id === taskId) {
        const statusMap: Record<string, Task["status"]> = { "col-todo": "TODO", "col-progress": "IN_PROGRESS", "col-review": "IN_REVIEW", "col-done": "COMPLETED" };
        return { ...t, columnId: targetCol, status: statusMap[targetCol] ?? t.status };
      }
      return t;
    }));
    toast.success("Task moved");
  };

  const activeTask = activeId ? localTasks.find((t) => t.id === activeId) : null;

  return (
    <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className="flex h-full gap-3 overflow-x-auto scrollbar-thin p-3 lg:gap-4 lg:p-4">
        {columns.map((col) => {
          const colTasks = localTasks.filter((t) => t.columnId === col.id);
          return <KanbanColumn key={col.id} column={col} tasks={colTasks} onSelectTask={onSelectTask} />;
        })}
      </div>
      <DragOverlay>
        {activeTask && <TaskCard task={activeTask} onClick={() => {}} isDragging />}
      </DragOverlay>
    </DndContext>
  );
}

function KanbanColumn({ column, tasks, onSelectTask }: { column: { id: string; label: string; color: string }; tasks: Task[]; onSelectTask: (t: Task) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });
  const dotColor = column.color === "primary" ? "var(--primary)" : column.color === "success" ? "var(--success)" : column.color === "warning" ? "var(--warning)" : "var(--muted-foreground)";
  return (
    <div className="flex w-64 shrink-0 flex-col sm:w-72">
      <div className="flex items-center justify-between pb-2">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ background: dotColor }} />
          <span className="text-[13px] font-semibold text-foreground">{column.label}</span>
          <span className="text-[12px] text-muted-foreground">{tasks.length}</span>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={() => toast.success("Add task to column")}>
          <Plus className="h-3.5 w-3.5" />
        </Button>
      </div>
      <div ref={setNodeRef} className={cn("flex-1 space-y-2 rounded-xl border border-border p-2 transition-colors", isOver && "border-primary/40 bg-primary/5")}>
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => <SortableTaskCard key={task.id} task={task} onClick={() => onSelectTask(task)} />)}
        </SortableContext>
        {tasks.length === 0 && <div className="flex items-center justify-center py-8 text-[12px] text-muted-foreground/50">Drop tasks here</div>}
      </div>
    </div>
  );
}

function SortableTaskCard({ task, onClick }: { task: Task; onClick: () => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: task.id });
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined;
  const [dragMoved, setDragMoved] = React.useState(false);

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={cn(isDragging && "opacity-50")}
      onPointerDown={() => setDragMoved(false)}
      onPointerMove={() => setDragMoved(true)}
      onPointerUp={() => { if (!dragMoved) onClick(); }}
    >
      <TaskCard task={task} onClick={() => { if (!dragMoved) onClick(); }} />
    </div>
  );
}

function TaskCard({ task, onClick, isDragging }: { task: Task; onClick: () => void; isDragging?: boolean }) {
  const prio = PRIORITY_CONFIG[task.priority] ?? PRIORITY_CONFIG.MEDIUM;
  const assignees = (task.assigneeIds ?? []).map((id) => ({ name: EMPLOYEE_NAMES[id] ?? id }));
  const subtaskCount = task.subtasks?.length ?? 0;

  return (
    <div onClick={onClick} className={cn("cursor-pointer rounded-lg border border-border bg-card p-3 transition-all hover:border-primary/30 hover:shadow-sm", isDragging && "shadow-premium-lg rotate-2")}>
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-muted-foreground">{task.taskNumber ?? "TASK"}</span>
        <span className={cn("flex items-center gap-0.5 rounded px-1 py-0.5 text-[10px] font-medium", prio.color)}>
          <Flag className="h-2.5 w-2.5" /> {prio.label}
        </span>
      </div>
      <p className="mt-1.5 text-[13px] font-medium leading-snug text-foreground">{task.title}</p>
      {task.tags && task.tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {task.tags.slice(0, 3).map((tag) => <span key={tag} className="rounded-md bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">{tag}</span>)}
        </div>
      )}
      <div className="mt-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {task.dueDate && <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground"><CalendarDays className="h-3 w-3" />{new Date(task.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>}
          {task.storyPoints != null && <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground"><Circle className="h-2.5 w-2.5 fill-current" />{task.storyPoints} SP</span>}
          {subtaskCount > 0 && <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground"><CheckCircle2 className="h-3 w-3" />{subtaskCount}</span>}
        </div>
        {assignees.length > 0 && <AvatarGroup names={assignees} max={3} size="xs" />}
      </div>
    </div>
  );
}

/* ─── List View ─── */

function ListView({ tasks, onSelectTask }: { tasks: Task[]; onSelectTask: (t: Task) => void }) {
  return (
    <div className="h-full overflow-auto scrollbar-thin">
      <table className="w-full text-sm">
        <thead className="sticky top-0 z-10 bg-card">
          <tr className="border-b border-border">
            <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Task</th>
            <th className="hidden px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground sm:table-cell">Status</th>
            <th className="hidden px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground md:table-cell">Priority</th>
            <th className="hidden px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground lg:table-cell">Assignee</th>
            <th className="px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Due</th>
            <th className="hidden px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wide text-muted-foreground sm:table-cell">SP</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => {
            const status = STATUS_CONFIG[task.status] ?? STATUS_CONFIG.TODO;
            const prio = PRIORITY_CONFIG[task.priority] ?? PRIORITY_CONFIG.MEDIUM;
            return (
              <tr key={task.id} onClick={() => onSelectTask(task)} className="cursor-pointer border-b border-border/60 transition-colors hover:bg-muted/40">
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    {task.isComplete ? <CheckCircle2 className="h-4 w-4 text-success shrink-0" /> : <Circle className="h-4 w-4 text-muted-foreground shrink-0" />}
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-foreground">{task.title}</p>
                      <p className="text-[11px] text-muted-foreground">{task.taskNumber}{task.subtasks && task.subtasks.length > 0 ? ` · ${task.subtasks.length} subtasks` : ""}</p>
                    </div>
                  </div>
                </td>
                <td className="hidden px-3 py-2.5 sm:table-cell"><span className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium", status.color)}>{status.label}</span></td>
                <td className="hidden px-3 py-2.5 md:table-cell"><span className={cn("inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-medium", prio.color)}>{prio.label}</span></td>
                <td className="hidden px-3 py-2.5 lg:table-cell">{task.assigneeIds && task.assigneeIds.length > 0 ? <AvatarGroup names={task.assigneeIds.map((id) => ({ name: EMPLOYEE_NAMES[id] ?? id }))} max={2} size="xs" /> : <span className="text-[12px] text-muted-foreground">—</span>}</td>
                <td className="px-3 py-2.5">{task.dueDate ? <span className="text-[12px] tabular-nums text-muted-foreground">{new Date(task.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span> : <span className="text-[12px] text-muted-foreground">—</span>}</td>
                <td className="hidden px-3 py-2.5 text-right sm:table-cell">{task.storyPoints != null ? <span className="text-[12px] font-medium tabular-nums text-muted-foreground">{task.storyPoints}</span> : <span className="text-[12px] text-muted-foreground">—</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ─── Calendar View ─── */

function CalendarView({ tasks, onSelectTask }: { tasks: Task[]; onSelectTask: (t: Task) => void }) {
  const [currentMonth, setCurrentMonth] = React.useState(new Date(2025, 3, 1));

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const daysInMonth = lastDay.getDate();
  const startWeekday = firstDay.getDay();

  const days: (number | null)[] = [];
  for (let i = 0; i < startWeekday; i++) days.push(null);
  for (let d = 1; d <= daysInMonth; d++) days.push(d);

  const tasksByDate = React.useMemo(() => {
    const map = new Map<string, Task[]>();
    tasks.forEach((t) => { if (t.dueDate) { const key = new Date(t.dueDate).toDateString(); if (!map.has(key)) map.set(key, []); map.get(key)!.push(t); } });
    return map;
  }, [tasks]);

  return (
    <div className="flex h-full flex-col p-3 lg:p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-[15px] font-semibold">{currentMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</h3>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon-sm" onClick={() => setCurrentMonth(new Date(year, month - 1, 1))}><ChevronDown className="h-4 w-4 rotate-90" /></Button>
          <Button variant="outline" size="sm" onClick={() => setCurrentMonth(new Date(2025, 3, 1))}>Today</Button>
          <Button variant="outline" size="icon-sm" onClick={() => setCurrentMonth(new Date(year, month + 1, 1))}><ChevronDown className="h-4 w-4 -rotate-90" /></Button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="py-1.5 text-[10px] font-semibold uppercase text-muted-foreground sm:text-[11px]">{d.slice(0, 3)}</div>)}
      </div>
      <div className="grid flex-1 grid-cols-7 gap-1 overflow-y-auto scrollbar-thin">
        {days.map((day, i) => {
          const dayTasks = day ? tasksByDate.get(new Date(year, month, day).toDateString()) ?? [] : [];
          return (
            <div key={i} className={cn("min-h-[60px] rounded-lg border border-border p-1 sm:min-h-[80px]", !day && "bg-muted/20", day && "bg-card")}>
              {day && (
                <>
                  <span className="text-[11px] font-medium text-muted-foreground">{day}</span>
                  <div className="mt-1 space-y-0.5">
                    {dayTasks.slice(0, 3).map((t) => {
                      const prio = PRIORITY_CONFIG[t.priority] ?? PRIORITY_CONFIG.MEDIUM;
                      return <button key={t.id} onClick={() => onSelectTask(t)} className="flex w-full items-center gap-1 rounded px-1 py-0.5 text-left text-[10px] transition-colors hover:bg-muted"><span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", prio.color)} /><span className="truncate text-foreground">{t.title}</span></button>;
                    })}
                    {dayTasks.length > 3 && <span className="px-1 text-[10px] text-muted-foreground">+{dayTasks.length - 3} more</span>}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─── Workload View ─── */

function WorkloadView({ tasks }: { tasks: Task[] }) {
  const workload = React.useMemo(() => {
    const map = new Map<string, { name: string; total: number; estimate: number; spent: number; tasks: Task[] }>();
    tasks.forEach((t) => {
      (t.assigneeIds ?? []).forEach((id) => {
        if (!map.has(id)) map.set(id, { name: EMPLOYEE_NAMES[id] ?? id, total: 0, estimate: 0, spent: 0, tasks: [] });
        const w = map.get(id)!;
        w.total++; w.estimate += t.timeEstimate ?? 0; w.spent += t.timeSpent ?? 0; w.tasks.push(t);
      });
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [tasks]);

  const maxEstimate = Math.max(...workload.map((w) => w.estimate), 1);

  return (
    <div className="h-full overflow-y-auto scrollbar-thin p-3 lg:p-4">
      <h3 className="mb-4 text-[15px] font-semibold">Team Workload</h3>
      <div className="space-y-3">
        {workload.map((w) => {
          const pct = Math.round((w.estimate / maxEstimate) * 100);
          const hoursEst = Math.round(w.estimate / 60);
          const hoursSpent = Math.round(w.spent / 60);
          return (
            <div key={w.name} className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center gap-3">
                <Avatar name={w.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <p className="text-[13px] font-medium text-foreground">{w.name}</p>
                    <span className="text-[12px] text-muted-foreground">{w.total} tasks · {hoursEst}h est · {hoursSpent}h logged</span>
                  </div>
                  <div className="mt-1.5 h-2 rounded-full bg-muted overflow-hidden">
                    <div className={cn("h-full rounded-full transition-all", pct > 80 ? "bg-destructive" : pct > 50 ? "bg-warning" : "bg-success")} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        {workload.length === 0 && <div className="py-12 text-center text-[13px] text-muted-foreground">No assigned tasks to show workload.</div>}
      </div>
    </div>
  );
}

/* ─── Team View ─── */

function TeamView({ project, tasks, employees }: { project: Project; tasks: Task[]; employees: User[] }) {
  // Get team members from project + task assignees
  const memberIds = new Set<string>();
  (project.members ?? []).forEach((m) => { const eid = Object.entries(EMPLOYEE_NAMES).find(([, name]) => name === m)?.[0]; if (eid) memberIds.add(eid); });
  tasks.forEach((t) => (t.assigneeIds ?? []).forEach((id) => memberIds.add(id)));
  // Always include project creator
  if (project.createdById) memberIds.add(project.createdById);

  const members = Array.from(memberIds).map((id) => {
    const userTasks = tasks.filter((t) => (t.assigneeIds ?? []).includes(id));
    return {
      id,
      name: EMPLOYEE_NAMES[id] ?? id,
      role: employees.find((e) => e.id === id)?.role ?? "Team Member",
      avatar: employees.find((e) => e.id === id)?.avatarUrl,
      taskCount: userTasks.length,
      completedTasks: userTasks.filter((t) => t.status === "COMPLETED").length,
      activeTasks: userTasks.filter((t) => t.status === "IN_PROGRESS" || t.status === "TODO").length,
      totalSP: userTasks.reduce((sum, t) => sum + (t.storyPoints ?? 0), 0),
      totalSpent: userTasks.reduce((sum, t) => sum + (t.timeSpent ?? 0), 0),
    };
  }).filter((m) => m.name !== m.id);

  return (
    <div className="h-full overflow-y-auto scrollbar-thin p-3 lg:p-4">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-[15px] font-semibold">Team Members ({members.length})</h3>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Invite team member — opening form")}>
          <Plus className="h-4 w-4" /> <span className="hidden sm:inline">Invite</span>
        </Button>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {members.map((m) => (
          <div key={m.id} className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-3">
              <Avatar name={m.name} size="md" src={m.avatar} status="online" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-foreground">{m.name}</p>
                <p className="truncate text-[12px] text-muted-foreground">{m.role}</p>
              </div>
              <Button variant="ghost" size="icon-sm" onClick={() => toast(`Options for ${m.name}`)}>
                <ChevronDown className="h-4 w-4" />
              </Button>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-muted/50 p-2">
                <p className="text-lg font-semibold tabular-nums text-foreground">{m.taskCount}</p>
                <p className="text-[10px] text-muted-foreground">Tasks</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-2">
                <p className="text-lg font-semibold tabular-nums text-success">{m.completedTasks}</p>
                <p className="text-[10px] text-muted-foreground">Done</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-2">
                <p className="text-lg font-semibold tabular-nums text-primary">{m.totalSP}</p>
                <p className="text-[10px] text-muted-foreground">SP</p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <div className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden">
                <div className="h-full rounded-full bg-success" style={{ width: `${m.taskCount > 0 ? (m.completedTasks / m.taskCount) * 100 : 0}%` }} />
              </div>
              <span className="text-[11px] text-muted-foreground">{m.taskCount > 0 ? Math.round((m.completedTasks / m.taskCount) * 100) : 0}%</span>
            </div>
            {m.totalSpent > 0 && (
              <p className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground">
                <Clock className="h-3 w-3" /> {Math.round(m.totalSpent / 60)}h logged
              </p>
            )}
          </div>
        ))}
      </div>
      {members.length === 0 && <div className="py-12 text-center text-[13px] text-muted-foreground">No team members assigned to this project yet.</div>}
    </div>
  );
}

/* ─── Task Detail Slide-over ─── */

function TaskDetail({ task, onClose, isSubtask: isSub }: { task: Task; onClose: () => void; isSubtask?: boolean }) {
  const prio = PRIORITY_CONFIG[task.priority] ?? PRIORITY_CONFIG.MEDIUM;
  const status = STATUS_CONFIG[task.status] ?? STATUS_CONFIG.TODO;
  const [subtasks, setSubtasks] = React.useState<Task["subtasks"]>(task.subtasks ?? []);
  const [newSubtaskTitle, setNewSubtaskTitle] = React.useState("");
  const [comment, setComment] = React.useState("");
  const [comments, setComments] = React.useState<{ user: string; text: string; time: string }[]>(
    task.comments?.map((c) => ({ user: EMPLOYEE_NAMES[c.userId] ?? "User", text: c.content, time: "earlier" })) ?? []
  );
  const [openSubtask, setOpenSubtask] = React.useState<Task | null>(null);

  const addSubtask = () => {
    if (!newSubtaskTitle.trim()) return;
    const newSub: Task = {
      id: `sub-${Date.now()}`, projectId: task.projectId, title: newSubtaskTitle,
      status: "TODO", priority: "LOW", columnId: task.columnId, createdById: "e1",
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), deletedAt: null,
      taskNumber: `${task.taskNumber ?? "TASK"}.${subtasks.length + 1}`,
      description: "", assigneeIds: [], tags: [],
    } as Task;
    setSubtasks((s) => [...s, newSub]);
    setNewSubtaskTitle("");
    toast.success("Subtask added");
  };

  const toggleSubtask = (id: string) => {
    setSubtasks((s) => s.map((st) => st.id === id ? { ...st, isComplete: !st.isComplete, status: !st.isComplete ? "COMPLETED" : "TODO" } : st));
  };

  const deleteSubtask = (id: string) => {
    setSubtasks((s) => s.filter((st) => st.id !== id));
    toast.success("Subtask removed");
  };

  const addComment = () => {
    if (!comment.trim()) return;
    setComments((c) => [...c, { user: "Alex Morgan", text: comment, time: "just now" }]);
    setComment("");
    toast.success("Comment posted");
  };

  return (
    <>
      <div className="fixed inset-0 z-[90] bg-black/30 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <aside className={cn(
        "fixed top-0 right-0 z-[95] flex h-full w-full flex-col border-l border-border bg-card shadow-premium-lg animate-slide-in",
        isSub ? "max-w-sm" : "max-w-md",
      )}>
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <div className="flex items-center gap-2">
            {isSub && <Button variant="ghost" size="icon-sm" onClick={onClose}><ChevronRight className="h-4 w-4 rotate-180" /></Button>}
            <span className="text-[12px] font-medium text-muted-foreground">{task.taskNumber ?? "TASK"}</span>
            <span className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium", status.color)}>{status.label}</span>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={onClose}><X className="h-4 w-4" /></Button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin p-5">
          <h2 className="text-lg font-semibold tracking-tight">{task.title}</h2>
          {task.description && <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{task.description}</p>}

          <div className="mt-6 grid grid-cols-2 gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Priority</p>
              <select value={task.priority} onChange={(e) => { toast.success(`Priority changed to ${e.target.value}`); }} className={cn("mt-1 h-7 rounded-md border-0 px-2 py-0 text-[12px] font-medium", prio.color)}>
                <option value="URGENT">Urgent</option><option value="HIGH">High</option><option value="MEDIUM">Medium</option><option value="LOW">Low</option>
              </select>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Status</p>
              <select value={task.status} onChange={(e) => { toast.success(`Status changed to ${e.target.value}`); }} className="mt-1 h-7 rounded-md border border-border bg-card px-2 py-0 text-[12px] font-medium">
                <option value="TODO">To Do</option><option value="IN_PROGRESS">In Progress</option><option value="IN_REVIEW">In Review</option><option value="COMPLETED">Done</option>
              </select>
            </div>
            <div><p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Story Points</p><p className="mt-1 text-[13px] font-medium">{task.storyPoints ?? "\u2014"}</p></div>
            <div><p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Due Date</p><p className="mt-1 text-[13px]">{task.dueDate ? new Date(task.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "\u2014"}</p></div>
          </div>

          <div className="mt-5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Assignees</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {(task.assigneeIds ?? []).map((id) => (
                <div key={id} className="flex items-center gap-1.5 rounded-lg bg-muted px-2 py-1">
                  <Avatar name={EMPLOYEE_NAMES[id] ?? id} size="xs" />
                  <span className="text-[12px] font-medium">{EMPLOYEE_NAMES[id] ?? id}</span>
                </div>
              ))}
              {(!task.assigneeIds || task.assigneeIds.length === 0) && <span className="text-[12px] text-muted-foreground">Unassigned</span>}
              <Button variant="ghost" size="icon-sm" onClick={() => toast.success("Assign user \u2014 opening picker")}><Plus className="h-3.5 w-3.5" /></Button>
            </div>
          </div>

          {task.tags && task.tags.length > 0 && (
            <div className="mt-5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Tags</p>
              <div className="mt-2 flex flex-wrap gap-1.5">{task.tags.map((tag) => <span key={tag} className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{tag}</span>)}</div>
            </div>
          )}

          {(task.timeEstimate || task.timeSpent) && (
            <div className="mt-5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Time Tracking</p>
              <div className="mt-2">
                <div className="flex items-center justify-between text-[12px]"><span className="text-muted-foreground">{Math.round((task.timeSpent ?? 0) / 60)}h logged</span><span className="text-muted-foreground">{Math.round((task.timeEstimate ?? 0) / 60)}h estimated</span></div>
                <div className="mt-1 h-2 rounded-full bg-muted overflow-hidden"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, ((task.timeSpent ?? 0) / (task.timeEstimate || 1)) * 100)}%` }} /></div>
              </div>
            </div>
          )}

          <div className="mt-6">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Subtasks ({subtasks.filter((s) => s.isComplete).length}/{subtasks.length})</p>
            <div className="mt-2 space-y-1.5">
              {subtasks.map((st) => {
                const stPrio = PRIORITY_CONFIG[st.priority] ?? PRIORITY_CONFIG.MEDIUM;
                const stStatus = STATUS_CONFIG[st.status] ?? STATUS_CONFIG.TODO;
                return (
                  <div key={st.id} className="group flex items-center gap-2 rounded-lg border border-border p-2 transition-colors hover:border-primary/30 hover:bg-muted/30">
                    <button onClick={() => toggleSubtask(st.id)} className="shrink-0">{st.isComplete ? <CheckCircle2 className="h-4 w-4 text-success" /> : <Circle className="h-4 w-4 text-muted-foreground" />}</button>
                    <div className="min-w-0 flex-1 cursor-pointer" onClick={() => setOpenSubtask(st)}>
                      <div className="flex items-center gap-2">
                        <span className={cn("text-[13px]", st.isComplete && "line-through text-muted-foreground")}>{st.title}</span>
                        <span className={cn("shrink-0 rounded px-1 text-[9px] font-medium", stPrio.color)}>{stPrio.label}</span>
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                        <span>{stStatus.label}</span>
                        {st.dueDate && <span>{"\u00b7"} {new Date(st.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>}
                        {st.assigneeIds && st.assigneeIds.length > 0 && <span>{"\u00b7"} {EMPLOYEE_NAMES[st.assigneeIds[0]] ?? st.assigneeIds[0]}</span>}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button onClick={() => setOpenSubtask(st)} className="rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-foreground group-hover:opacity-100"><Pencil className="h-3 w-3" /></button>
                      <button onClick={() => deleteSubtask(st.id)} className="rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-destructive group-hover:opacity-100"><Trash2 className="h-3 w-3" /></button>
                    </div>
                  </div>
                );
              })}
              <div className="flex items-center gap-2">
                <input value={newSubtaskTitle} onChange={(e) => setNewSubtaskTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addSubtask()} placeholder="Add a subtask..." className="h-8 flex-1 rounded-lg border border-border bg-card px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring" />
                <Button size="sm" onClick={addSubtask}>Add</Button>
              </div>
            </div>
          </div>

          <div className="mt-6">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Comments ({comments.length})</p>
            <div className="mt-2 space-y-2">
              {comments.map((c, i) => (
                <div key={i} className="flex gap-2.5">
                  <Avatar name={c.user} size="xs" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2"><span className="text-[12px] font-medium text-foreground">{c.user}</span><span className="text-[11px] text-muted-foreground">{c.time}</span></div>
                    <p className="text-[13px] text-muted-foreground">{c.text}</p>
                  </div>
                </div>
              ))}
              {comments.length === 0 && <div className="rounded-lg border border-dashed border-border p-4 text-center text-[12px] text-muted-foreground">No comments yet</div>}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <input value={comment} onChange={(e) => setComment(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addComment()} placeholder="Write a comment..." className="h-9 flex-1 rounded-lg border border-border bg-card px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring" />
              <Button size="sm" onClick={addComment}>Send</Button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-border bg-muted/30 px-5 py-3">
          <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => { toast.success("Task deleted"); onClose(); }}><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Edit mode \u2014 opening")}><Pencil className="h-3.5 w-3.5" /> Edit Task</Button>
        </div>
      </aside>

      {openSubtask && (
        <TaskDetail task={openSubtask} onClose={() => setOpenSubtask(null)} isSubtask />
      )}
    </>
  );
}

/* ─── Create Task Sheet ─── */

function CreateTaskSheet({ projectId, projectName, employees, onClose }: { projectId: string; projectName: string; employees: User[]; onClose: () => void }) {
  const [values, setValues] = React.useState<Record<string, any>>({
    projectId,
    status: "TODO",
    priority: "MEDIUM",
    columnId: "col-todo",
    position: 0,
    storyPoints: 0,
    timeEstimate: 0,
    timeSpent: 0,
    assigneeIds: [],
    tags: [],
    createdById: "e1",
    taskNumber: `${projectName.slice(0, 2).toUpperCase()}-${Math.floor(Math.random() * 100)}`,
    isComplete: false,
  });
  const [loading, setLoading] = React.useState(false);

  const fields: FieldDef[] = [
    { name: "title", label: "Task title", type: "text", placeholder: "e.g. Implement user authentication", required: true, colSpan: 2 },
    { name: "description", label: "Description", type: "textarea", placeholder: "Describe the task in detail…", colSpan: 2, rows: 3 },
    { name: "status", label: "Status", type: "select", options: [
      { label: "To Do", value: "TODO" }, { label: "In Progress", value: "IN_PROGRESS" }, { label: "In Review", value: "IN_REVIEW" }, { label: "Done", value: "COMPLETED" },
    ], required: true, default: "TODO" },
    { name: "priority", label: "Priority", type: "select", options: [
      { label: "Urgent", value: "URGENT" }, { label: "High", value: "HIGH" }, { label: "Medium", value: "MEDIUM" }, { label: "Low", value: "LOW" },
    ], required: true, default: "MEDIUM" },
    { name: "assigneeIds", label: "Assignees", type: "tags", placeholder: "Add employee ID + Enter", colSpan: 2 },
    { name: "tags", label: "Tags", type: "tags", placeholder: "Add tag + Enter", colSpan: 2 },
    { name: "storyPoints", label: "Story Points", type: "number", default: 0, min: 0 },
    { name: "timeEstimate", label: "Time Estimate (min)", type: "number", default: 0, min: 0 },
    { name: "dueDate", label: "Due Date", type: "date" },
    { name: "startDate", label: "Start Date", type: "date" },
  ];

  const handleChange = (name: string, v: any) => setValues((s) => ({ ...s, [name]: v }));

  const handleSubmit = async () => {
    if (!values.title?.trim()) { toast.error("Task title is required"); return; }
    setLoading(true);
    // Simulate API call
    await new Promise((r) => setTimeout(r, 600));
    // In a real app, this would call performCrudAction("tasks", "create", ...)
    toast.success(`Task "${values.title}" created in ${projectName}`);
    setLoading(false);
    onClose();
  };

  return (
    <OrbitaSheet open onOpenChange={(v) => !v && onClose()}>
      <OrbitaSheetContent size="lg" side="right">
        <OrbitaSheetHeader title="Create Task" description={`Adding to ${projectName}`} icon={<Plus className="h-5 w-5" />} />
        <OrbitaSheetBody>
          <FormBuilder fields={fields} values={values} onChange={handleChange} errors={{}} />
        </OrbitaSheetBody>
        <OrbitaSheetFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={loading} className="gap-1.5">
            {loading && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current" />}
            Create Task
          </Button>
        </OrbitaSheetFooter>
      </OrbitaSheetContent>
    </OrbitaSheet>
  );
}
