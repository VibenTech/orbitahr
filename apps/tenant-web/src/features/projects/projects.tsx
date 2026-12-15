"use client";

import { hasLeft } from "@/lib/employee-status";
import * as React from "react";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { Avatar, AvatarGroup } from "@/components/ui/avatar";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  OrbitaSheet, OrbitaSheetContent, OrbitaSheetHeader, OrbitaSheetBody, OrbitaSheetFooter,
} from "@/components/ui/orbita-sheet";
import { FormBuilder, type FieldDef } from "@/components/shared/form-field";
import {
  FolderKanban, Plus, LayoutGrid, List, Calendar, BarChart3, Settings2,
  Search, ChevronDown, Flag, CheckCircle2, Circle,
  CalendarDays, Filter, Star, X, Menu,
  Folder, Code, Palette, Rocket, Users, Clock,
  ChevronRight, Trash2, Pencil, type LucideIcon,
} from "lucide-react";
import { SIDE_PANEL_RIGHT } from "@/lib/side-panel";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { toastError } from "@/lib/toast-error";
import { openConfirm } from "@/lib/orbita/modal-store";
import { useProjects, useTasks, useSpaces, useEmployees } from "@/hooks/use-entities";
import {
  useCreateTask, useUpdateTask, useDeleteTask,
  useAddComment, useDeleteComment,
  useAddProjectMember, useRemoveProjectMember,
} from "@/hooks/use-projects-data";
import type { Project, Task, Space, Employee } from "@/types";
import { useCan, usePermission } from "@/hooks/use-permission";
import { useMoney } from "@/hooks/use-money";
import { formatDateOnly, parseDateOnly } from "@/lib/date-only";
import { useUser } from "@/lib/stores/auth-store";
import {
  DndContext, DragOverlay, useDraggable, useDroppable,
  MouseSensor, TouchSensor, useSensor, useSensors, closestCorners,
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

const PROJECT_STATUS: Record<Project["status"], { label: string; variant: "success" | "warning" | "destructive" | "secondary" }> = {
  ON_TRACK: { label: "On track", variant: "success" },
  AT_RISK: { label: "At risk", variant: "warning" },
  DELAYED: { label: "Delayed", variant: "destructive" },
  DONE: { label: "Done", variant: "secondary" },
};

const PRIORITY_OPTIONS = ["URGENT", "HIGH", "MEDIUM", "LOW"].map((value) => ({ label: PRIORITY_CONFIG[value].label, value }));

const SPACE_ICONS: Record<string, LucideIcon> = { code: Code, palette: Palette, rocket: Rocket, folder: Folder };
const SPACE_COLORS: Record<string, string> = {
  blue: "from-blue-500 to-indigo-600",
  violet: "from-violet-500 to-purple-600",
  emerald: "from-emerald-500 to-teal-600",
  amber: "from-amber-500 to-orange-600",
  rose: "from-rose-500 to-pink-600",
};

const DEFAULT_COLUMNS = [
  { id: "col-todo", label: "To Do", color: "secondary" },
  { id: "col-progress", label: "In Progress", color: "primary" },
  { id: "col-review", label: "In Review", color: "warning" },
  { id: "col-done", label: "Done", color: "success" },
];

const COLUMN_STATUS: Record<string, Task["status"]> = {
  "col-todo": "TODO", "col-progress": "IN_PROGRESS", "col-review": "IN_REVIEW", "col-done": "COMPLETED",
};

// Employee lookup map { id: { name, avatarUrl } }
type ProjectFormValues = {
  projectId?: string;
  title?: string; name?: string; description?: string; spaceId?: string;
  priority?: Task["priority"]; status?: Task["status"] | Project["status"];
  client?: string; budget?: number | string;
  assigneeIds?: string[]; tags?: string[]; memberIds?: string[];
  storyPoints?: number; timeEstimate?: number; startDate?: string; dueDate?: string;
};

type EmpMap = Record<string, { name: string; avatarUrl?: string }>;

/** Minutes as hours, e.g. 90 → "1.5h". */
const hours = (min: number | null | undefined) => `${Math.round((min ?? 0) / 6) / 10}h`;

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

function empName(map: EmpMap, id: string) { return map[id]?.name ?? "Former employee"; }

type ViewMode = "board" | "list" | "calendar" | "workload" | "team";

/** Recursively find a task by id within top-level tasks + their subtasks. */
function findTask(tasks: Task[], id: string): Task | null {
  for (const t of tasks) {
    if (t.id === id) return t;
    if (t.subtasks) { const found = findTask(t.subtasks, id); if (found) return found; }
  }
  return null;
}

// ─── Main Module ───

export function ProjectsModule() {
  const { items: allSpaces } = useSpaces();
  const { items: projects, isLoading } = useProjects();
  const { items: tasks } = useTasks();
  const { items: employees } = useEmployees();
  const canCreate = useCan("projects", "create");
  // People who can't add projects only need the spaces that hold one of theirs.
  const spaces = React.useMemo(
    () => (canCreate ? allSpaces : allSpaces.filter((space) => projects.some((p) => p.spaceId === space.id))),
    [allSpaces, projects, canCreate],
  );

  const empMap = React.useMemo<EmpMap>(() => {
    const m: EmpMap = {};
    // Project members come with their names; the directory only lists people the viewer may see.
    for (const project of projects) {
      for (const member of project.members ?? []) if (member.name) m[member.employeeId] = { name: member.name, avatarUrl: member.avatarUrl ?? undefined };
    }
    (employees as Employee[]).forEach((e) => {
      const name = `${e.firstName ?? ""} ${e.lastName ?? ""}`.trim() || e.name || e.email || e.id;
      m[e.id] = { name, avatarUrl: e.avatarUrl ?? undefined };
    });
    return m;
  }, [employees, projects]);

  const [selectedSpaceId, setSelectedSpaceId] = React.useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = React.useState<string | null>(null);
  const [view, setView] = React.useState<ViewMode>("board");
  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [selectedTaskId, setSelectedTaskId] = React.useState<string | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = React.useState(false);
  // The board column's status a new task starts in; null while the form is closed.
  const [newTaskStatus, setNewTaskStatus] = React.useState<Task["status"] | null>(null);
  const [createSpaceOpen, setCreateSpaceOpen] = React.useState(false);
  const [editSpace, setEditSpace] = React.useState<Space | null>(null);
  const [createProjectSpaceId, setCreateProjectSpaceId] = React.useState<string | null>(null);
  const [editProjectOpen, setEditProjectOpen] = React.useState(false);

  // Auto-select first space and project
  React.useEffect(() => {
    if (!selectedSpaceId && spaces.length > 0) setSelectedSpaceId(spaces[0].id);
  }, [spaces, selectedSpaceId]);

  React.useEffect(() => {
    if (!selectedProjectId && projects.length > 0) {
      const firstInSpace = projects.find((p) => p.spaceId === selectedSpaceId) ?? projects[0];
      if (firstInSpace) setSelectedProjectId(firstInSpace.id);
    }
  }, [projects, selectedSpaceId, selectedProjectId]);

  const currentProject = projects.find((p) => p.id === selectedProjectId);
  const projectTasks = React.useMemo(() => tasks.filter((t) => t.projectId === selectedProjectId), [tasks, selectedProjectId]);
  const filteredTasks = React.useMemo(() => debouncedSearch
    ? projectTasks.filter((t) => t.title.toLowerCase().includes(debouncedSearch.toLowerCase()))
    : projectTasks, [projectTasks, debouncedSearch]);

  // Keep the open task detail synced with fresh data after mutations.
  const selectedTask = selectedTaskId ? findTask(tasks, selectedTaskId) : null;

  const taskStats = {
    total: projectTasks.length,
    todo: projectTasks.filter((t) => t.status === "TODO").length,
    inProgress: projectTasks.filter((t) => t.status === "IN_PROGRESS").length,
    inReview: projectTasks.filter((t) => t.status === "IN_REVIEW").length,
    done: projectTasks.filter((t) => t.status === "COMPLETED").length,
  };

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* Mobile sidebar overlay */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileSidebarOpen(false)} />
          <div className="absolute left-0 top-0 h-full w-64 animate-slide-in">
            <SpaceSidebar
              spaces={spaces} projects={projects}
              selectedSpaceId={selectedSpaceId} selectedProjectId={selectedProjectId}
              onSelectSpace={setSelectedSpaceId}
              onSelectProject={(id) => { setSelectedProjectId(id); setMobileSidebarOpen(false); }}
              onCreateSpace={() => { setCreateSpaceOpen(true); setMobileSidebarOpen(false); }}
              onCreateProject={(sid) => { setCreateProjectSpaceId(sid); setMobileSidebarOpen(false); }}
              onEditSpace={(space) => { setEditSpace(space); setMobileSidebarOpen(false); }}
              mobile
            />
          </div>
        </div>
      )}

      {/* Desktop Space Sidebar */}
      <SpaceSidebar
        spaces={spaces} projects={projects}
        selectedSpaceId={selectedSpaceId} selectedProjectId={selectedProjectId}
        onSelectSpace={setSelectedSpaceId} onSelectProject={setSelectedProjectId}
        onCreateSpace={() => setCreateSpaceOpen(true)}
        onCreateProject={(sid) => setCreateProjectSpaceId(sid)}
        onEditSpace={setEditSpace}
      />

      {/* Main Content */}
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
            onSelectTask={(t) => setSelectedTaskId(t.id)}
            spaces={spaces}
            empMap={empMap}
            employees={employees as Employee[]}
            onCreateTask={(status) => setNewTaskStatus(status ?? "TODO")}
            onEditProject={() => setEditProjectOpen(true)}
            onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          />
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <div className="text-center">
              <FolderKanban className="mx-auto h-12 w-12 text-muted-foreground/40" />
              <p className="mt-3 text-sm font-medium text-foreground">
                {isLoading ? "Loading projects..." : projects.length === 0 ? "No projects yet" : "Select a project"}
              </p>
              <p className="text-[13px] text-muted-foreground">
                {isLoading ? "" : projects.length === 0 ? canCreate ? "Create a space, then a project to get started" : "You'll see a project here once you're added to it" : "Choose a project from the sidebar"}
              </p>
              {!isLoading && canCreate && spaces.length === 0 && (
                <Button size="sm" className="mt-3 gap-1.5" onClick={() => setCreateSpaceOpen(true)}>
                  <Plus className="h-4 w-4" /> New space
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Task Detail Slide-over */}
      {selectedTask && (
        <TaskDetail task={selectedTask} project={projects.find((p) => p.id === selectedTask.projectId)} empMap={empMap} employees={employees as Employee[]} onClose={() => setSelectedTaskId(null)} />
      )}

      {/* Create Task Sheet */}
      {newTaskStatus && currentProject && (
        <TaskFormSheet
          project={currentProject}
          employees={employees as Employee[]}
          status={newTaskStatus}
          onClose={() => setNewTaskStatus(null)}
        />
      )}

      {/* Create Space Sheet */}
      {createSpaceOpen && (
        <SpaceSheet onClose={() => setCreateSpaceOpen(false)} onCreated={(id) => setSelectedSpaceId(id)} />
      )}
      {editSpace && <SpaceSheet space={editSpace} onClose={() => setEditSpace(null)} />}

      {/* Create Project Sheet */}
      {createProjectSpaceId !== null && (
        <CreateProjectSheet
          spaceId={createProjectSpaceId}
          spaces={spaces}
          employees={employees as Employee[]}
          onClose={() => setCreateProjectSpaceId(null)}
          onCreated={(id) => setSelectedProjectId(id)}
        />
      )}

      {/* Edit Project Sheet */}
      {editProjectOpen && currentProject && (
        <EditProjectSheet project={currentProject} spaces={spaces} onClose={() => setEditProjectOpen(false)} />
      )}
    </div>
  );
}

