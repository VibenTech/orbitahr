"use client";

import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Circle,
  Flag,
  Plus,
  X,
  Calendar,
  Tag,
  User,
  Check,
  ChevronDown,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { LIMITS, requiredText, optionalLongText } from "@/lib/validation/limits";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";

const taskSchema = z.object({
  title: requiredText("Title", LIMITS.MEDIUM),
  description: optionalLongText("Description", LIMITS.BODY),
  tags: z
    .array(z.string().trim().max(LIMITS.TINY, `Each tag must be at most ${LIMITS.TINY} characters`))
    .max(20, "At most 20 tags are allowed"),
});

interface StatusOption {
  id: string;
  label: string;
  color: string;
}

interface CreateTaskPayload {
  title: string;
  description?: string;
  status: string;
  priority: string;
  dueDate?: string;
  tags: string[];
  assignedUserIds?: string[];
}

interface PriorityOption {
  id: string;
  label: string;
  color: string;
}

interface AssigneeOption {
  id: string;
  name: string;
  activeTaskCount?: number;
}

interface CreateTaskModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (payload: CreateTaskPayload) => void | Promise<void>;
  statuses: StatusOption[];
  initialStatus?: string;
  isSubmitting?: boolean;
  priorityOptions?: PriorityOption[];
  availableAssignees?: AssigneeOption[];
}

function toApiStatus(status: string): string {
  if (status === "in-progress") return "IN_PROGRESS";
  if (status === "review") return "REVIEW";
  if (status === "done") return "COMPLETED";
  if (status === "closed") return "CANCELLED";
  if (status === "todo") return "TODO";
  return status; // custom column IDs are already the API value
}

function toApiPriority(priority: "urgent" | "high" | "normal" | "low"): string {
  if (priority === "normal") return "MEDIUM";
  return priority.toUpperCase();
}

