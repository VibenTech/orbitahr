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
import { useEmployees } from "@/lib/hooks/use-employees"

export default function DirectChatPage() {
  const params = useParams<{ id: string }>()
  const otherUserId = params.id
  const user = useUser()
  const [text, setText] = useState("")
  const [messages, setMessages] = useState<any[]>([])
  const [title, setTitle] = useState(otherUserId)
  const [err, setErr] = useState<string | null>(null)
  const [isSending, setIsSending] = useState(false)
  const endRef = useRef<HTMLDivElement | null>(null)

  const { data: employees = [] } = useEmployees({ limit: 300 })
  const otherName = useMemo(() => {
    const e = employees.find((x: any) => x.id === otherUserId)
    if (e) return `${e.firstName || ""} ${e.lastName || ""}`.trim() || e.email
    return otherUserId
  }, [employees, otherUserId])

  const load = () => {
    if (!otherUserId) return
    setErr(null)
    void apiClient.getDirectMessages(otherUserId, 1, 200).then((r) => {
      if (r.success && Array.isArray(r.data)) {
        setMessages(r.data)
        void apiClient.markDirectThreadRead(otherUserId).catch(() => null)
      } else setErr(r.message || "Could not load messages")
    })
  }

  useEffect(() => {
    setTitle(otherName)
  }, [otherName])

  useEffect(() => {
    load()
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') load()
    }, 3000)
    return () => clearInterval(id)
  }, [otherUserId])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  const onSend = () => {
    if (!user || !text.trim() || !otherUserId || isSending) return
    setIsSending(true)
    void apiClient
      .sendCommunicationMessage({ content: text.trim(), receiverId: otherUserId })
      .then((r) => {
        if (r.success) {
          setText("")
          load()
        } else setErr(r.message || "Send failed")
      })
      .catch(() => setErr("Send failed"))
      .finally(() => setIsSending(false))
  }

  return (
    <div className="max-w-3xl mx-auto p-6">
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/communication">
                <ArrowLeft className="w-4 h-4 mr-1" /> Back
              </Link>
            </Button>
            <CardTitle>Chat with {title}</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          {err && <p className="text-destructive text-sm mb-2">{err}</p>}
          <div className="h-[50vh] overflow-y-auto space-y-2 border rounded-md p-3 bg-background">
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.senderId === user?.id ? "justify-end" : "justify-start"}`}>
                <div
                  className={`px-3 py-2 rounded-md max-w-[75%] ${
                    m.senderId === user?.id ? "bg-primary text-primary-foreground" : "bg-accent"
                  }`}
                >
                  <div className="text-sm whitespace-pre-wrap break-words">{m.content}</div>
                  <div className="text-[10px] opacity-70 mt-1">
                    {new Date(m.createdAt).toLocaleString()}
                    {m.isRead === false && m.receiverId === user?.id && (
                      <span className="ml-2 opacity-80">· unread</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>

          <div className="mt-3 flex gap-2">
            <Label htmlFor="direct-chat-message" className="sr-only">
              Message
            </Label>
            <Input
              id="direct-chat-message"
              placeholder="Type a message"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") onSend()
              }}
            />
            <Button onClick={onSend} disabled={isSending}>Send</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
