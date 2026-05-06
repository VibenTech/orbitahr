"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CheckCircle2,
  Circle,
  Clock,
  AlertCircle,
  ChevronDown,
  MoreHorizontal,
  Paperclip,
  Link2,
  MessageSquare,
  ListTodo,
  Calendar,
  Tag,
  User,
  Flag,
  Eye,
  Share2,
  Maximize2,
  Plus,
  Send,
  AtSign,
  Smile,
  Bold,
  Italic,
  List,
  ChevronRight,
  Activity,
} from "lucide-react";

// --- Types ---
export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
  assignee?: string;
}

export interface Comment {
  id: string;
  author: string;
  avatar: string;
  text: string;
  time: string;
  reactions?: { emoji: string; count: number }[];
}

export interface TaskData {
  id: string;
  title: string;
  description: string;
  status: "todo" | "in-progress" | "review" | "done" | "closed";
  priority: "urgent" | "high" | "normal" | "low";
  assignees: { name: string; avatar: string }[];
  dueDate: string;
  tags: string[];
  subtasks: Subtask[];
  comments: Comment[];
  watchers: number;
  timeEstimate: string;
  timeSpent: string;
  createdAt: string;
  project: string;
  list: string;
}

// --- Status helpers ---
const statusConfig = {
  todo:          { label: "TO DO",       icon: Circle,       bgVar: "var(--status-todo)",        textColor: "#fff" },
  "in-progress": { label: "IN PROGRESS", icon: Clock,        bgVar: "var(--status-in-progress)", textColor: "#fff" },
  review:        { label: "IN REVIEW",   icon: Eye,          bgVar: "var(--status-review)",      textColor: "#000" },
  done:          { label: "DONE",        icon: CheckCircle2, bgVar: "var(--status-done)",        textColor: "#fff" },
  closed:        { label: "CLOSED",      icon: AlertCircle,  bgVar: "var(--status-closed)",      textColor: "#fff" },
};

const priorityConfig = {
  urgent: { label: "Urgent", flagVar: "var(--priority-urgent)" },
  high:   { label: "High",   flagVar: "var(--priority-high)"   },
  normal: { label: "Normal", flagVar: "var(--priority-normal)" },
  low:    { label: "Low",    flagVar: "var(--priority-low)"    },
};

// --- Subcomponents ---
function StatusBadge({ status }: { status: TaskData["status"] }) {
  const cfg = statusConfig[status];
  const Icon = cfg.icon;
  return (
    <button
      className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-bold tracking-wide transition-all hover:opacity-90"
      style={{ backgroundColor: cfg.bgVar, color: cfg.textColor }}
    >
      <Icon className="h-3.5 w-3.5" style={{ color: cfg.textColor }} />
      {cfg.label}
      <ChevronDown className="h-3 w-3 opacity-70" style={{ color: cfg.textColor }} />
    </button>
  );
}

function PriorityFlag({ priority }: { priority: TaskData["priority"] }) {
  const cfg = priorityConfig[priority];
  return (
    <button className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-raised px-2.5 py-1 text-xs font-medium text-foreground transition-all hover:bg-secondary">
      <Flag className="h-3.5 w-3.5" style={{ color: cfg.flagVar }} />
      {cfg.label}
      <ChevronDown className="h-3 w-3 opacity-50" />
    </button>
  );
}