export function CreateTaskModal({
  open,
  onOpenChange,
  onCreate,
  statuses,
  initialStatus,
  isSubmitting = false,
  priorityOptions,
  availableAssignees = [],
}: CreateTaskModalProps) {
  const { t } = useTranslation();
  const defaultPriority = priorityOptions?.[0]?.id ?? "normal"
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState(initialStatus || statuses[0]?.id || "todo");
  const [priority, setPriority] = useState<string>(defaultPriority);
  const [dueDate, setDueDate] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [selectedAssigneeIds, setSelectedAssigneeIds] = useState<string[]>([]);
  const [assigneeSearch, setAssigneeSearch] = useState("");
  const [assigneeOpen, setAssigneeOpen] = useState(false);

  const toggleAssignee = (id: string) => {
    setSelectedAssigneeIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const filteredAssignees = availableAssignees.filter((a) =>
    a.name.toLowerCase().includes(assigneeSearch.toLowerCase())
  );
  const selectedAssignees = availableAssignees.filter((a) =>
    selectedAssigneeIds.includes(a.id)
  );

  const handleAddTag = () => {
    const trimmed = tagInput.trim();
    if (!trimmed || tags.includes(trimmed)) return;
    if (trimmed.length > LIMITS.TINY) {
      toast.error(`Each tag must be at most ${LIMITS.TINY} characters`);
      return;
    }
    if (tags.length >= 20) {
      toast.error("At most 20 tags are allowed");
      return;
    }
    setTags([...tags, trimmed]);
    setTagInput("");
  };

  const handleSubmit = async () => {
    const check = taskSchema.safeParse({ title, description, tags });
    if (!check.success) {
      toast.error(check.error.issues[0]?.message ?? "Please fix the task fields");
      return;
    }
    const apiPriority = priorityOptions?.length
      ? priority
      : toApiPriority(priority as "urgent" | "high" | "normal" | "low");
    try {
      await Promise.resolve(
        onCreate({
          title: title.trim(),
          description: description.trim() || undefined,
          status: toApiStatus(status),
          priority: apiPriority,
          dueDate: dueDate || undefined,
          tags,
          assignedUserIds: selectedAssigneeIds.length > 0 ? selectedAssigneeIds : undefined,
        }),
      );
    } catch {
      return;
    }
    setTitle("");
    setDescription("");
    setStatus(statuses[0]?.id || "todo");
    setPriority(defaultPriority);
    setDueDate("");
    setTags([]);
    setTagInput("");
    setSelectedAssigneeIds([]);
    setAssigneeSearch("");
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[520px]">
        <SheetHeader className="shrink-0 border-b px-6 py-5">
          <SheetTitle>Create Task</SheetTitle>
          <SheetDescription>Add a new task to your board</SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">{t("projects.components.task.create_title")}</label>
            <Input
              placeholder="What needs to be done?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="bg-surface-sunken border-border"
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">Description</label>
            <Textarea
              placeholder="Add more details..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="bg-surface-sunken border-border resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Circle className="h-3.5 w-3.5 text-muted-foreground" /> Status
              </label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="bg-surface-sunken border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statuses.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      <div className="flex items-center gap-2">
                        <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                        {s.label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Flag className="h-3.5 w-3.5 text-muted-foreground" /> Priority
              </label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger className="bg-surface-sunken border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {priorityOptions?.length ? (
                    priorityOptions.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        <div className="flex items-center gap-2">
                          <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                          {p.label}
                        </div>
                      </SelectItem>
                    ))
                  ) : (
                    <>
                      <SelectItem value="urgent">🔴 Urgent</SelectItem>
                      <SelectItem value="high">🟠 High</SelectItem>
                      <SelectItem value="normal">🔵 Normal</SelectItem>
                      <SelectItem value="low">⚪ Low</SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Calendar className="h-3.5 w-3.5 text-muted-foreground" /> Due Date
              </label>
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="bg-surface-sunken border-border"
              />
            </div>
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <User className="h-3.5 w-3.5 text-muted-foreground" /> Assignees
              </label>
              {availableAssignees.length === 0 ? (
                <Input
                  value=""
                  readOnly
                  placeholder="No members"
                  className="bg-surface-sunken border-border text-xs text-muted-foreground"
                />
              ) : (
                <Popover open={assigneeOpen} onOpenChange={setAssigneeOpen}>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      className="flex min-h-9 w-full flex-wrap items-center gap-1 rounded-md border border-border bg-surface-sunken px-2.5 py-1.5 text-xs text-left hover:border-primary focus:outline-none"
                    >
                      {selectedAssignees.length > 0 ? (
                        <div className="flex flex-wrap gap-1 flex-1">
                          {selectedAssignees.map((a) => (
                            <span
                              key={a.id}
                              className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary"
                            >
                              {a.name.split(" ")[0]}
                              <span
                                role="button"
                                tabIndex={0}
                                className="cursor-pointer"
                                onClick={(e) => { e.stopPropagation(); toggleAssignee(a.id); }}
                                onKeyDown={(e) => e.key === "Enter" && (e.stopPropagation(), toggleAssignee(a.id))}
                              >
                                <X className="h-2.5 w-2.5" />
                              </span>
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-muted-foreground flex-1">Select assignees…</span>
                      )}
                      <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="p-0 w-56" align="start" sideOffset={4}>
                    <div className="border-b border-border p-2">
                      <Input
                        placeholder="Search members…"
                        value={assigneeSearch}
                        onChange={(e) => setAssigneeSearch(e.target.value)}
                        className="h-7 text-xs"
                        autoFocus
                      />
                    </div>
                    <div className="max-h-44 overflow-y-auto py-1">
                      {filteredAssignees.length === 0 ? (
                        <p className="px-3 py-2 text-xs text-muted-foreground">No members found</p>
                      ) : (
                        filteredAssignees.map((a) => {
                          const selected = selectedAssigneeIds.includes(a.id);
                          const initials = a.name.split(" ").map((n) => n[0]).join("").toUpperCase();
                          return (
                            <button
                              key={a.id}
                              type="button"
                              onClick={() => toggleAssignee(a.id)}
                              className="flex w-full items-center gap-2 px-3 py-1.5 text-xs hover:bg-secondary"
                            >
                              <div className="h-5 w-5 shrink-0 rounded-full bg-primary flex items-center justify-center text-[9px] font-bold text-primary-foreground">
                                {initials}
                              </div>
                              <div className="flex flex-1 flex-col items-start">
                                <span className="text-left">{a.name}</span>
                                {a.activeTaskCount !== undefined && (
                                  <span className={cn(
                                    "text-[9px] font-medium",
                                    a.activeTaskCount > 5 ? "text-red-500" : "text-blue-500"
                                  )}>
                                    {a.activeTaskCount} active
                                  </span>
                                )}
                              </div>
                              {selected && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </PopoverContent>
                </Popover>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Tag className="h-3.5 w-3.5 text-muted-foreground" /> Tags
            </label>
            <div className="flex items-center gap-2">
              <Input
                placeholder="Add a tag"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddTag())}
                className="bg-surface-sunken border-border flex-1"
              />
              <Button variant="outline" size="sm" onClick={handleAddTag} className="h-9">
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </div>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-1">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-md bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground"
                  >
                    {tag}
                    <button onClick={() => setTags(tags.filter((t) => t !== tag))}>
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
          </div>
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border bg-background px-6 py-4">
            <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
              {t("projects.page.cancel")}
            </Button>
            <Button onClick={() => void handleSubmit()} disabled={!title.trim() || isSubmitting}>
              <Plus className="h-4 w-4 mr-1" /> {t("projects.components.kanban.create_task", { defaultValue: "Create Task" })}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