/* ─── Space Sidebar ─── */

function SpaceSidebar({
  spaces, projects, selectedSpaceId, selectedProjectId, onSelectSpace, onSelectProject, onCreateSpace, onCreateProject, onEditSpace, mobile,
}: {
  spaces: Space[];
  projects: Project[];
  selectedSpaceId: string | null;
  selectedProjectId: string | null;
  onSelectSpace: (id: string) => void;
  onSelectProject: (id: string) => void;
  onCreateSpace: () => void;
  onCreateProject: (spaceId: string) => void;
  onEditSpace: (space: Space) => void;
  mobile?: boolean;
}) {
  const canCreate = useCan("projects", "create");
  const canEdit = useCan("projects", "edit");
  // A project doesn't have to sit in a space; without this group it could not be opened.
  const looseProjects = projects.filter((p) => !spaces.some((s) => s.id === p.spaceId));
  const projectButton = (project: Project) => {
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
  };
  return (
    <aside className={cn(
      "w-60 shrink-0 border-r border-border bg-card flex-col",
      mobile ? "flex h-full" : "hidden lg:flex",
    )}>
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-4">
        <FolderKanban className="h-4 w-4 text-primary" />
        <span className="text-sm font-semibold">Projects</span>
        {canCreate && (
          <Button variant="ghost" size="icon-sm" className="ml-auto" onClick={onCreateSpace} title="New space" aria-label="New space">
            <Plus className="h-4 w-4" />
          </Button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin p-2">
        {canCreate && spaces.length === 0 && (
          <button onClick={onCreateSpace} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] text-muted-foreground hover:bg-muted/50">
            <Plus className="h-4 w-4" /> Create your first space
          </button>
        )}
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
                <div className={cn("flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br text-white", SPACE_COLORS[space.color ?? "blue"] ?? SPACE_COLORS.blue)}>
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <span className="flex-1 truncate text-[13px] font-medium text-foreground">{space.name}</span>
                <ChevronDown className={cn("h-3.5 w-3.5 text-muted-foreground transition-transform", isActive && "rotate-180")} />
              </button>

              {isActive && (
                <div className="ml-3 mt-0.5 border-l border-border pl-2">
                  {spaceProjects.map(projectButton)}
                  {canCreate && <button onClick={() => onCreateProject(space.id)} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12px] text-muted-foreground/60 transition-colors hover:bg-muted/50">
                    <Plus className="h-3.5 w-3.5" /> New project
                  </button>}
                  {canEdit && <button onClick={() => onEditSpace(space)} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12px] text-muted-foreground/60 transition-colors hover:bg-muted/50">
                    <Pencil className="h-3.5 w-3.5" /> Edit space
                  </button>}
                </div>
              )}
            </div>
          );
        })}
        {looseProjects.length > 0 && (
          <div>
            {spaces.length > 0 && <p className="px-2.5 pb-1 pt-2 text-[11px] font-medium text-muted-foreground">Not in a space</p>}
            {looseProjects.map(projectButton)}
          </div>
        )}
      </div>
    </aside>
  );
}

/* ─── Project View ─── */

