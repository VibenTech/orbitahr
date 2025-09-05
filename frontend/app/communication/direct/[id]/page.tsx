"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useParams } from "next/navigation"
import { useUser } from "@/lib/stores/auth-store"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { sendMessage, getOrCreateDirectConversation, getMessages } from "@/lib/communication"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"

export default function DirectChatPage() {
  const params = useParams<{ id: string }>()
  const otherUserId = params.id
  const user = useUser()
  const [text, setText] = useState("")
  const [messages, setMessages] = useState(() => (otherUserId && user ? getMessages(getOrCreateDirectConversation(user.id, otherUserId).id) : []))
  const convoId = useMemo(() => (user ? getOrCreateDirectConversation(user.id, otherUserId).id : ""), [user, otherUserId])
  const endRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    setMessages(convoId ? getMessages(convoId) : [])
  }, [convoId])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  const onSend = () => {
    if (!user || !text.trim() || !convoId) return
    sendMessage(convoId, user.id, text.trim())
    setText("")
    setMessages(getMessages(convoId))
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
            <CardTitle>Direct chat with {otherUserId}</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-[50vh] overflow-y-auto space-y-2 border rounded-md p-3 bg-background">
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.senderId === user?.id ? "justify-end" : "justify-start"}`}>
                <div className={`px-3 py-2 rounded-md max-w-[75%] ${m.senderId === user?.id ? "bg-primary text-primary-foreground" : "bg-accent"}`}>
                  <div className="text-sm whitespace-pre-wrap break-words">{m.content}</div>
                  <div className="text-[10px] opacity-70 mt-1">{m.createdAt.slice(0, 19).replace("T", " ")}</div>
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>

          <div className="mt-3 flex gap-2">
            <Input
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


