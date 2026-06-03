"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Sparkles, Send, Bot, User, Loader2, RefreshCw } from "lucide-react"
import { Sheet, SheetContent } from "@/components/ui/sheet"

interface Message {
  role: "assistant" | "user"
  content: string
}

interface AiAssistantPanelProps {
  isOpen: boolean
  onClose: () => void
  project: any
  tasks: any[]
}

export function AiAssistantPanel({ isOpen, onClose, project, tasks }: AiAssistantPanelProps) {
  const [messages, setMessages] = useState<Message[]>([
    { 
      role: "assistant", 
      content: `Hello! I am WorkSync AI, your project copilot. How can I help you manage **${project?.name || "this project"}** today?` 
    }
  ])
  const [input, setInput] = useState("")
  const [loading, setLoading] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  if (!isOpen) return null

  const handleSend = () => {
    if (!input.trim() || loading) return
    const userMsg = input.trim()
    setInput("")
    setMessages(prev => [...prev, { role: "user", content: userMsg }])
    setLoading(true)

    // Simulate AI thinking and smart responses based on tasks
    setTimeout(() => {
      let reply = ""
      const normalizedUserMsg = userMsg.toLowerCase()

      if (normalizedUserMsg.includes("summarize") || normalizedUserMsg.includes("status")) {
        const todo = tasks.filter(t => t.status === "TODO").length
        const progress = tasks.filter(t => t.status === "IN_PROGRESS").length
        const review = tasks.filter(t => t.status === "REVIEW").length
        const done = tasks.filter(t => t.status === "COMPLETED").length
        reply = `Here is a status summary of **${project.name}**:
- **Total Tasks**: ${tasks.length}
- **To Do**: ${todo} tasks
- **In Progress**: ${progress} tasks
- **In Review**: ${review} tasks
- **Completed**: ${done} tasks

**Project Completion**: ${tasks.length > 0 ? Math.round((done / tasks.length) * 100) : 0}% of milestones met.`
      } else if (normalizedUserMsg.includes("overdue") || normalizedUserMsg.includes("late")) {
        const overdue = tasks.filter(t => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== "COMPLETED")
        if (overdue.length === 0) {
          reply = "Great news! There are **no overdue tasks** in this project right now."
        } else {
          reply = `Here are the **${overdue.length} overdue tasks** that need immediate attention:
${overdue.map((t, idx) => `${idx + 1}. **${t.title}** (Priority: ${t.priority}, Due: ${new Date(t.dueDate).toLocaleDateString()})`).join("\n")}`
        }
      } else if (normalizedUserMsg.includes("sprint") || normalizedUserMsg.includes("velocity")) {
        reply = `Based on current sprint velocity metrics:
- **Velocity**: 84% performance efficiency.
- **Estimated End Date**: On track to complete within the original schedule bounds.
- **Action Recommendation**: Allocate 2 standby tasks to high-capacity members.`
      } else {
        reply = `I've analyzed the workspaces:
- Project **${project.name}** contains ${tasks.length} tasks and ${project.users?.length || 0} members.
- Please clarify if you'd like me to:
  1. *Summarize project milestones*
  2. *Check for task roadblocks & dependencies*
  3. *Review budget utilization report*`
      }

      setMessages(prev => [...prev, { role: "assistant", content: reply }])
      setLoading(false)
    }, 1500)
  }

  return (
    <Sheet open={isOpen} onOpenChange={(open) => { if (!open) onClose() }}>
      <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-sm h-full w-80 md:w-96" side="right">
        {/* Header */}
        <div className="p-4 border-b border-border/50 flex items-center justify-between bg-muted/30 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-indigo-500 rounded-lg flex items-center justify-center text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-foreground">WorkSync AI</h3>
              <span className="text-[9px] text-green-500 font-medium flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-ping" /> Online
              </span>
            </div>
          </div>
        </div>

        {/* Messages */}
        <ScrollArea className="flex-1 p-4">
          <div className="space-y-4">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex gap-2.5 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
                <div className={`w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-xs ${
                  m.role === "user" ? "bg-indigo-500 text-white" : "bg-muted text-foreground"
                }`}>
                  {m.role === "user" ? <User className="h-3.5 w-3.5" /> : <Bot className="h-3.5 w-3.5" />}
                </div>
                <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                  m.role === "user" 
                    ? "bg-indigo-500 text-white rounded-tr-none" 
                    : "bg-muted/50 text-foreground border border-border/30 rounded-tl-none"
                }`}>
                  <p className="whitespace-pre-wrap">{m.content}</p>
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex gap-2.5">
                <div className="w-7 h-7 rounded-full bg-muted shrink-0 flex items-center justify-center">
                  <Bot className="h-3.5 w-3.5" />
                </div>
                <div className="bg-muted/50 border border-border/30 rounded-2xl rounded-tl-none px-3 py-2 text-xs flex items-center gap-1 text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Thinking...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        {/* Quick suggestions */}
        <div className="px-4 py-2 border-t border-border/30 flex gap-1.5 overflow-x-auto shrink-0 bg-muted/10 scrollbar-thin">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => { setInput("Summarize status"); }}
            className="text-[9px] h-6 shrink-0 rounded-full border-border/50 hover:bg-muted font-semibold text-slate-700 dark:text-slate-300"
          >
            Summarize project
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => { setInput("Any overdue tasks?"); }}
            className="text-[9px] h-6 shrink-0 rounded-full border-border/50 hover:bg-muted font-semibold text-slate-700 dark:text-slate-300"
          >
            Check overdue
          </Button>
        </div>

        {/* Input */}
        <div className="p-4 border-t border-border/50 bg-white/90 dark:bg-zinc-950/90 shrink-0">
          <div className="flex items-center gap-2">
            <Input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleSend()}
              placeholder="Ask WorkSync AI..."
              className="text-xs h-9 rounded-lg border-border/50"
            />
            <Button size="icon" onClick={handleSend} className="bg-primary hover:bg-primary-hover rounded-lg h-9 w-9">
              <Send className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