function AvatarStack({ assignees }: { assignees: TaskData["assignees"] }) {
  return (
    <div className="flex items-center">
      <div className="flex -space-x-2">
        {assignees.map((a, i) => (
          <div
            key={i}
            className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-surface-raised bg-primary text-[10px] font-bold text-primary-foreground"
            title={a.name}
          >
            {a.name.split(" ").map(n => n[0]).join("")}
          </div>
        ))}
      </div>
      <button className="ml-1.5 flex h-7 w-7 items-center justify-center rounded-full border border-dashed border-muted-foreground/30 text-muted-foreground transition-colors hover:border-primary hover:text-primary">
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function SubtaskList({ subtasks }: { subtasks: Subtask[] }) {
  const done = subtasks.filter(s => s.completed).length;
  const pct = subtasks.length > 0 ? (done / subtasks.length) * 100 : 0;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
          <ListTodo className="h-4 w-4 text-muted-foreground" />
          Subtasks
          <span className="text-muted-foreground">({done}/{subtasks.length})</span>
        </div>
        <Button variant="ghost" size="sm" className="h-6 text-xs text-muted-foreground">
          <Plus className="h-3 w-3" /> Add
        </Button>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, backgroundColor: "var(--status-done)" }}
        />
      </div>
      <div className="space-y-0.5">
        {subtasks.map(st => (
          <div
            key={st.id}
            className="group flex items-center gap-2.5 rounded-md px-2 py-1.5 transition-colors hover:bg-secondary"
          >
            <button className="flex-shrink-0">
              {st.completed ? (
                <CheckCircle2 className="h-4 w-4 text-status-done" />
              ) : (
                <Circle className="h-4 w-4 text-muted-foreground/50 group-hover:text-muted-foreground" />
              )}
            </button>
            <span className={`flex-1 text-sm ${st.completed ? "text-muted-foreground line-through" : "text-foreground"}`}>
              {st.title}
            </span>
            {st.assignee && (
              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[9px] font-bold text-accent-foreground">
                {st.assignee[0]}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function CommentSection({ comments }: { comments: Comment[] }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
        <MessageSquare className="h-4 w-4 text-muted-foreground" />
        Activity
      </div>
      {/* Comment input */}
      <div className="rounded-lg border border-border bg-surface-raised p-3">
        <div className="text-sm text-muted-foreground/60">Write a comment...</div>
        <div className="mt-2 flex items-center justify-between">
          <div className="flex items-center gap-1">
            <button className="rounded p-1 text-muted-foreground/50 transition-colors hover:bg-secondary hover:text-muted-foreground"><Bold className="h-3.5 w-3.5" /></button>
            <button className="rounded p-1 text-muted-foreground/50 transition-colors hover:bg-secondary hover:text-muted-foreground"><Italic className="h-3.5 w-3.5" /></button>
            <button className="rounded p-1 text-muted-foreground/50 transition-colors hover:bg-secondary hover:text-muted-foreground"><List className="h-3.5 w-3.5" /></button>
            <button className="rounded p-1 text-muted-foreground/50 transition-colors hover:bg-secondary hover:text-muted-foreground"><AtSign className="h-3.5 w-3.5" /></button>
            <button className="rounded p-1 text-muted-foreground/50 transition-colors hover:bg-secondary hover:text-muted-foreground"><Smile className="h-3.5 w-3.5" /></button>
            <button className="rounded p-1 text-muted-foreground/50 transition-colors hover:bg-secondary hover:text-muted-foreground"><Paperclip className="h-3.5 w-3.5" /></button>
          </div>
          <Button size="sm" className="h-7 gap-1 rounded-md px-3 text-xs">
            <Send className="h-3 w-3" /> Comment
          </Button>
        </div>
      </div>
      {/* Comments */}
      <div className="space-y-4">
        {comments.map(c => (
          <div key={c.id} className="flex gap-3">
            <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
              {c.author.split(" ").map(n => n[0]).join("")}
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-foreground">{c.author}</span>
                <span className="text-xs text-muted-foreground">{c.time}</span>
              </div>
              <p className="mt-0.5 text-sm leading-relaxed text-foreground/80">{c.text}</p>
              {c.reactions && c.reactions.length > 0 && (
                <div className="mt-1.5 flex gap-1.5">
                  {c.reactions.map((r, i) => (
                    <button key={i} className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2 py-0.5 text-xs transition-colors hover:border-primary/30">
                      {r.emoji} <span className="text-muted-foreground">{r.count}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// --- Main Modal ---
interface TaskDetailModalProps {
  task: TaskData;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TaskDetailModal({ task, open, onOpenChange }: TaskDetailModalProps) {
  const [activeTab, setActiveTab] = useState<"subtasks" | "activity">("subtasks");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-task-detail-modal="true"
        className="flex max-h-[90vh] w-full max-w-[900px] flex-col gap-0 overflow-hidden rounded-xl border border-border bg-surface-raised p-0 shadow-2xl sm:flex-row"
      >
        <DialogTitle className="sr-only">{task.title}</DialogTitle>

        {/* Main content area */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {/* Top toolbar */}
          <div className="flex items-center gap-2 border-b border-border px-5 py-3">
            <StatusBadge status={task.status} />
            <div className="ml-auto flex items-center gap-1">
              <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground"><Share2 className="h-4 w-4" /></Button>
              <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground"><Maximize2 className="h-4 w-4" /></Button>
              <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground"><MoreHorizontal className="h-4 w-4" /></Button>
            </div>
          </div>

          {/* Breadcrumb */}
          <div className="flex items-center gap-1.5 px-5 pt-4 text-xs text-muted-foreground">
            <span className="hover:text-foreground cursor-pointer transition-colors">{task.project}</span>
            <ChevronRight className="h-3 w-3" />
            <span className="hover:text-foreground cursor-pointer transition-colors">{task.list}</span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-foreground font-medium">{task.id}</span>
          </div>

          {/* Title */}
          <div className="px-5 pt-3 pb-2">
            <h1 className="text-xl font-bold leading-tight text-foreground">{task.title}</h1>
          </div>

          {/* Tags */}
          <div className="flex flex-wrap items-center gap-1.5 px-5 pb-4">
            {task.tags.map(tag => (
              <Badge key={tag} variant="secondary" className="rounded-md px-2 py-0.5 text-[11px] font-medium">
                <Tag className="mr-1 h-3 w-3" />{tag}
              </Badge>
            ))}
            <button className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground">
              <Plus className="h-3 w-3" /> Add tag
            </button>
          </div>

          {/* Description */}
          <div className="border-t border-border px-5 py-4">
            <p className="text-sm leading-relaxed text-foreground/80">{task.description}</p>
          </div>

          {/* Tabs */}
          <div className="border-t border-border">
            <div className="flex gap-0 px-5">
              <button
                onClick={() => setActiveTab("subtasks")}
                className={`relative px-4 py-2.5 text-xs font-semibold transition-colors ${activeTab === "subtasks" ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
              >
                <span className="flex items-center gap-1.5">
                  <ListTodo className="h-3.5 w-3.5" /> Subtasks
                  <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px]">{task.subtasks.length}</span>
                </span>
                {activeTab === "subtasks" && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary rounded-full" />}
              </button>
              <button
                onClick={() => setActiveTab("activity")}
                className={`relative px-4 py-2.5 text-xs font-semibold transition-colors ${activeTab === "activity" ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
              >
                <span className="flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5" /> Activity
                  <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px]">{task.comments.length}</span>
                </span>
                {activeTab === "activity" && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary rounded-full" />}
              </button>
            </div>
          </div>

          {/* Tab content */}
          <div className="flex-1 overflow-y-auto px-5 py-4">
            {activeTab === "subtasks" ? (
              <SubtaskList subtasks={task.subtasks} />
            ) : (
              <CommentSection comments={task.comments} />
            )}
          </div>
        </div>

        {/* Right sidebar */}
        <div className="w-full border-t border-border bg-surface-sunken sm:w-[260px] sm:border-t-0 sm:border-l">
          <div className="space-y-4 p-4">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Details</h3>

            {/* Assignees */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <User className="h-3.5 w-3.5" /> Assignees
              </label>
              <AvatarStack assignees={task.assignees} />
            </div>

            {/* Priority */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Flag className="h-3.5 w-3.5" /> Priority
              </label>
              <PriorityFlag priority={task.priority} />
            </div>

            {/* Due date */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Calendar className="h-3.5 w-3.5" /> Due date
              </label>
              <button className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-raised px-2.5 py-1 text-xs font-medium text-foreground transition-all hover:bg-secondary">
                <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                {task.dueDate}
              </button>
            </div>

            {/* Time tracking */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5" /> Time tracking
              </label>
              <div className="rounded-md border border-border bg-surface-raised px-2.5 py-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Spent</span>
                  <span className="font-mono font-semibold text-foreground">{task.timeSpent}</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div className="h-full w-3/5 rounded-full" style={{ backgroundColor: "var(--status-in-progress)" }} />
                </div>
                <div className="mt-1 flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Estimate</span>
                  <span className="font-mono text-muted-foreground">{task.timeEstimate}</span>
                </div>
              </div>
            </div>

            {/* Watchers */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Eye className="h-3.5 w-3.5" /> Watchers
              </label>
              <span className="text-xs font-medium text-foreground">{task.watchers} people</span>
            </div>

            {/* Attachments */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Paperclip className="h-3.5 w-3.5" /> Attachments
              </label>
              <button className="flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-muted-foreground/30 bg-surface-raised px-3 py-2 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary">
                <Plus className="h-3.5 w-3.5" /> Add attachment
              </button>
            </div>

            {/* Dependencies */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Link2 className="h-3.5 w-3.5" /> Dependencies
              </label>
              <button className="flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-muted-foreground/30 bg-surface-raised px-3 py-2 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary">
                <Plus className="h-3.5 w-3.5" /> Add dependency
              </button>
            </div>

            <div className="border-t border-border pt-3">
              <p className="text-[10px] text-muted-foreground">
                Created {task.createdAt}
              </p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
