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
  Clock,
  Eye,
  CheckCircle2,
  AlertCircle,
  Flag,
  Plus,
  X,
  Calendar,
  Tag,
  User,
} from "lucide-react";
import type { TaskData } from "./TaskDetailModal";

interface StatusOption {
  id: string;
  label: string;
  color: string;
}

interface AddTaskModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (task: TaskData) => void;
  statuses: StatusOption[];
}

const defaultStatuses = ["todo", "in-progress", "review", "done", "closed"];

const statusIcons: Record<string, React.ReactNode> = {
  todo: <Circle className="h-4 w-4" />,
  "in-progress": <Clock className="h-4 w-4" />,
  review: <Eye className="h-4 w-4" />,
  done: <CheckCircle2 className="h-4 w-4" />,
  closed: <AlertCircle className="h-4 w-4" />,
};

export function AddTaskModal({ open, onOpenChange, onAdd, statuses }: AddTaskModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState(statuses[0]?.id || "todo");
  const [priority, setPriority] = useState<TaskData["priority"]>("normal");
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
    const id = `PROJ-${Math.floor(Math.random() * 900) + 100}`;
    const mappedStatus = (defaultStatuses.includes(status) ? status : "todo") as TaskData["status"];
    const task: TaskData = {
      id,
      title: title.trim(),
      description: description.trim(),
      status: mappedStatus,
      priority,
      assignees: assigneeName.trim()
        ? [{ name: assigneeName.trim(), avatar: "" }]
        : [],
      dueDate: dueDate || "No date",
      tags,
      subtasks: [],
      comments: [],
      watchers: 0,
      timeEstimate: "0h",
      timeSpent: "0h",
      createdAt: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
      project: "Product",
      list: "Sprint 12",
    };
    onAdd(task);
    // Reset
    setTitle("");
    setDescription("");
    setStatus(statuses[0]?.id || "todo");
    setPriority("normal");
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

        {/* Header */}
        <div className="border-b border-border px-6 py-4">
          <h2 className="text-lg font-bold text-foreground">Create Task</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Add a new task to your board</p>
        </div>

        {/* Body */}
        <div className="space-y-4 px-6 py-4">
          {/* Title */}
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

          {/* Description */}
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

          {/* Status + Priority row */}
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
              <Select value={priority} onValueChange={(v) => setPriority(v as TaskData["priority"])}>
                <SelectTrigger className="bg-surface-sunken border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="urgent">🔴 Urgent</SelectItem>
                  <SelectItem value="high">🟠 High</SelectItem>
                  <SelectItem value="normal">🔵 Normal</SelectItem>
                  <SelectItem value="low">⚪ Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Due date + Assignee */}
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

          {/* Tags */}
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

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-border px-6 py-4">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!title.trim()}>
            <Plus className="h-4 w-4 mr-1" /> Create Task
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
