"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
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
  Circle,
  Flag,
  Plus,
  X,
  Calendar,
  Tag,
  User,
} from "lucide-react";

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
}

interface PriorityOption {
  id: string;
  label: string;
  color: string;
}

interface CreateTaskModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (payload: CreateTaskPayload) => void;
  statuses: StatusOption[];
  initialStatus?: string;
  isSubmitting?: boolean;
  priorityOptions?: PriorityOption[];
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
}: CreateTaskModalProps) {
  const defaultPriority = priorityOptions?.[0]?.id ?? "normal"
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState(initialStatus || statuses[0]?.id || "todo");
  const [priority, setPriority] = useState<string>(defaultPriority);
  const [dueDate, setDueDate] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [assigneeName, setAssigneeName] = useState("");

  const handleAddTag = () => {
    const trimmed = tagInput.trim();
    if (trimmed && !tags.includes(trimmed)) {
      setTags([...tags, trimmed]);
      setTagInput("");
    }
  };

  const handleSubmit = () => {
    if (!title.trim()) return;
    const apiPriority = priorityOptions?.length
      ? priority
      : toApiPriority(priority as "urgent" | "high" | "normal" | "low");
    onCreate({
      title: title.trim(),
      description: description.trim() || undefined,
      status: toApiStatus(status),
      priority: apiPriority,
      dueDate: dueDate || undefined,
      tags,
    });
    setTitle("");
    setDescription("");
    setStatus(statuses[0]?.id || "todo");
    setPriority(defaultPriority);
    setDueDate("");
    setTags([]);
    setTagInput("");
    setAssigneeName("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[520px] rounded-xl border border-border bg-surface-raised p-0 shadow-2xl">
        <DialogTitle className="sr-only">Add New Task</DialogTitle>

        <div className="border-b border-border px-6 py-4">
          <h2 className="text-lg font-bold text-foreground">Create Task</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Add a new task to your board</p>
        </div>

        <div className="space-y-4 px-6 py-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">Title *</label>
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
                <User className="h-3.5 w-3.5 text-muted-foreground" /> Assignee
              </label>
              <Input
                placeholder="Name"
                value={assigneeName}
                onChange={(e) => setAssigneeName(e.target.value)}
                className="bg-surface-sunken border-border"
              />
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

        <div className="flex items-center justify-end gap-2 border-t border-border px-6 py-4">
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!title.trim() || isSubmitting}>
            <Plus className="h-4 w-4 mr-1" /> Create Task
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
