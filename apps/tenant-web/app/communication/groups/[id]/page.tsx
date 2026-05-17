"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useParams } from "next/navigation"
import { useUser } from "@/lib/stores/auth-store"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { apiClient } from "@/lib/api"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"

export default function GroupChatPage() {
  const params = useParams<{ id: string }>()
  const groupId = params.id
  const user = useUser()
  const [text, setText] = useState("")
  const [group, setGroup] = useState<any>(null)
  const [messages, setMessages] = useState<any[]>([])
  const [err, setErr] = useState<string | null>(null)
  const endRef = useRef<HTMLDivElement | null>(null)

  const title = useMemo(() => group?.name ?? groupId, [group, groupId])

  const loadGroup = () => {
    if (!groupId) return
    void apiClient.getCommunicationGroup(groupId).then((r) => {
      if (r.success && r.data) setGroup(r.data)
      else setErr(r.message || "Could not load channel")
    })
  }

  const loadMessages = (opts?: { skipMark?: boolean }) => {
    if (!groupId) return
    void apiClient.getGroupMessages(groupId, 1, 200).then((r) => {
      if (r.success && Array.isArray(r.data)) {
        setMessages(r.data)
        if (!opts?.skipMark) {
          void apiClient
            .markGroupChannelRead(groupId)
            .then(() =>
              apiClient.getGroupMessages(groupId, 1, 200).then((r2) => {
                if (r2.success && Array.isArray(r2.data)) setMessages(r2.data)
              }),
            )
            .catch(() => null)
        }
      } else if (!r.success) setErr(r.message || "Could not load messages")
    })
  }

  useEffect(() => {
    loadGroup()
    loadMessages()
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') loadMessages({ skipMark: true })
    }, 3000)
    return () => clearInterval(id)
  }, [groupId])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  const onSend = () => {
    if (!user || !text.trim() || !groupId) return
    void apiClient
      .sendCommunicationMessage({ content: text.trim(), groupId })
      .then((r) => {
        if (r.success) {
          setText("")
          loadMessages({ skipMark: true })
        } else setErr(r.message || "Send failed")
      })
      .catch(() => setErr("Send failed"))
  }

  const channelHint =
    group?.channelType === "DEPARTMENT"
      ? "Department channel"
      : group?.channelType === "PROJECT"
        ? "Project channel"
        : "Group"

  return (
    <div className="max-w-4xl mx-auto p-6">
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/communication">
                <ArrowLeft className="w-4 h-4 mr-1" /> Back
              </Link>
            </Button>
            <div>
              <CardTitle>{title}</CardTitle>
              <p className="text-xs text-muted-foreground mt-1 capitalize">
                {channelHint}
                {group?.department?.name ? ` · ${group.department.name}` : ""}
                {group?.project?.name ? ` · ${group.project.name}` : ""}
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {err && <p className="text-destructive text-sm mb-2">{err}</p>}
          <div className="h-[55vh] overflow-y-auto space-y-2 border rounded-md p-3 bg-background">
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.senderId === user?.id ? "justify-end" : "justify-start"}`}>
                <div
                  className={`px-3 py-2 rounded-md max-w-[75%] ${
                    m.senderId === user?.id ? "bg-primary text-primary-foreground" : "bg-accent"
                  }`}
                >
                  <div className="text-xs opacity-80 mb-0.5">
                    {m.sender?.firstName} {m.sender?.lastName}
                  </div>
                  <div className="text-sm whitespace-pre-wrap break-words">{m.content}</div>
                  <div className="text-[10px] opacity-70 mt-1">
                    {new Date(m.createdAt).toLocaleString()}
                  </div>
                  {m.readReceipts?.length > 0 && m.senderId === user?.id && (
                    <div className="text-[10px] opacity-60 mt-1">
                      Read by {m.readReceipts.length} member(s)
                    </div>
                  )}
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>

          <div className="mt-3 flex gap-2">
            <Label htmlFor="group-chat-message" className="sr-only">
              Message
            </Label>
            <Input
              id="group-chat-message"
              placeholder="Type a message"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") onSend()
              }}
            />
            <Button onClick={onSend}>Send</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