function ProjectView({
  project, tasks, allTasks, view, onViewChange, search, onSearch, taskStats, onSelectTask, spaces, empMap, employees, onCreateTask, onEditProject, onOpenMobileSidebar,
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
  empMap: EmpMap;
  employees: Employee[];
  onCreateTask: (status?: Task["status"]) => void;
  onEditProject: () => void;
  onOpenMobileSidebar: () => void;
}) {
  const space = spaces.find((s) => s.id === project.spaceId);
  const money = useMoney();
  const projectStatus = PROJECT_STATUS[project.status];
  const facts = [
    project.client && `Client: ${project.client}`,
    project.owner && `Owner: ${project.owner}`,
    project.dueDate && `Due ${formatDateOnly(project.dueDate)}`,
    project.budget != null && `Budget: ${money(project.budget)}`,
  ].filter(Boolean);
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
            <button onClick={onOpenMobileSidebar} aria-label="Spaces and projects" className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card transition-colors hover:bg-muted lg:hidden">
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0 flex-1">
              <div className="hidden items-center gap-2 text-[12px] text-muted-foreground sm:flex">
                {space && <span>{space.name}</span>}
                {space && <ChevronRight className="h-3 w-3" />}
                <span className="truncate font-medium text-foreground">{project.name}</span>
              </div>
              <h1 className="mt-0.5 text-lg font-semibold tracking-tight lg:text-xl">{project.name}</h1>
              {project.description && <p className="mt-0.5 hidden text-[13px] text-muted-foreground sm:block">{project.description}</p>}
              {facts.length > 0 && <p className="mt-0.5 text-[12px] text-muted-foreground">{facts.join(" · ")}</p>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {project.canEdit && (
              <>
                <Button variant="outline" size="sm" onClick={onEditProject} title="Project settings" aria-label="Project settings">
                  <Settings2 className="h-4 w-4" />
                </Button>
                <Button variant="gradient" size="sm" className="gap-1.5" aria-label="New Task" onClick={() => onCreateTask()}>
                  <Plus className="h-4 w-4" /> <span className="hidden sm:inline">New Task</span>
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Stats bar */}
        <div className="mt-3 flex flex-wrap items-center gap-2 lg:gap-4">
          {projectStatus && <Badge variant={projectStatus.variant} size="sm">{projectStatus.label}</Badge>}
          <div className="flex items-center gap-2">
            <div className="h-1.5 w-20 rounded-full bg-muted overflow-hidden lg:w-32">
              <div className="h-full rounded-full bg-success transition-all" style={{ width: `${progress}%` }} />
            </div>
            <span className="text-[12px] font-medium tabular-nums text-muted-foreground">{progress}%</span>
          </div>
          <span className="hidden text-[12px] text-muted-foreground lg:inline">·</span>
          <span className="text-[12px] text-muted-foreground">{count(taskStats.total, "task")}</span>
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
              aria-label={v.label}
              aria-pressed={view === v.id}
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
      </div>

      {/* View Content */}
      <div className="min-h-0 flex-1 overflow-hidden">
        {view === "board" && <BoardView tasks={tasks} project={project} empMap={empMap} onSelectTask={onSelectTask} onCreateTask={onCreateTask} />}
        {view === "list" && <ListView tasks={tasks} empMap={empMap} onSelectTask={onSelectTask} />}
        {view === "calendar" && <CalendarView tasks={tasks} onSelectTask={onSelectTask} />}
        {view === "workload" && <WorkloadView tasks={allTasks} empMap={empMap} />}
        {view === "team" && <TeamView project={project} tasks={allTasks} employees={employees} empMap={empMap} />}
      </div>
    </div>
  );
}

/* ─── Board View (Kanban with drag & drop) ─── */

function BoardView({ tasks, project, empMap, onSelectTask, onCreateTask }: { tasks: Task[]; project: Project; empMap: EmpMap; onSelectTask: (t: Task) => void; onCreateTask: (status?: Task["status"]) => void }) {
  const columns = project.kanbanColumns ?? DEFAULT_COLUMNS;
  const { mutate: updateTask } = useUpdateTask();
  const myEmployeeId = useUser()?.employeeId;
  const canMove = (t: Task) => !!project.canEdit || (!!myEmployeeId && (t.assigneeIds ?? []).includes(myEmployeeId));

  const [activeId, setActiveId] = React.useState<string | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    // Press and hold on a touch screen, so a swipe still scrolls the board.
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  );
  const [localTasks, setLocalTasks] = React.useState(tasks);

  React.useEffect(() => setLocalTasks(tasks), [tasks]);

  const handleDragStart = (e: DragStartEvent) => setActiveId(e.active.id as string);
  const handleDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = e;
    if (!over) return;
    const taskId = active.id as string;
    const targetCol = over.id as string;
    const task = localTasks.find((t) => t.id === taskId);
    if (!task || task.columnId === targetCol) return;
    const newStatus = COLUMN_STATUS[targetCol] ?? task.status;
    // optimistic
    setLocalTasks((prev) => prev.map((t) => t.id === taskId ? { ...t, columnId: targetCol, status: newStatus } : t));
    updateTask(
      { id: taskId, patch: { columnId: targetCol, status: newStatus } },
      { onSuccess: () => toast.success("Task moved"), onError: (e) => { setLocalTasks(tasks); toast.error(e.message || "Failed to move task"); } },
    );
  };

  const activeTask = activeId ? localTasks.find((t) => t.id === activeId) : null;

  return (
    <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className="flex h-full gap-3 overflow-x-auto scrollbar-thin p-3 lg:gap-4 lg:p-4">
        {columns.map((col) => {
          const colTasks = localTasks.filter((t) => (t.columnId ?? "col-todo") === col.id);
          return <KanbanColumn key={col.id} column={col} tasks={colTasks} empMap={empMap} onSelectTask={onSelectTask} canMove={canMove} onAddTask={project.canEdit ? () => onCreateTask(COLUMN_STATUS[col.id]) : undefined} />;
        })}
      </div>
      <DragOverlay>
        {activeTask && <TaskCard task={activeTask} empMap={empMap} onClick={() => {}} isDragging />}
      </DragOverlay>
    </DndContext>
  );
}

function KanbanColumn({ column, tasks, empMap, onSelectTask, canMove, onAddTask }: { column: { id: string; label: string; color: string }; tasks: Task[]; empMap: EmpMap; onSelectTask: (t: Task) => void; canMove: (t: Task) => boolean; onAddTask?: () => void }) {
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
        {onAddTask && (
          <Button variant="ghost" size="icon-sm" onClick={onAddTask} title="Add task" aria-label={`Add task to ${column.label}`}>
            <Plus className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>
      <div ref={setNodeRef} className={cn("flex-1 space-y-2 rounded-xl border border-border p-2 transition-colors", isOver && "border-primary/40 bg-primary/5")}>
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => <SortableTaskCard key={task.id} task={task} empMap={empMap} canMove={canMove(task)} onClick={() => onSelectTask(task)} />)}
        </SortableContext>
        {tasks.length === 0 && <div className="flex items-center justify-center py-8 text-[12px] text-muted-foreground/50">Drop tasks here</div>}
      </div>
    </div>
  );
}

function SortableTaskCard({ task, empMap, canMove, onClick }: { task: Task; empMap: EmpMap; canMove: boolean; onClick: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id, disabled: !canMove });
  // dnd-kit swallows the click that ends a drag, so a plain click handler is enough. The overlay is what moves.
  return (
    <div ref={setNodeRef} {...attributes} {...listeners} className={cn(isDragging && "opacity-50")}>
      <TaskCard task={task} empMap={empMap} onClick={onClick} />
    </div>
  );
}

