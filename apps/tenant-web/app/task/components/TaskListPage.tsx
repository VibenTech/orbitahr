"use client";

import { useState, useCallback } from "react";
import { TaskDetailModal, type TaskData } from "./TaskDetailModal";
import { AddTaskModal } from "./AddTaskModal";
import {
  DndContext,
  DragOverlay,
  closestCorners,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  CheckCircle2,
  Circle,
  Clock,
  Eye,
  AlertCircle,
  Flag,
  MessageSquare,
  Plus,
  Search,
  SlidersHorizontal,
  LayoutGrid,
  List,
  Columns3,
  MoreHorizontal,
  GripVertical,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";

// ---- Status system ----
interface StatusColumn {
  id: string;
  label: string;
  color: string; // hex or CSS color
}

const defaultColumns: StatusColumn[] = [
  { id: "todo", label: "To Do", color: "#8B8FC7" },
  { id: "in-progress", label: "In Progress", color: "#4EADD5" },
  { id: "review", label: "In Review", color: "#D4A843" },
  { id: "done", label: "Done", color: "#4CAF50" },
];

const statusIcon: Record<string, React.ReactNode> = {
  todo: <Circle className="h-4 w-4 text-status-todo" />,
  "in-progress": <Clock className="h-4 w-4 text-status-in-progress" />,
  review: <Eye className="h-4 w-4 text-status-review" />,
  done: <CheckCircle2 className="h-4 w-4 text-status-done" />,
  closed: <AlertCircle className="h-4 w-4 text-status-closed" />,
};

const priorityColor: Record<string, string> = {
  urgent: "text-priority-urgent",
  high: "text-priority-high",
  normal: "text-priority-normal",
  low: "text-priority-low",
};

const sampleTasks: TaskData[] = [
  {
    id: "PROJ-142",
    title: "Redesign the onboarding flow for new users",
    description: "We need to simplify the onboarding process. Current analytics show a 40% drop-off rate at step 3.",
    status: "in-progress",
    priority: "high",
    assignees: [{ name: "Sarah Chen", avatar: "" }, { name: "Alex Kim", avatar: "" }],
    dueDate: "May 15, 2026",
    tags: ["design", "ux", "onboarding"],
    subtasks: [
      { id: "1", title: "Audit current onboarding analytics", completed: true, assignee: "Sarah" },
      { id: "2", title: "Create wireframes for new flow", completed: true, assignee: "Alex" },
      { id: "3", title: "Build high-fidelity mockups", completed: false, assignee: "Sarah" },
      { id: "4", title: "Implement frontend components", completed: false },
      { id: "5", title: "A/B test with 10% of traffic", completed: false },
    ],
    comments: [
      { id: "c1", author: "Sarah Chen", avatar: "", text: "I've finished the initial audit.", time: "2 hours ago", reactions: [{ emoji: "👍", count: 3 }] },
      { id: "c2", author: "Alex Kim", avatar: "", text: "Wireframes are ready for review.", time: "45 min ago", reactions: [{ emoji: "🔥", count: 2 }] },
    ],
    watchers: 5, timeEstimate: "24h", timeSpent: "14h", createdAt: "Apr 28, 2026", project: "Product", list: "Sprint 12",
  },
  {
    id: "PROJ-143",
    title: "Fix payment processing timeout errors",
    description: "Users are experiencing timeout errors when processing payments over $500.",
    status: "todo",
    priority: "urgent",
    assignees: [{ name: "Mike Ross", avatar: "" }],
    dueDate: "May 8, 2026",
    tags: ["bug", "payments", "critical"],
    subtasks: [
      { id: "1", title: "Reproduce the timeout error", completed: false, assignee: "Mike" },
      { id: "2", title: "Check Stripe webhook logs", completed: false },
      { id: "3", title: "Deploy hotfix", completed: false },
    ],
    comments: [{ id: "c1", author: "Mike Ross", avatar: "", text: "I've identified the issue.", time: "1 hour ago" }],
    watchers: 8, timeEstimate: "8h", timeSpent: "2h", createdAt: "May 5, 2026", project: "Product", list: "Sprint 12",
  },
  {
    id: "PROJ-144",
    title: "Add dark mode support to dashboard",
    description: "Implement dark mode toggle and theme support across all dashboard components.",
    status: "review",
    priority: "normal",
    assignees: [{ name: "Lisa Wang", avatar: "" }],
    dueDate: "May 20, 2026",
    tags: ["feature", "ui"],
    subtasks: [
      { id: "1", title: "Create dark color palette", completed: true, assignee: "Lisa" },
      { id: "2", title: "Update all components", completed: true },
      { id: "3", title: "Test accessibility contrast", completed: false },
    ],
    comments: [],
    watchers: 3, timeEstimate: "16h", timeSpent: "12h", createdAt: "May 1, 2026", project: "Product", list: "Sprint 12",
  },
  {
    id: "PROJ-145",
    title: "Write API documentation for v2 endpoints",
    description: "Complete API docs including examples, error codes, and rate limiting information.",
    status: "done",
    priority: "normal",
    assignees: [{ name: "Tom Lee", avatar: "" }],
    dueDate: "May 3, 2026",
    tags: ["docs", "api"],
    subtasks: [
      { id: "1", title: "Document auth endpoints", completed: true },
      { id: "2", title: "Document CRUD endpoints", completed: true },
      { id: "3", title: "Add code examples", completed: true },
    ],
    comments: [],
    watchers: 2, timeEstimate: "12h", timeSpent: "10h", createdAt: "Apr 25, 2026", project: "Product", list: "Sprint 12",
  },
  {
    id: "PROJ-146",
    title: "Set up CI/CD pipeline for staging",
    description: "Configure GitHub Actions for automated testing and deployment to staging environment.",
    status: "todo",
    priority: "high",
    assignees: [{ name: "Alex Kim", avatar: "" }],
    dueDate: "May 12, 2026",
    tags: ["devops", "infra"],
    subtasks: [
      { id: "1", title: "Write GitHub Actions workflow", completed: false },
      { id: "2", title: "Add staging env variables", completed: false },
    ],
    comments: [],
    watchers: 4, timeEstimate: "6h", timeSpent: "0h", createdAt: "May 4, 2026", project: "Product", list: "Sprint 12",
  },
  {
    id: "PROJ-147",
    title: "Optimize image loading performance",
    description: "Implement lazy loading and WebP conversion for all user-uploaded images.",
    status: "in-progress",
    priority: "normal",
    assignees: [{ name: "Lisa Wang", avatar: "" }, { name: "Tom Lee", avatar: "" }],
    dueDate: "May 18, 2026",
    tags: ["performance", "frontend"],
    subtasks: [
      { id: "1", title: "Add lazy loading to image components", completed: true },
      { id: "2", title: "Set up WebP conversion pipeline", completed: false },
    ],
    comments: [{ id: "c1", author: "Lisa Wang", avatar: "", text: "Lazy loading is done.", time: "3 hours ago" }],
    watchers: 3, timeEstimate: "10h", timeSpent: "4h", createdAt: "May 2, 2026", project: "Product", list: "Sprint 12",
  },
];

// ---- List View ----
function ListView({ tasks, onSelect }: { tasks: TaskData[]; onSelect: (t: TaskData) => void }) {
  const statusLabel: Record<string, string> = {
    todo: "To Do", "in-progress": "In Progress", review: "In Review", done: "Done", closed: "Closed",
  };

  return (
    <div className="rounded-xl border border-border bg-surface-raised overflow-hidden">
      <div className="grid grid-cols-[1fr_100px_100px_120px_80px] gap-4 border-b border-border bg-surface-sunken px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        <span>Task</span><span>Status</span><span>Priority</span><span>Assignee</span><span>Due</span>
      </div>
      {tasks.map((task) => (
        <button
          key={task.id}
          onClick={() => onSelect(task)}
          className="grid w-full grid-cols-[1fr_100px_100px_120px_80px] gap-4 border-b border-border px-5 py-3.5 text-left transition-colors last:border-b-0 hover:bg-accent/50"
        >
          <div className="flex items-center gap-3 min-w-0">
            {statusIcon[task.status] || <Circle className="h-4 w-4 text-muted-foreground" />}
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-foreground">{task.title}</div>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[11px] text-muted-foreground">{task.id}</span>
                {task.comments.length > 0 && (
                  <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground">
                    <MessageSquare className="h-3 w-3" /> {task.comments.length}
                  </span>
                )}
                {task.subtasks.length > 0 && (
                  <span className="text-[11px] text-muted-foreground">
                    {task.subtasks.filter((s) => s.completed).length}/{task.subtasks.length}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center">
            <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium ${
              task.status === "done" ? "bg-status-done/15 text-status-done" :
              task.status === "in-progress" ? "bg-status-in-progress/15 text-status-in-progress" :
              task.status === "review" ? "bg-status-review/15 text-status-review" :
              task.status === "todo" ? "bg-status-todo/15 text-status-todo" :
              "bg-status-closed/15 text-status-closed"
            }`}>
              {statusLabel[task.status] || task.status}
            </span>
          </div>
          <div className="flex items-center">
            <Flag className={`h-3.5 w-3.5 ${priorityColor[task.priority]}`} />
            <span className="ml-1.5 text-xs text-foreground capitalize">{task.priority}</span>
          </div>
          <div className="flex items-center -space-x-1.5">
            {task.assignees.slice(0, 3).map((a, i) => (
              <div key={i} className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-surface-raised bg-primary text-[9px] font-bold text-primary-foreground">
                {a.name.split(" ").map((n) => n[0]).join("")}
              </div>
            ))}
          </div>
          <div className="flex items-center text-xs text-muted-foreground">
            {task.dueDate.replace(", 2026", "")}
          </div>
        </button>
      ))}
    </div>
  );
}

// ---- Sortable Kanban Card ----
function SortableKanbanCard({ task, onSelect }: { task: TaskData; onSelect: (t: TaskData) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { type: "task", task },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <KanbanCardInner task={task} onSelect={onSelect} dragListeners={listeners} />
    </div>
  );
}

function KanbanCardInner({
  task,
  onSelect,
  dragListeners,
}: {
  task: TaskData;
  onSelect: (t: TaskData) => void;
  dragListeners?: Record<string, unknown>;
}) {
  const done = task.subtasks.filter((s) => s.completed).length;
  const total = task.subtasks.length;

  return (
    <div className="group w-full rounded-lg border border-border bg-surface-raised p-3.5 text-left shadow-sm transition-all hover:border-primary/30 hover:shadow-md">
      {/* Drag handle */}
      <div className="flex items-start gap-2">
        <button
          className="mt-0.5 cursor-grab rounded p-0.5 text-muted-foreground/30 opacity-0 transition-opacity group-hover:opacity-100 hover:text-muted-foreground active:cursor-grabbing"
          {...(dragListeners || {})}
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <button onClick={() => onSelect(task)} className="flex-1 text-left min-w-0">
          {task.tags.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1">
              {task.tags.slice(0, 3).map((tag) => (
                <span key={tag} className="rounded bg-accent px-1.5 py-0.5 text-[10px] font-medium text-accent-foreground">
                  {tag}
                </span>
              ))}
            </div>
          )}
          <h4 className="text-sm font-medium leading-snug text-foreground">{task.title}</h4>
          <div className="mt-2.5 flex items-center justify-between">
            <span className="text-[11px] text-muted-foreground">{task.id}</span>
            <div className="flex items-center gap-2">
              {task.comments.length > 0 && (
                <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground">
                  <MessageSquare className="h-3 w-3" /> {task.comments.length}
                </span>
              )}
              {total > 0 && <span className="text-[11px] text-muted-foreground">{done}/{total}</span>}
            </div>
          </div>
          {total > 0 && (
            <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-secondary">
              <div className="h-full rounded-full bg-status-done transition-all" style={{ width: `${(done / total) * 100}%` }} />
            </div>
          )}
          <div className="mt-3 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Flag className={`h-3 w-3 ${priorityColor[task.priority]}`} />
              <span className="text-[11px] text-muted-foreground">{task.dueDate.replace(", 2026", "")}</span>
            </div>
            <div className="flex -space-x-1.5">
              {task.assignees.slice(0, 2).map((a, i) => (
                <div key={i} className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-surface-raised bg-primary text-[8px] font-bold text-primary-foreground">
                  {a.name.split(" ").map((n) => n[0]).join("")}
                </div>
              ))}
            </div>
          </div>
        </button>
      </div>
    </div>
  );
}

// ---- Droppable Kanban Column ----
function KanbanColumn({
  column,
  tasks,
  onSelect,
  onAddTask,
  onRemoveColumn,
  isCustom,
}: {
  column: StatusColumn;
  tasks: TaskData[];
  onSelect: (t: TaskData) => void;
  onAddTask: (statusId: string) => void;
  onRemoveColumn?: (id: string) => void;
  isCustom?: boolean;
}) {
  const taskIds = tasks.map((t) => t.id);

  return (
    <div className="flex w-[300px] flex-shrink-0 flex-col">
      {/* Column header */}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: column.color }} />
          <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">{column.label}</h3>
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-secondary px-1.5 text-[10px] font-semibold text-muted-foreground">
            {tasks.length}
          </span>
        </div>
        <div className="flex items-center gap-0.5">
          <button
            onClick={() => onAddTask(column.id)}
            className="rounded p-1 text-muted-foreground/50 transition-colors hover:bg-secondary hover:text-muted-foreground"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          {isCustom && onRemoveColumn && (
            <button
              onClick={() => onRemoveColumn(column.id)}
              className="rounded p-1 text-muted-foreground/50 transition-colors hover:bg-destructive/20 hover:text-destructive"
              title="Remove column"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button className="rounded p-1 text-muted-foreground/50 transition-colors hover:bg-secondary hover:text-muted-foreground">
            <MoreHorizontal className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Top bar accent */}
      <div className="h-[3px] w-full rounded-t-xl" style={{ backgroundColor: column.color }} />

      {/* Column body — droppable */}
      <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
        <div className="flex flex-1 flex-col gap-2.5 rounded-b-xl bg-surface-sunken p-2.5 min-h-[80px]" data-column-id={column.id}>
          {tasks.map((task) => (
            <SortableKanbanCard key={task.id} task={task} onSelect={onSelect} />
          ))}

          <button
            onClick={() => onAddTask(column.id)}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-muted-foreground/20 py-2.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
          >
            <Plus className="h-3.5 w-3.5" /> Add task
          </button>
        </div>
      </SortableContext>
    </div>
  );
}

// ---- Add Column Modal ----
function AddColumnModal({
  open,
  onOpenChange,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (col: StatusColumn) => void;
}) {
  const [name, setName] = useState("");
  const [color, setColor] = useState("#6366f1");

  const presetColors = ["#6366f1", "#ec4899", "#f59e0b", "#10b981", "#06b6d4", "#8b5cf6", "#ef4444", "#84cc16"];

  const handleAdd = () => {
    if (!name.trim()) return;
    const id = name.trim().toLowerCase().replace(/\s+/g, "-");
    onAdd({ id, label: name.trim(), color });
    setName("");
    setColor("#6366f1");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[380px] rounded-xl border border-border bg-surface-raised p-0 shadow-2xl">
        <DialogTitle className="sr-only">Add New Column</DialogTitle>
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-base font-bold text-foreground">Add Status Column</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Create a new status for your board</p>
        </div>
        <div className="space-y-4 px-5 py-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">Column Name *</label>
            <Input
              placeholder="e.g. Blocked, QA, Deployed..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="bg-surface-sunken border-border"
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">Color</label>
            <div className="flex items-center gap-2 flex-wrap">
              {presetColors.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className={`h-7 w-7 rounded-full border-2 transition-all ${color === c ? "border-foreground scale-110" : "border-transparent"}`}
                  style={{ backgroundColor: c }}
                />
              ))}
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-7 w-7 cursor-pointer rounded-full border-0 p-0"
              />
            </div>
          </div>
          {/* Preview */}
          <div className="flex items-center gap-2 rounded-lg bg-surface-sunken p-3">
            <div className="h-3 w-3 rounded-full" style={{ backgroundColor: color }} />
            <span className="text-xs font-bold uppercase tracking-wider text-foreground">
              {name || "Preview"}
            </span>
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-secondary px-1.5 text-[10px] font-semibold text-muted-foreground">
              0
            </span>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3">
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button size="sm" onClick={handleAdd} disabled={!name.trim()}>
            <Plus className="h-3.5 w-3.5 mr-1" /> Add Column
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ---- Kanban View with DnD ----
function KanbanView({
  tasks,
  columns,
  onSelect,
  onReorder,
  onAddTask,
  onAddColumn,
  onRemoveColumn,
}: {
  tasks: TaskData[];
  columns: StatusColumn[];
  onSelect: (t: TaskData) => void;
  onReorder: (taskId: string, newStatus: string) => void;
  onAddTask: (statusId: string) => void;
  onAddColumn: () => void;
  onRemoveColumn: (id: string) => void;
}) {
  const [activeTask, setActiveTask] = useState<TaskData | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const handleDragStart = (event: DragStartEvent) => {
    const task = tasks.find((t) => t.id === event.active.id);
    if (task) setActiveTask(task);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveTask(null);
    const { active, over } = event;
    if (!over) return;

    const taskId = active.id as string;
    // Determine which column it was dropped on
    let targetColumnId: string | null = null;

    // Check if dropped over another task
    const overTask = tasks.find((t) => t.id === over.id);
    if (overTask) {
      targetColumnId = overTask.status;
    } else {
      // Dropped over a column area
      const el = document.querySelector(`[data-column-id="${over.id}"]`);
      if (el) targetColumnId = over.id as string;
    }

    // Also check the over element's column attribute
    if (!targetColumnId) {
      // Try to find the column from the closest droppable
      for (const col of columns) {
        const colTasks = tasks.filter((t) => t.status === col.id);
        if (colTasks.some((t) => t.id === over.id)) {
          targetColumnId = col.id;
          break;
        }
      }
    }

    if (targetColumnId) {
      const task = tasks.find((t) => t.id === taskId);
      if (task && task.status !== targetColumnId) {
        onReorder(taskId, targetColumnId);
      }
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeTaskData = tasks.find((t) => t.id === active.id);
    const overTask = tasks.find((t) => t.id === over.id);

    if (activeTaskData && overTask && activeTaskData.status !== overTask.status) {
      onReorder(activeTaskData.id, overTask.status);
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragOver={handleDragOver}
    >
      <div className="flex gap-4 overflow-x-auto pb-4">
        {columns.map((col) => {
          const colTasks = tasks.filter((t) => t.status === col.id);
          const isCustom = !["todo", "in-progress", "review", "done", "closed"].includes(col.id);
          return (
            <KanbanColumn
              key={col.id}
              column={col}
              tasks={colTasks}
              onSelect={onSelect}
              onAddTask={onAddTask}
              onRemoveColumn={onRemoveColumn}
              isCustom={isCustom}
            />
          );
        })}

        {/* Add column button */}
        <div className="flex w-[300px] flex-shrink-0 flex-col">
          <button
            onClick={onAddColumn}
            className="flex h-full min-h-[200px] w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-muted-foreground/15 bg-surface-sunken/50 text-muted-foreground transition-all hover:border-primary/30 hover:text-primary hover:bg-surface-sunken"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-current">
              <Plus className="h-5 w-5" />
            </div>
            <span className="text-sm font-medium">Add Status</span>
          </button>
        </div>
      </div>

      <DragOverlay>
        {activeTask && (
          <div className="w-[280px] rotate-2 opacity-90">
            <KanbanCardInner task={activeTask} onSelect={() => {}} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

// ---- Main Page ----
export function TaskListPage() {
  const [tasks, setTasks] = useState<TaskData[]>(sampleTasks);
  const [selectedTask, setSelectedTask] = useState<TaskData | null>(null);
  const [view, setView] = useState<"list" | "kanban">("list");
  const [columns, setColumns] = useState<StatusColumn[]>(defaultColumns);
  const [addTaskOpen, setAddTaskOpen] = useState(false);
  const [addTaskStatus, setAddTaskStatus] = useState<string | undefined>();
  const [addColumnOpen, setAddColumnOpen] = useState(false);

  const handleAddTask = useCallback((task: TaskData) => {
    setTasks((prev) => [...prev, task]);
  }, []);

  const handleReorder = useCallback((taskId: string, newStatus: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? { ...t, status: (["todo", "in-progress", "review", "done", "closed"].includes(newStatus) ? newStatus : "todo") as TaskData["status"] }
          : t
      )
    );
  }, []);

  const handleAddColumn = useCallback((col: StatusColumn) => {
    setColumns((prev) => [...prev, col]);
  }, []);

  const handleRemoveColumn = useCallback((colId: string) => {
    setColumns((prev) => prev.filter((c) => c.id !== colId));
    // Move tasks from removed column to 'todo'
    setTasks((prev) =>
      prev.map((t) => (t.status === colId ? { ...t, status: "todo" as TaskData["status"] } : t))
    );
  }, []);

  const openAddTaskForStatus = useCallback((statusId: string) => {
    setAddTaskStatus(statusId);
    setAddTaskOpen(true);
  }, []);

  const statusOptions = columns.map((c) => ({ id: c.id, label: c.label, color: c.color }));

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-surface-raised">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
              <LayoutGrid className="h-4 w-4 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">Sprint 12</h1>
              <p className="text-xs text-muted-foreground">Product · {tasks.length} tasks</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-border bg-surface-raised px-3 py-1.5">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search tasks..."
                className="w-40 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none"
              />
            </div>
            <Button variant="ghost" size="sm" className="text-muted-foreground">
              <SlidersHorizontal className="h-4 w-4" /> Filter
            </Button>

            {/* View toggle */}
            <div className="flex items-center rounded-lg border border-border bg-surface-sunken p-0.5">
              <button
                onClick={() => setView("list")}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
                  view === "list" ? "bg-surface-raised text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <List className="h-3.5 w-3.5" /> List
              </button>
              <button
                onClick={() => setView("kanban")}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
                  view === "kanban" ? "bg-surface-raised text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Columns3 className="h-3.5 w-3.5" /> Board
              </button>
            </div>

            {/* Add task button */}
            <Button size="sm" onClick={() => setAddTaskOpen(true)} className="gap-1">
              <Plus className="h-4 w-4" /> Add Task
            </Button>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className={`mx-auto px-6 py-6 ${view === "list" ? "max-w-6xl" : "max-w-[1600px]"}`}>
        {view === "list" ? (
          <ListView tasks={tasks} onSelect={setSelectedTask} />
        ) : (
          <KanbanView
            tasks={tasks}
            columns={columns}
            onSelect={setSelectedTask}
            onReorder={handleReorder}
            onAddTask={openAddTaskForStatus}
            onAddColumn={() => setAddColumnOpen(true)}
            onRemoveColumn={handleRemoveColumn}
          />
        )}
      </main>

      {/* Task Detail Modal */}
      {selectedTask && (
        <TaskDetailModal task={selectedTask} open={!!selectedTask} onOpenChange={(open) => !open && setSelectedTask(null)} />
      )}

      {/* Add Task Modal */}
      <AddTaskModal
        open={addTaskOpen}
        onOpenChange={setAddTaskOpen}
        onAdd={handleAddTask}
        statuses={statusOptions}
      />

      {/* Add Column Modal */}
      <AddColumnModal open={addColumnOpen} onOpenChange={setAddColumnOpen} onAdd={handleAddColumn} />
    </div>
  );
}