function TaskCard({ task, empMap, onClick, isDragging }: { task: Task; empMap: EmpMap; onClick: () => void; isDragging?: boolean }) {
  const prio = PRIORITY_CONFIG[task.priority] ?? PRIORITY_CONFIG.MEDIUM;
  const assignees = (task.assigneeIds ?? []).map((id) => ({ name: empName(empMap, id), src: empMap[id]?.avatarUrl }));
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
          {task.dueDate && <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground"><CalendarDays className="h-3 w-3" />{parseDateOnly(task.dueDate)?.toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>}
          {task.storyPoints != null && <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground"><Circle className="h-2.5 w-2.5 fill-current" />{task.storyPoints} SP</span>}
          {subtaskCount > 0 && <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground"><CheckCircle2 className="h-3 w-3" />{subtaskCount}</span>}
        </div>
        {assignees.length > 0 && <AvatarGroup names={assignees} max={3} size="xs" />}
      </div>
    </div>
  );
}

/* ─── List View ─── */

function ListView({ tasks, empMap, onSelectTask }: { tasks: Task[]; empMap: EmpMap; onSelectTask: (t: Task) => void }) {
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
                      <p className="text-[11px] text-muted-foreground">{task.taskNumber}{task.subtasks && task.subtasks.length > 0 ? ` · ${count(task.subtasks.length, "subtask")}` : ""}</p>
                    </div>
                  </div>
                </td>
                <td className="hidden px-3 py-2.5 sm:table-cell"><span className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium", status.color)}>{status.label}</span></td>
                <td className="hidden px-3 py-2.5 md:table-cell"><span className={cn("inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-medium", prio.color)}>{prio.label}</span></td>
                <td className="hidden px-3 py-2.5 lg:table-cell">{task.assigneeIds && task.assigneeIds.length > 0 ? <AvatarGroup names={task.assigneeIds.map((id) => ({ name: empName(empMap, id), src: empMap[id]?.avatarUrl }))} max={2} size="xs" /> : <span className="text-[12px] text-muted-foreground">—</span>}</td>
                <td className="px-3 py-2.5">{task.dueDate ? <span className="text-[12px] tabular-nums text-muted-foreground">{parseDateOnly(task.dueDate)?.toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span> : <span className="text-[12px] text-muted-foreground">—</span>}</td>
                <td className="hidden px-3 py-2.5 text-right sm:table-cell">{task.storyPoints != null ? <span className="text-[12px] font-medium tabular-nums text-muted-foreground">{task.storyPoints}</span> : <span className="text-[12px] text-muted-foreground">—</span>}</td>
              </tr>
            );
          })}
          {tasks.length === 0 && (
            <tr><td colSpan={6} className="py-12 text-center text-[13px] text-muted-foreground">No tasks yet — create one to get started.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/* ─── Calendar View ─── */

function CalendarView({ tasks, onSelectTask }: { tasks: Task[]; onSelectTask: (t: Task) => void }) {
  const [currentMonth, setCurrentMonth] = React.useState(() => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), 1); });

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
    tasks.forEach((t) => { const due = parseDateOnly(t.dueDate); if (due) { const key = due.toDateString(); if (!map.has(key)) map.set(key, []); map.get(key)!.push(t); } });
    return map;
  }, [tasks]);

  return (
    <div className="flex h-full flex-col p-3 lg:p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-[15px] font-semibold">{currentMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</h3>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon-sm" aria-label="Previous month" onClick={() => setCurrentMonth(new Date(year, month - 1, 1))}><ChevronDown className="h-4 w-4 rotate-90" /></Button>
          <Button variant="outline" size="sm" onClick={() => { const n = new Date(); setCurrentMonth(new Date(n.getFullYear(), n.getMonth(), 1)); }}>Today</Button>
          <Button variant="outline" size="icon-sm" aria-label="Next month" onClick={() => setCurrentMonth(new Date(year, month + 1, 1))}><ChevronDown className="h-4 w-4 -rotate-90" /></Button>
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

function WorkloadView({ tasks, empMap }: { tasks: Task[]; empMap: EmpMap }) {
  const workload = React.useMemo(() => {
    const map = new Map<string, { name: string; total: number; estimate: number; spent: number; tasks: Task[] }>();
    tasks.forEach((t) => {
      (t.assigneeIds ?? []).forEach((id) => {
        if (!map.has(id)) map.set(id, { name: empName(empMap, id), total: 0, estimate: 0, spent: 0, tasks: [] });
        const w = map.get(id)!;
        w.total++; w.estimate += t.timeEstimate ?? 0; w.spent += t.timeSpent ?? 0; w.tasks.push(t);
      });
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [tasks, empMap]);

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
                <EmployeeAvatar name={w.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <p className="text-[13px] font-medium text-foreground">{w.name}</p>
                    <span className="text-[12px] text-muted-foreground">{count(w.total, "task")} · {hoursEst}h est · {hoursSpent}h logged</span>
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

function TeamView({ project, tasks, employees, empMap }: { project: Project; tasks: Task[]; employees: Employee[]; empMap: EmpMap }) {
  const [inviteOpen, setInviteOpen] = React.useState(false);
  const { mutate: removeMember } = useRemoveProjectMember();
  const { update } = useProjects();

  const projMembers = project.members ?? [];

  const members = projMembers.map((m) => {
    const userTasks = tasks.filter((t) => (t.assigneeIds ?? []).includes(m.employeeId));
    return {
      employeeId: m.employeeId,
      name: m.name ?? empName(empMap, m.employeeId),
      role: m.jobTitle ?? m.roleInProject ?? "Team Member",
      avatar: m.avatarUrl ?? empMap[m.employeeId]?.avatarUrl,
      isOwner: m.roleInProject.toLowerCase() === "owner",
      taskCount: userTasks.length,
      completedTasks: userTasks.filter((t) => t.status === "COMPLETED").length,
      totalSP: userTasks.reduce((sum, t) => sum + (t.storyPoints ?? 0), 0),
      totalSpent: userTasks.reduce((sum, t) => sum + (t.timeSpent ?? 0), 0),
    };
  });

  return (
    <div className="h-full overflow-y-auto scrollbar-thin p-3 lg:p-4">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-[15px] font-semibold">Team Members ({members.length})</h3>
        {project.canEdit && (
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setInviteOpen(true)}>
            <Plus className="h-4 w-4" /> <span className="hidden sm:inline">Add member</span>
          </Button>
        )}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {members.map((m) => (
          <div key={m.employeeId} className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-3">
              <Avatar name={m.name} size="md" src={m.avatar} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-[14px] font-semibold text-foreground">{m.name}</p>
                  {m.isOwner && <Badge variant="secondary" size="sm">Owner</Badge>}
                </div>
                <p className="truncate text-[12px] text-muted-foreground">{m.role}</p>
              </div>
              {!m.isOwner && project.canEdit && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  title="Make owner"
                  aria-label={`Make ${m.name} the owner`}
                  onClick={() => openConfirm({
                    title: `Make ${m.name} the owner?`,
                    description: "The current owner stays on the project as a member.",
                    confirmLabel: "Make owner",
                    onConfirm: () => void update(project.id, { ownerEmployeeId: m.employeeId } as Partial<Project>).catch(() => undefined),
                  })}
                >
                  <Star className="h-4 w-4 text-muted-foreground" />
                </Button>
              )}
              {!m.isOwner && project.canEdit && (
                <Button variant="ghost" size="icon-sm" onClick={() => removeMember({ projectId: project.id, employeeId: m.employeeId }, { onSuccess: () => toast.success(`Removed ${m.name}`), onError: (e) => toast.error(e.message) })} title="Remove from project" aria-label={`Remove ${m.name}`}>
                  <X className="h-4 w-4 text-muted-foreground" />
                </Button>
              )}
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
      {members.length === 0 && <div className="py-12 text-center text-[13px] text-muted-foreground">No team members yet. Invite someone to collaborate.</div>}

      {inviteOpen && (
        <InviteMemberSheet
          project={project}
          employees={employees}
          existingIds={projMembers.map((m) => m.employeeId)}
          onClose={() => setInviteOpen(false)}
        />
      )}
    </div>
  );
}

/* ─── Task Detail Slide-over ─── */

function TaskDetail({ task, project, empMap, employees, onClose, isSubtask: isSub }: { task: Task; project?: Project; empMap: EmpMap; employees: Employee[]; onClose: () => void; isSubtask?: boolean }) {
  const prio = PRIORITY_CONFIG[task.priority] ?? PRIORITY_CONFIG.MEDIUM;
  const status = STATUS_CONFIG[task.status] ?? STATUS_CONFIG.TODO;
  const subtasks = task.subtasks ?? [];
  const comments = task.comments ?? [];

  const [newSubtaskTitle, setNewSubtaskTitle] = React.useState("");
  const [comment, setComment] = React.useState("");
  const [openSubtaskId, setOpenSubtaskId] = React.useState<string | null>(null);
  const [assignOpen, setAssignOpen] = React.useState(false);

  const { mutate: createTask } = useCreateTask();
  const { mutate: updateTask, isPending: saving } = useUpdateTask();
  const [minutes, setMinutes] = React.useState("");
  const { mutate: deleteTask } = useDeleteTask();
  const [editing, setEditing] = React.useState(false);
  const { mutate: addComment, isPending: posting } = useAddComment();
  const { mutate: deleteComment } = useDeleteComment();
  const canModerate = useCan("projects", "delete");
  const myEmployeeId = useUser()?.employeeId;
  const onError = (e: Error) => toast.error(e.message);

  // Whoever runs the project edits everything; assignees report progress; members comment.
  const canEdit = !!project?.canEdit;
  const assignedTo = (t: Task) => !!myEmployeeId && (t.assigneeIds ?? []).includes(myEmployeeId);
  const canProgress = canEdit || assignedTo(task);
  const canComment = canProgress || (!!myEmployeeId && (project?.memberIds ?? []).includes(myEmployeeId));

  const openSubtask = openSubtaskId ? subtasks.find((s) => s.id === openSubtaskId) ?? null : null;

  const addSubtask = () => {
    if (!newSubtaskTitle.trim()) return;
    createTask(
      { projectId: task.projectId, parentTaskId: task.id, title: newSubtaskTitle.trim(), status: "TODO", priority: "LOW" },
      { onSuccess: () => { toast.success("Subtask added"); setNewSubtaskTitle(""); }, onError },
    );
  };

  const toggleSubtask = (st: Task) => {
    updateTask({ id: st.id, patch: { isComplete: !st.isComplete } }, { onError });
  };

  const removeSubtask = (id: string) => {
    deleteTask(id, { onSuccess: () => toast.success("Subtask removed"), onError });
  };

  const logTime = () => {
    const worked = Number(minutes);
    if (saving) return;
    if (!Number.isInteger(worked) || worked <= 0) { toast.error("Enter the minutes worked as a whole number"); return; }
    updateTask({ id: task.id, patch: { timeSpent: (task.timeSpent ?? 0) + worked } }, { onSuccess: () => { toast.success("Time logged"); setMinutes(""); }, onError });
  };

  const postComment = () => {
    if (!comment.trim() || posting) return;
    addComment({ taskId: task.id, content: comment.trim() }, { onSuccess: () => { toast.success("Comment posted"); setComment(""); }, onError });
  };

  const toggleAssignee = (empId: string) => {
    const current = task.assigneeIds ?? [];
    const next = current.includes(empId) ? current.filter((x) => x !== empId) : [...current, empId];
    updateTask({ id: task.id, patch: { assigneeIds: next } }, { onError });
  };

  return (
    <>
      <div className="fixed inset-0 z-[90] bg-black/30 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <aside className={cn(
        `fixed top-0 right-0 z-[95] flex h-full w-full flex-col ${SIDE_PANEL_RIGHT} animate-slide-in`,
        isSub ? "max-w-sm" : "max-w-md",
      )}>
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <div className="flex items-center gap-2">
            {isSub && <Button variant="ghost" size="icon-sm" aria-label="Back" onClick={onClose}><ChevronRight className="h-4 w-4 rotate-180" /></Button>}
            <span className="text-[12px] font-medium text-muted-foreground">{task.taskNumber ?? "TASK"}</span>
            <span className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium", status.color)}>{status.label}</span>
          </div>
          <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={onClose}><X className="h-4 w-4" /></Button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin p-5">
          <h2 className="text-lg font-semibold tracking-tight">{task.title}</h2>
          {task.description && <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{task.description}</p>}

          <div className="mt-6 grid grid-cols-2 gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Priority</p>
              <select value={task.priority} disabled={!canEdit} aria-label="Priority" onChange={(e) => updateTask({ id: task.id, patch: { priority: e.target.value as Task["priority"] } }, { onSuccess: () => toast.success("Priority updated"), onError })} className={cn("mt-1 h-7 rounded-md border-0 px-2 py-0 text-[12px] font-medium disabled:cursor-default disabled:appearance-none disabled:opacity-100", prio.color)}>
                <option value="URGENT">Urgent</option><option value="HIGH">High</option><option value="MEDIUM">Medium</option><option value="LOW">Low</option>
              </select>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Status</p>
              <select value={task.status} disabled={!canProgress} aria-label="Status" onChange={(e) => updateTask({ id: task.id, patch: { status: e.target.value as Task["status"] } }, { onSuccess: () => toast.success("Status updated"), onError })} className="mt-1 h-7 rounded-md border border-border bg-card px-2 py-0 text-[12px] font-medium">
                <option value="TODO">To Do</option><option value="IN_PROGRESS">In Progress</option><option value="IN_REVIEW">In Review</option><option value="COMPLETED">Done</option><option value="CANCELLED">Cancelled</option>
              </select>
            </div>
            <div><p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Story Points</p><p className="mt-1 text-[13px] font-medium">{task.storyPoints ?? "—"}</p></div>
            <div><p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Due Date</p><p className="mt-1 text-[13px]">{task.dueDate ? formatDateOnly(task.dueDate) : "—"}</p></div>
          </div>

          <div className="mt-5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Assignees</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {(task.assigneeIds ?? []).map((id) => (
                <div key={id} className="flex items-center gap-1.5 rounded-lg bg-muted px-2 py-1">
                  <Avatar name={empName(empMap, id)} src={empMap[id]?.avatarUrl} size="xs" />
                  <span className="text-[12px] font-medium">{empName(empMap, id)}</span>
                  {canEdit && <button onClick={() => toggleAssignee(id)} aria-label="Unassign" className="text-muted-foreground hover:text-destructive"><X className="h-3 w-3" /></button>}
                </div>
              ))}
              {(!task.assigneeIds || task.assigneeIds.length === 0) && <span className="text-[12px] text-muted-foreground">Unassigned</span>}
              {canEdit && <div className="relative">
                <Button variant="ghost" size="icon-sm" aria-label="Assign" onClick={() => setAssignOpen((v) => !v)}><Plus className="h-3.5 w-3.5" /></Button>
                {assignOpen && (
                  <div className="absolute left-0 top-8 z-50 max-h-64 w-56 overflow-y-auto rounded-lg border border-border bg-card p-1 shadow-premium-lg">
                    {employees.filter((e) => !hasLeft(e) || (task.assigneeIds ?? []).includes(e.id)).map((e) => {
                      const active = (task.assigneeIds ?? []).includes(e.id);
                      const name = empName(empMap, e.id);
                      return (
                        <button key={e.id} onClick={() => toggleAssignee(e.id)} className={cn("flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-muted/60", active && "bg-primary/5")}>
                          <Avatar name={name} src={e.avatarUrl ?? undefined} size="xs" />
                          <span className="flex-1 truncate">{name}</span>
                          {active && <CheckCircle2 className="h-3.5 w-3.5 text-primary" />}
                        </button>
                      );
                    })}
                    {employees.length === 0 && <p className="px-2 py-3 text-center text-[12px] text-muted-foreground">No employees</p>}
                  </div>
                )}
              </div>}
            </div>
          </div>

          {task.tags && task.tags.length > 0 && (
            <div className="mt-5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Tags</p>
              <div className="mt-2 flex flex-wrap gap-1.5">{task.tags.map((tag) => <span key={tag} className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{tag}</span>)}</div>
            </div>
          )}

          {(!!task.timeEstimate || !!task.timeSpent || canProgress) && (
            <div className="mt-5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Time Tracking</p>
              <div className="mt-2">
                <div className="flex items-center justify-between text-[12px] text-muted-foreground">
                  <span>{hours(task.timeSpent)} logged</span>
                  {!!task.timeEstimate && <span>{hours(task.timeEstimate)} estimated</span>}
                </div>
                {!!task.timeEstimate && <div className="mt-1 h-2 rounded-full bg-muted overflow-hidden"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, ((task.timeSpent ?? 0) / task.timeEstimate) * 100)}%` }} /></div>}
                {canProgress && (
                  <div className="mt-2 flex items-center gap-2">
                    <input type="number" min={1} value={minutes} onChange={(e) => setMinutes(e.target.value)} onKeyDown={(e) => e.key === "Enter" && logTime()} aria-label="Minutes to log" placeholder="Minutes worked" className="h-8 flex-1 rounded-lg border border-border bg-card px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring" />
                    <Button size="sm" variant="outline" onClick={logTime} disabled={saving}>Log time</Button>
                  </div>
                )}
              </div>
            </div>
          )}

          {!isSub && (
            <div className="mt-6">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Subtasks ({subtasks.filter((s) => s.isComplete).length}/{subtasks.length})</p>
              <div className="mt-2 space-y-1.5">
                {subtasks.map((st) => {
                  const stPrio = PRIORITY_CONFIG[st.priority] ?? PRIORITY_CONFIG.MEDIUM;
                  const stStatus = STATUS_CONFIG[st.status] ?? STATUS_CONFIG.TODO;
                  return (
                    <div key={st.id} className="group flex items-center gap-2 rounded-lg border border-border p-2 transition-colors hover:border-primary/30 hover:bg-muted/30">
                      <button onClick={() => toggleSubtask(st)} disabled={!canEdit && !assignedTo(st)} aria-label="Toggle subtask" className="shrink-0">{st.isComplete ? <CheckCircle2 className="h-4 w-4 text-success" /> : <Circle className="h-4 w-4 text-muted-foreground" />}</button>
                      <div className="min-w-0 flex-1 cursor-pointer" onClick={() => setOpenSubtaskId(st.id)}>
                        <div className="flex items-center gap-2">
                          <span className={cn("text-[13px]", st.isComplete && "line-through text-muted-foreground")}>{st.title}</span>
                          <span className={cn("shrink-0 rounded px-1 text-[9px] font-medium", stPrio.color)}>{stPrio.label}</span>
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                          <span>{stStatus.label}</span>
                          {st.dueDate && <span>{"·"} {parseDateOnly(st.dueDate)?.toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>}
                          {st.assigneeIds && st.assigneeIds.length > 0 && <span>{"·"} {empName(empMap, st.assigneeIds[0])}</span>}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button onClick={() => setOpenSubtaskId(st.id)} aria-label="Open subtask" className="rounded p-1 text-muted-foreground transition-opacity sm:opacity-0 sm:focus-visible:opacity-100 hover:bg-muted hover:text-foreground sm:group-hover:opacity-100"><Pencil className="h-3 w-3" /></button>
                        {canEdit && <button onClick={() => removeSubtask(st.id)} aria-label="Remove subtask" className="rounded p-1 text-muted-foreground transition-opacity sm:opacity-0 sm:focus-visible:opacity-100 hover:bg-muted hover:text-destructive sm:group-hover:opacity-100"><Trash2 className="h-3 w-3" /></button>}
                      </div>
                    </div>
                  );
                })}
                {canEdit && <div className="flex items-center gap-2">
                  <input value={newSubtaskTitle} onChange={(e) => setNewSubtaskTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addSubtask()} placeholder="Add a subtask..." className="h-8 flex-1 rounded-lg border border-border bg-card px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring" />
                  <Button size="sm" onClick={addSubtask}>Add</Button>
                </div>}
              </div>
            </div>
          )}

          <div className="mt-6">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Comments ({comments.length})</p>
            <div className="mt-2 space-y-2">
              {comments.map((c) => (
                <div key={c.id} className="group flex gap-2.5">
                  <Avatar name={c.authorName ?? empName(empMap, c.userId)} src={c.authorAvatar} size="xs" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[12px] font-medium text-foreground">{c.authorName ?? empName(empMap, c.userId)}</span>
                      <span className="text-[11px] text-muted-foreground">{c.createdAt ? new Date(c.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : ""}</span>
                      {(canModerate || (!!myEmployeeId && c.userId === myEmployeeId)) && <button aria-label="Delete comment" onClick={() => deleteComment({ taskId: task.id, commentId: c.id }, { onSuccess: () => toast.success("Comment deleted"), onError })} className="ml-auto rounded p-0.5 text-muted-foreground transition-opacity sm:opacity-0 sm:focus-visible:opacity-100 hover:text-destructive sm:group-hover:opacity-100"><Trash2 className="h-3 w-3" /></button>}
                    </div>
                    <p className="text-[13px] text-muted-foreground">{c.content}</p>
                  </div>
                </div>
              ))}
              {comments.length === 0 && <div className="rounded-lg border border-dashed border-border p-4 text-center text-[12px] text-muted-foreground">No comments yet</div>}
            </div>
            {canComment && <div className="mt-3 flex items-center gap-2">
              <input value={comment} onChange={(e) => setComment(e.target.value)} onKeyDown={(e) => e.key === "Enter" && postComment()} placeholder="Write a comment..." className="h-9 flex-1 rounded-lg border border-border bg-card px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring" />
              <Button size="sm" onClick={postComment} disabled={posting}>Send</Button>
            </div>}
          </div>
        </div>

        {canEdit && <div className="flex items-center justify-between border-t border-border bg-muted/30 px-5 py-3">
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5"
            onClick={() => openConfirm({
              title: `Delete "${task.title}"?`,
              description: subtasks.length > 0 ? "Its subtasks and comments go with it." : "Its comments go with it.",
              tone: "destructive",
              confirmLabel: "Delete",
              onConfirm: () => deleteTask(task.id, { onSuccess: () => { toast.success("Task deleted"); onClose(); }, onError }),
            })}
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </Button>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setEditing(true)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
        </div>}
      </aside>

      {editing && project && <TaskFormSheet project={project} employees={employees} task={task} onClose={() => setEditing(false)} />}

      {openSubtask && (
        <TaskDetail task={openSubtask} project={project} empMap={empMap} employees={employees} onClose={() => setOpenSubtaskId(null)} isSubtask />
      )}
    </>
  );
}

/* ─── Create / Edit Task Sheet ─── */

/** Creates a task, or edits `task` when one is given. */
function TaskFormSheet({ project, employees, task, status, onClose }: { project: Project; employees: Employee[]; task?: Task; status?: Task["status"]; onClose: () => void }) {
  const { mutate: createTask } = useCreateTask();
  const { mutate: updateTask } = useUpdateTask();
  const [values, setValues] = React.useState<ProjectFormValues>({
    projectId: project.id, status: task?.status ?? status ?? "TODO", priority: task?.priority ?? "MEDIUM",
    title: task?.title, description: task?.description ?? undefined,
    assigneeIds: task?.assigneeIds ?? [], tags: task?.tags ?? [],
    storyPoints: task?.storyPoints ?? 0, timeEstimate: task?.timeEstimate ?? 0,
    dueDate: task?.dueDate?.slice(0, 10), startDate: task?.startDate?.slice(0, 10),
  });
  const [loading, setLoading] = React.useState(false);

  const empOptions = employees.filter((e) => !hasLeft(e) || task?.assigneeIds?.includes(e.id)).map((e) => ({
    label: `${e.firstName ?? ""} ${e.lastName ?? ""}`.trim() || e.name || e.email || e.id,
    value: e.id,
  }));

  const fields: FieldDef[] = [
    { name: "title", label: "Task title", type: "text", placeholder: "e.g. Implement user authentication", required: true, colSpan: 2 },
    { name: "description", label: "Description", type: "textarea", placeholder: "Describe the task in detail…", colSpan: 2, rows: 3 },
    { name: "status", label: "Status", type: "select", options: [
      { label: "To Do", value: "TODO" }, { label: "In Progress", value: "IN_PROGRESS" }, { label: "In Review", value: "IN_REVIEW" }, { label: "Done", value: "COMPLETED" },
      ...(task ? [{ label: "Cancelled", value: "CANCELLED" }] : []),
    ], required: true, default: "TODO" },
    { name: "priority", label: "Priority", type: "select", options: [
      { label: "Urgent", value: "URGENT" }, { label: "High", value: "HIGH" }, { label: "Medium", value: "MEDIUM" }, { label: "Low", value: "LOW" },
    ], required: true, default: "MEDIUM" },
    { name: "assigneeIds", label: "Assignees", type: "multiselect", options: empOptions, colSpan: 2 },
    { name: "tags", label: "Tags", type: "tags", placeholder: "Add tag + Enter", colSpan: 2 },
    { name: "storyPoints", label: "Story Points", type: "number", default: 0, min: 0 },
    { name: "timeEstimate", label: "Time Estimate (min)", type: "number", default: 0, min: 0 },
    { name: "dueDate", label: "Due Date", type: "date" },
    { name: "startDate", label: "Start Date", type: "date" },
  ];

  const handleChange = (name: string, v: unknown) => setValues((s) => ({ ...s, [name]: v }));

  const handleSubmit = () => {
    if (!values.title?.trim()) { toast.error("Task title is required"); return; }
    setLoading(true);
    if (task) {
      updateTask(
        {
          id: task.id,
          patch: {
            title: values.title.trim(),
            // Sent even when emptied, or clearing them would do nothing.
            description: values.description ?? "",
            dueDate: values.dueDate ?? "",
            startDate: values.startDate ?? "",
            status: values.status as Task["status"],
            priority: values.priority,
            assigneeIds: values.assigneeIds ?? [],
            tags: values.tags ?? [],
            storyPoints: Number(values.storyPoints) || 0,
            timeEstimate: Number(values.timeEstimate) || 0,
          },
        },
        {
          onSuccess: () => { toast.success("Task updated"); onClose(); },
          onError: (e) => { toast.error(e.message || "Failed to update task"); setLoading(false); },
        },
      );
      return;
    }
    createTask(
      {
        projectId: project.id,
        title: values.title.trim(),
        description: values.description || undefined,
        status: values.status as Task["status"],
        priority: values.priority,
        assigneeIds: values.assigneeIds ?? [],
        tags: values.tags ?? [],
        storyPoints: values.storyPoints ? Number(values.storyPoints) : undefined,
        timeEstimate: values.timeEstimate ? Number(values.timeEstimate) : undefined,
        dueDate: values.dueDate || undefined,
        startDate: values.startDate || undefined,
      },
      {
        onSuccess: () => { toast.success(`Task "${values.title}" created`); setLoading(false); onClose(); },
        onError: (e) => { toast.error(e.message || "Failed to create task"); setLoading(false); },
      },
    );
  };

  return (
    <OrbitaSheet open onOpenChange={(v) => !v && onClose()}>
      <OrbitaSheetContent size="lg" side="right">
        <OrbitaSheetHeader
          title={task ? "Edit Task" : "Create Task"}
          description={task ? `${task.taskNumber ?? "Task"} in ${project.name}` : `Adding to ${project.name}`}
          icon={task ? <Pencil className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
        />
        <OrbitaSheetBody>
          <FormBuilder fields={fields} values={values} onChange={handleChange} errors={{}} />
        </OrbitaSheetBody>
        <OrbitaSheetFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={loading} className="gap-1.5">
            {loading && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current" />}
            {task ? "Save changes" : "Create Task"}
          </Button>
        </OrbitaSheetFooter>
      </OrbitaSheetContent>
    </OrbitaSheet>
  );
}

/* ─── Create / Edit Space Sheet ─── */

/** Creates a space, or edits `space` when one is given. */
function SpaceSheet({ space, onClose, onCreated }: { space?: Space; onClose: () => void; onCreated?: (id: string) => void }) {
  const { create, update, remove } = useSpaces();
  const canDelete = useCan("projects", "delete");
  const [name, setName] = React.useState(space?.name ?? "");
  const [description, setDescription] = React.useState(space?.description ?? "");
  const [icon, setIcon] = React.useState(space?.icon ?? "code");
  const [color, setColor] = React.useState(space?.color ?? "blue");
  const [loading, setLoading] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    try {
      if (space) {
        await update(space.id, { name: name.trim(), description: description.trim(), icon, color });
        onClose();
        return;
      }
      const created = await create({ name: name.trim(), description: description.trim() || undefined, icon, color } as Partial<Space>);
      if (created?.id) onCreated?.(created.id);
      onClose();
    } catch { /* useCrud has already said why */ }
    finally { setLoading(false); }
  };

  return (
    <OrbitaSheet open onOpenChange={(v) => !v && onClose()}>
      <OrbitaSheetContent size="default" side="right">
        <OrbitaSheetHeader title={space ? "Edit Space" : "New Space"} description="Group related projects together" icon={<FolderKanban className="h-5 w-5" />} />
        <OrbitaSheetBody>
          <form onSubmit={submit} className="space-y-4 p-4">
            <div className="space-y-1.5">
              <label htmlFor="space-name" className="text-[13px] font-medium text-foreground">Space name *</label>
              <input id="space-name" value={name} onChange={(e) => setName(e.target.value)} required autoFocus placeholder="e.g. Engineering" className="h-9 w-full rounded-lg border border-border bg-card px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="space-description" className="text-[13px] font-medium text-foreground">Description</label>
              <textarea id="space-description" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="What is this space for?" className="w-full resize-none rounded-lg border border-border bg-card px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="space-icon" className="text-[13px] font-medium text-foreground">Icon</label>
                <select id="space-icon" value={icon} onChange={(e) => setIcon(e.target.value)} className="h-9 w-full rounded-lg border border-border bg-card px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring">
                  {Object.keys(SPACE_ICONS).map((k) => <option key={k} value={k}>{k}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="space-color" className="text-[13px] font-medium text-foreground">Color</label>
                <select id="space-color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 w-full rounded-lg border border-border bg-card px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring">
                  {Object.keys(SPACE_COLORS).map((k) => <option key={k} value={k}>{k}</option>)}
                </select>
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={loading || !name.trim()}>{loading ? "Saving…" : space ? "Save changes" : "Create space"}</Button>
            {space && canDelete && (
              <Button
                type="button"
                variant="ghost"
                className="w-full gap-1.5 text-destructive hover:text-destructive"
                onClick={() => openConfirm({
                  title: `Delete "${space.name}"?`,
                  description: "Its projects are kept and listed under Not in a space.",
                  tone: "destructive",
                  confirmLabel: "Delete",
                  onConfirm: () => void remove(space.id).then(onClose).catch(() => undefined),
                })}
              >
                <Trash2 className="h-4 w-4" /> Delete space
              </Button>
            )}
          </form>
        </OrbitaSheetBody>
      </OrbitaSheetContent>
    </OrbitaSheet>
  );
}

/* ─── Create / Edit Project Sheets ─── */

/** Fields both project forms share, without those the person's role hides. */
function useProjectFields(action: "create" | "edit"): FieldDef[] {
  const { hiddenFields } = usePermission("projects", action);
  const fields: FieldDef[] = [
    { name: "client", label: "Client / team", type: "text", placeholder: "Internal" },
    { name: "status", label: "Status", type: "select", options: Object.entries(PROJECT_STATUS).map(([value, s]) => ({ label: s.label, value })) },
    { name: "priority", label: "Priority", type: "select", options: PRIORITY_OPTIONS },
    { name: "budget", label: "Budget", type: "number", min: 0, placeholder: "Not set" },
    { name: "startDate", label: "Start Date", type: "date", catalogField: "start_date" },
    { name: "dueDate", label: "Due Date", type: "date", catalogField: "due_date" },
  ];
  return fields.filter((f) => !hiddenFields.includes(f.catalogField ?? f.name));
}

/** The shared fields as the API takes them; only those the form showed. */
function projectPayload(fields: FieldDef[], values: ProjectFormValues): Partial<Project> {
  const shown = new Set(fields.map((f) => f.name));
  const payload: Record<string, unknown> = {};
  for (const key of ["client", "status", "priority", "startDate", "dueDate"] as const) if (shown.has(key)) payload[key] = values[key] || undefined;
  if (shown.has("budget")) payload.budget = values.budget === "" || values.budget == null ? null : Number(values.budget);
  return payload as Partial<Project>;
}

function CreateProjectSheet({ spaceId, spaces, employees, onClose, onCreated }: { spaceId: string; spaces: Space[]; employees: Employee[]; onClose: () => void; onCreated: (id: string) => void }) {
  const { create } = useProjects();
  const [values, setValues] = React.useState<ProjectFormValues>({ spaceId, priority: "MEDIUM", status: "ON_TRACK", memberIds: [] });
  const shared = useProjectFields("create");
  const [loading, setLoading] = React.useState(false);

  const empOptions = employees.filter((e) => !hasLeft(e)).map((e) => ({
    label: `${e.firstName ?? ""} ${e.lastName ?? ""}`.trim() || e.name || e.email || e.id,
    value: e.id,
  }));

  const fields: FieldDef[] = [
    { name: "name", label: "Project name", type: "text", required: true, placeholder: "e.g. Mobile App v2", colSpan: 2 },
    { name: "description", label: "Description", type: "textarea", placeholder: "What is this project about?", colSpan: 2, rows: 2 },
    { name: "spaceId", label: "Space", type: "select", options: spaces.map((s) => ({ label: s.name, value: s.id })), colSpan: 2 },
    ...shared,
    { name: "memberIds", label: "Members", type: "multiselect", options: empOptions, colSpan: 2 },
  ];

  const submit = () => {
    if (!values.name?.trim()) { toast.error("Project name is required"); return; }
    setLoading(true);
    create(
      {
        name: values.name.trim(),
        description: values.description || undefined,
        spaceId: values.spaceId,
        ...projectPayload(shared, values),
        memberIds: values.memberIds ?? [],
      },
    ).then((created) => {
      if (created?.id) onCreated(created.id);
      onClose();
    }).catch(() => undefined).finally(() => setLoading(false));
  };

  return (
    <OrbitaSheet open onOpenChange={(v) => !v && onClose()}>
      <OrbitaSheetContent size="lg" side="right">
        <OrbitaSheetHeader title="Create Project" description="Add a project to your space" icon={<Folder className="h-5 w-5" />} />
        <OrbitaSheetBody>
          <FormBuilder fields={fields} values={values} onChange={(n, v) => setValues((s) => ({ ...s, [n]: v }))} errors={{}} />
        </OrbitaSheetBody>
        <OrbitaSheetFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={loading} className="gap-1.5">
            {loading && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current" />}
            Create Project
          </Button>
        </OrbitaSheetFooter>
      </OrbitaSheetContent>
    </OrbitaSheet>
  );
}

function EditProjectSheet({ project, spaces, onClose }: { project: Project; spaces: Space[]; onClose: () => void }) {
  const { update, remove } = useProjects();
  const canDelete = useCan("projects", "delete");
  const [values, setValues] = React.useState<ProjectFormValues>({
    name: project.name,
    description: project.description ?? "",
    spaceId: project.spaceId ?? "",
    priority: project.priority ?? "MEDIUM",
    status: project.status,
    client: project.client ?? "",
    budget: project.budget ?? "",
    startDate: project.startDate ?? "",
    dueDate: project.dueDate ?? "",
  });
  const shared = useProjectFields("edit");
  const [loading, setLoading] = React.useState(false);

  const fields: FieldDef[] = [
    { name: "name", label: "Project name", type: "text", required: true, colSpan: 2 },
    { name: "description", label: "Description", type: "textarea", colSpan: 2, rows: 2 },
    { name: "spaceId", label: "Space", type: "select", options: spaces.map((s) => ({ label: s.name, value: s.id })), colSpan: 2 },
    ...shared,
  ];

  const submit = () => {
    setLoading(true);
    update(project.id, {
      name: values.name?.trim(),
      // Sent even when emptied, or clearing them would do nothing.
      description: values.description ?? "",
      spaceId: values.spaceId || undefined,
      ...projectPayload(shared, values),
      ...(shared.some((f) => f.name === "client") ? { client: values.client ?? "" } : {}),
      ...(shared.some((f) => f.name === "dueDate") ? { dueDate: values.dueDate ?? "" } : {}),
    }).then(onClose).catch(() => undefined).finally(() => setLoading(false));
  };

  const del = () => openConfirm({
    title: `Delete "${project.name}"?`,
    description: "Its tasks go with it.",
    tone: "destructive",
    confirmLabel: "Delete",
    onConfirm: () => void remove(project.id).then(onClose).catch(() => undefined),
  });

  return (
    <OrbitaSheet open onOpenChange={(v) => !v && onClose()}>
      <OrbitaSheetContent size="lg" side="right">
        <OrbitaSheetHeader title="Project Settings" description={project.name} icon={<Settings2 className="h-5 w-5" />} />
        <OrbitaSheetBody>
          <FormBuilder fields={fields} values={values} onChange={(n, v) => setValues((s) => ({ ...s, [n]: v }))} errors={{}} />
        </OrbitaSheetBody>
        <OrbitaSheetFooter>
          {canDelete && <Button variant="ghost" className="gap-1.5 text-destructive hover:text-destructive" onClick={del}><Trash2 className="h-4 w-4" /> Delete</Button>}
          <div className="flex-1" />
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={loading}>Save</Button>
        </OrbitaSheetFooter>
      </OrbitaSheetContent>
    </OrbitaSheet>
  );
}

/* ─── Invite Member Sheet ─── */

function InviteMemberSheet({ project, employees, existingIds, onClose }: { project: Project; employees: Employee[]; existingIds: string[]; onClose: () => void }) {
  const { mutate: addMember, isPending } = useAddProjectMember();
  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebouncedValue(search);

  const available = React.useMemo(() => employees
    .filter((e) => !hasLeft(e))
    .filter((e) => !existingIds.includes(e.id))
    .filter((e) => {
      if (!debouncedSearch) return true;
      const name = `${e.firstName ?? ""} ${e.lastName ?? ""}`.toLowerCase();
      return name.includes(debouncedSearch.toLowerCase()) || (e.email ?? "").toLowerCase().includes(debouncedSearch.toLowerCase());
    }), [employees, existingIds, debouncedSearch]);

  return (
    <OrbitaSheet open onOpenChange={(v) => !v && onClose()}>
      <OrbitaSheetContent size="default" side="right">
        <OrbitaSheetHeader title="Invite Member" description={`Add someone to ${project.name}`} icon={<Users className="h-5 w-5" />} />
        <OrbitaSheetBody className="p-0">
          <div className="border-b border-border p-4">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} autoFocus placeholder="Search by name or email…" className="h-9 w-full rounded-lg border border-border bg-card pl-8 pr-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
          </div>
          <div className="overflow-y-auto scrollbar-thin">
            {available.map((e) => {
              const name = `${e.firstName ?? ""} ${e.lastName ?? ""}`.trim() || e.name || e.email || e.id;
              return (
                <div key={e.id} className="flex items-center gap-3 p-3 hover:bg-muted/40">
                  <Avatar name={name} src={e.avatarUrl ?? undefined} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium text-foreground">{name}</p>
                    <p className="truncate text-[12px] text-muted-foreground">{e.jobTitle ?? e.email ?? ""}</p>
                  </div>
                  <Button size="sm" variant="outline" disabled={isPending} onClick={() => addMember({ projectId: project.id, employeeId: e.id }, { onSuccess: () => toast.success(`${name} added`), onError: toastError() })}>
                    <Plus className="h-3.5 w-3.5" /> Add
                  </Button>
                </div>
              );
            })}
            {available.length === 0 && <div className="py-12 text-center text-[13px] text-muted-foreground">No available employees</div>}
          </div>
        </OrbitaSheetBody>
      </OrbitaSheetContent>
    </OrbitaSheet>
  );
}
