"use client";

import * as React from "react";
import { Avatar, AvatarGroup } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  OrbitaSheet, OrbitaSheetContent, OrbitaSheetHeader, OrbitaSheetBody, OrbitaSheetFooter,
} from "@/components/ui/orbita-sheet";
import { FormBuilder, type FieldDef } from "@/components/shared/form-field";
import {
  MessageSquare, Plus, Search, Send, Paperclip, ImageIcon, FileText, Smile,
  Phone, Video, MoreVertical, ArrowLeft, X, CheckCheck, Check, Download,
  Reply, Trash2, Edit2, Users, Megaphone, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useMessages, useEmployees, useChannels } from "@/hooks/use-entities";
import type { Message, User, Channel } from "@/types";

const EMPLOYEE_NAMES: Record<string, string> = {
  e1: "Alex Morgan", e2: "Sarah Chen", e3: "Marcus Reid", e4: "Priya Patel",
  e5: "Diego Torres", e6: "Aisha Khan", e7: "Tom Walsh", e8: "Elena Rossi",
  e9: "James Park", e10: "Nora Lindqvist", e11: "Omar Haddad", e12: "Lisa Chang",
};

const CURRENT_USER = "e1"; // Alex Morgan

type ChatType = "dm" | "channel";

type Conversation = {
  id: string;
  type: ChatType;
  name: string;
  avatar?: string;
  lastMessage: string;
  lastMessageTime: string;
  unread: number;
  online?: boolean;
  isDirectMessage?: boolean;
  members?: number;
};

export function CommunicationModule() {
  const { items: messages } = useMessages();
  const { items: employees } = useEmployees();
  const { items: channels } = useChannels();

  const [activeTab, setActiveTab] = React.useState<"dm" | "channels" | "announcements">("dm");
  const [selectedChat, setSelectedChat] = React.useState<Conversation | null>(null);
  const [search, setSearch] = React.useState("");
  const [newDmOpen, setNewDmOpen] = React.useState(false);

  // Build DM conversations from messages
  const dmConversations: Conversation[] = React.useMemo(() => {
    const convMap = new Map<string, Conversation>();
    messages.forEach((msg) => {
      if (!msg.receiverId || msg.senderId !== CURRENT_USER && msg.receiverId !== CURRENT_USER) return;
      const otherId = msg.senderId === CURRENT_USER ? msg.receiverId : msg.senderId;
      if (!convMap.has(otherId)) {
        convMap.set(otherId, {
          id: otherId,
          type: "dm" as ChatType,
          name: EMPLOYEE_NAMES[otherId] ?? otherId,
          lastMessage: msg.type === "file" ? `📎 ${msg.attachmentName}` : msg.type === "image" ? "🖼️ Image" : msg.content,
          lastMessageTime: "now",
          unread: msg.receiverId === CURRENT_USER && !msg.isRead ? 1 : 0,
          online: ["e2", "e5", "e4"].includes(otherId),
          isDirectMessage: true,
        });
      }
      const conv = convMap.get(otherId)!;
      // Update last message
      conv.lastMessage = msg.type === "file" ? `📎 ${msg.attachmentName}` : msg.type === "image" ? "🖼️ Image" : msg.content;
      conv.unread = msg.receiverId === CURRENT_USER && !msg.isRead ? conv.unread + 1 : conv.unread;
    });
    return Array.from(convMap.values());
  }, [messages]);

  // Build channel conversations
  const channelConversations: Conversation[] = React.useMemo(() => {
    return channels.map((ch) => ({
      id: ch.id,
      type: "channel" as ChatType,
      name: `#${ch.name}`,
      lastMessage: ch.lastMessage ?? "",
      lastMessageTime: "2h ago",
      unread: ch.unread ?? 0,
      members: ch.members ?? 0,
      isDirectMessage: false,
    }));
  }, [channels]);

  const filteredDms = search
    ? dmConversations.filter((c) => c.name.toLowerCase().includes(search.toLowerCase()))
    : dmConversations;
  const filteredChannels = search
    ? channelConversations.filter((c) => c.name.toLowerCase().includes(search.toLowerCase()))
    : channelConversations;

  const chatMessages = selectedChat
    ? messages.filter((m) => {
        if (selectedChat.type === "dm") {
          return (m.senderId === CURRENT_USER && m.receiverId === selectedChat.id) ||
                 (m.senderId === selectedChat.id && m.receiverId === CURRENT_USER);
        }
        return m.groupId === selectedChat.id;
      })
    : [];

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* ─── Chat List Sidebar ─── */}
      <div className={cn(
        "flex flex-col border-r border-border bg-card",
        selectedChat ? "hidden md:flex" : "flex",
        "w-full md:w-80 lg:w-96 shrink-0",
      )}>
        {/* Header */}
        <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-4">
          <MessageSquare className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold">Messages</span>
          <Button variant="ghost" size="icon-sm" className="ml-auto" onClick={() => setNewDmOpen(true)}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>

        {/* Tabs */}
        <div className="flex shrink-0 items-center gap-0.5 border-b border-border px-2 py-1.5">
          {([
            { id: "dm", label: "Direct", icon: MessageSquare },
            { id: "channels", label: "Channels", icon: Users },
            { id: "announcements", label: "Alerts", icon: Megaphone },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium transition-all",
                activeTab === tab.id ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <tab.icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="shrink-0 p-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search conversations…"
              className="h-9 w-full rounded-lg border border-border bg-card pl-8 pr-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        </div>

        {/* Conversation List */}
        <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
          {activeTab === "dm" && (
            <>
              {filteredDms.map((conv) => (
                <ConversationItem
                  key={conv.id}
                  conv={conv}
                  isSelected={selectedChat?.id === conv.id}
                  onClick={() => setSelectedChat(conv)}
                />
              ))}
              {filteredDms.length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <MessageSquare className="h-8 w-8 text-muted-foreground/40" />
                  <p className="mt-2 text-[13px] text-muted-foreground">No conversations yet</p>
                  <Button size="sm" variant="outline" className="mt-3" onClick={() => setNewDmOpen(true)}>
                    Start a DM
                  </Button>
                </div>
              )}
            </>
          )}
          {activeTab === "channels" && (
            <>
              {filteredChannels.map((conv) => (
                <ConversationItem
                  key={conv.id}
                  conv={conv}
                  isSelected={selectedChat?.id === conv.id}
                  onClick={() => setSelectedChat(conv)}
                />
              ))}
            </>
          )}
          {activeTab === "announcements" && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Megaphone className="h-8 w-8 text-muted-foreground/40" />
              <p className="mt-2 text-[13px] text-muted-foreground">No announcements</p>
            </div>
          )}
        </div>
      </div>

      {/* ─── Chat Conversation View ─── */}
      {selectedChat ? (
        <ChatConversation
          conversation={selectedChat}
          messages={chatMessages}
          onBack={() => setSelectedChat(null)}
        />
      ) : (
        <div className="hidden flex-1 items-center justify-center md:flex">
          <div className="text-center">
            <MessageSquare className="mx-auto h-12 w-12 text-muted-foreground/30" />
            <p className="mt-3 text-sm font-medium text-foreground">Select a conversation</p>
            <p className="text-[13px] text-muted-foreground">Choose a chat from the left to start messaging</p>
          </div>
        </div>
      )}

      {/* ─── New DM Sheet ─── */}
      {newDmOpen && (
        <NewDmSheet
          employees={employees}
          onClose={() => setNewDmOpen(false)}
          onSelectEmployee={(emp) => {
            setSelectedChat({
              id: emp.id,
              type: "dm",
              name: emp.name ?? `${emp.firstName} ${emp.lastName}`,
              lastMessage: "",
              lastMessageTime: "",
              unread: 0,
              online: emp.isActive,
              isDirectMessage: true,
            });
            setNewDmOpen(false);
          }}
        />
      )}
    </div>
  );
}

/* ─── Conversation List Item ─── */

function ConversationItem({ conv, isSelected, onClick }: { conv: Conversation; isSelected: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors",
        isSelected ? "bg-primary/5" : "hover:bg-muted/40",
      )}
    >
      {conv.type === "dm" ? (
        <Avatar name={conv.name} size="md" status={conv.online ? "online" : "offline"} />
      ) : (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
          {conv.type === "channel" ? <Users className="h-5 w-5" /> : <Megaphone className="h-5 w-5" />}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[13px] font-semibold text-foreground">{conv.name}</span>
          <span className="shrink-0 text-[11px] text-muted-foreground">{conv.lastMessageTime}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[12px] text-muted-foreground">{conv.lastMessage || "No messages yet"}</span>
          {conv.unread > 0 && (
            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">
              {conv.unread}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

/* ─── Chat Conversation View ─── */

function ChatConversation({ conversation, messages, onBack }: { conversation: Conversation; messages: Message[]; onBack: () => void }) {
  const [input, setInput] = React.useState("");
  const [replyTo, setReplyTo] = React.useState<Message | null>(null);
  const scrollRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = () => {
    if (!input.trim()) return;
    toast.success("Message sent");
    setInput("");
    setReplyTo(null);
  };

  const handleAttach = (type: "file" | "image") => {
    toast.success(type === "image" ? "Image attached" : "File attached");
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col bg-background">
      {/* Chat Header */}
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-card px-3 lg:px-4">
        <Button variant="ghost" size="icon-sm" className="md:hidden" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        {conversation.type === "dm" ? (
          <Avatar name={conversation.name} size="sm" status={conversation.online ? "online" : "offline"} />
        ) : (
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
            <Users className="h-4 w-4" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold text-foreground">{conversation.name}</p>
          <p className="text-[11px] text-muted-foreground">
            {conversation.type === "dm"
              ? conversation.online ? "Online" : "Offline"
              : `${conversation.members ?? 0} members`}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" className="hidden sm:inline-flex" onClick={() => toast("Voice call")}>
            <Phone className="h-4 w-4 text-muted-foreground" />
          </Button>
          <Button variant="ghost" size="icon-sm" className="hidden sm:inline-flex" onClick={() => toast("Video call")}>
            <Video className="h-4 w-4 text-muted-foreground" />
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={() => toast("More options")}>
            <MoreVertical className="h-4 w-4 text-muted-foreground" />
          </Button>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto scrollbar-thin p-3 lg:p-4">
        <div className="mx-auto flex max-w-3xl flex-col gap-2">
          {messages.length === 0 && (
            <div className="flex flex-1 items-center justify-center py-12 text-center">
              <div>
                <MessageSquare className="mx-auto h-10 w-10 text-muted-foreground/30" />
                <p className="mt-2 text-[13px] text-muted-foreground">No messages yet. Start the conversation!</p>
              </div>
            </div>
          )}
          {messages.map((msg, i) => {
            const isMe = msg.senderId === CURRENT_USER;
            const showAvatar = !isMe && (i === 0 || messages[i - 1].senderId !== msg.senderId);
            return (
              <MessageBubble
                key={msg.id}
                msg={msg}
                isMe={isMe}
                showAvatar={showAvatar}
                onReply={() => setReplyTo(msg)}
              />
            );
          })}
        </div>
      </div>

      {/* Reply Preview */}
      {replyTo && (
        <div className="flex items-center gap-2 border-t border-border bg-muted/30 px-3 py-2">
          <Reply className="h-3.5 w-3.5 text-muted-foreground" />
          <div className="min-w-0 flex-1 rounded-lg border-l-2 border-primary bg-card px-2 py-1">
            <p className="text-[11px] font-medium text-primary">{replyTo.senderName ?? EMPLOYEE_NAMES[replyTo.senderId] ?? "User"}</p>
            <p className="truncate text-[11px] text-muted-foreground">{replyTo.content || (replyTo.type === "file" ? replyTo.attachmentName : "Image")}</p>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={() => setReplyTo(null)}>
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}

      {/* Input Bar */}
      <div className="shrink-0 border-t border-border bg-card p-2 lg:p-3">
        <div className="mx-auto flex max-w-3xl items-end gap-2">
          <Button variant="ghost" size="icon-sm" className="shrink-0" onClick={() => handleAttach("file")}>
            <Paperclip className="h-4 w-4 text-muted-foreground" />
          </Button>
          <Button variant="ghost" size="icon-sm" className="shrink-0" onClick={() => handleAttach("image")}>
            <ImageIcon className="h-4 w-4 text-muted-foreground" />
          </Button>
          <div className="flex flex-1 items-end gap-2 rounded-2xl border border-border bg-muted/50 px-3 py-2 focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/10">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              rows={1}
              placeholder="Type a message…"
              className="max-h-32 flex-1 resize-none bg-transparent text-[14px] text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            <Button variant="ghost" size="icon-sm" className="shrink-0" onClick={() => toast("Emoji picker")}>
              <Smile className="h-4 w-4 text-muted-foreground" />
            </Button>
          </div>
          <Button size="icon-sm" className="shrink-0" onClick={handleSend} disabled={!input.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ─── Message Bubble ─── */

function MessageBubble({ msg, isMe, showAvatar, onReply }: { msg: Message; isMe: boolean; showAvatar: boolean; onReply: () => void }) {
  const senderName = msg.senderName ?? EMPLOYEE_NAMES[msg.senderId] ?? "User";

  if (msg.type === "system") {
    return (
      <div className="flex justify-center py-2">
        <span className="rounded-full bg-muted px-3 py-1 text-[11px] text-muted-foreground">{msg.content}</span>
      </div>
    );
  }

  return (
    <div className={cn("flex items-end gap-2 group", isMe && "flex-row-reverse")}>
      {/* Avatar */}
      <div className="w-8 shrink-0">
        {!isMe && showAvatar && <Avatar name={senderName} size="xs" />}
      </div>

      {/* Bubble */}
      <div className={cn("max-w-[75%] sm:max-w-[60%]", isMe ? "items-end" : "items-start")}>
        {!isMe && showAvatar && (
          <p className="mb-0.5 ml-1 text-[11px] font-medium text-muted-foreground">{senderName}</p>
        )}

        {/* Reply indicator */}
        {msg.replyTo && (
          <div className={cn("mb-1 rounded-lg border-l-2 px-2 py-1 text-[11px]", isMe ? "border-primary-foreground/30 bg-primary-foreground/10" : "border-primary bg-primary/5")}>
            <p className="font-medium">{msg.replyTo.senderName}</p>
            <p className="truncate text-muted-foreground">{msg.replyTo.content}</p>
          </div>
        )}

        <div
          className={cn(
            "rounded-2xl px-3 py-2 text-[14px] leading-relaxed",
            isMe ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md bg-card border border-border text-foreground",
          )}
        >
          {/* Text content */}
          {msg.content && <p>{msg.content}</p>}

          {/* Image attachment */}
          {msg.type === "image" && msg.attachmentName && (
            <div className="mt-1 overflow-hidden rounded-lg">
              <div className="flex h-40 items-center justify-center rounded-lg bg-muted">
                <ImageIcon className="h-8 w-8 text-muted-foreground/40" />
              </div>
              <p className="mt-1 text-[11px] opacity-70">{msg.attachmentName}</p>
            </div>
          )}

          {/* File attachment */}
          {msg.type === "file" && msg.attachmentName && (
            <div className={cn(
              "mt-1 flex items-center gap-2.5 rounded-lg p-2",
              isMe ? "bg-primary-foreground/10" : "bg-muted",
            )}>
              <div className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
                isMe ? "bg-primary-foreground/20" : "bg-card border border-border",
              )}>
                <FileText className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-medium">{msg.attachmentName}</p>
                <p className="text-[10px] opacity-60">{msg.attachmentSize}</p>
              </div>
              <button onClick={() => toast.success("Download started")} className="shrink-0 rounded-lg p-1.5 hover:bg-black/10">
                <Download className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Footer: time + reactions */}
        <div className={cn("mt-0.5 flex items-center gap-2", isMe && "flex-row-reverse")}>
          <span className="text-[10px] text-muted-foreground">
            {new Date(msg.createdAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
          </span>
          {isMe && (
            <span className="text-muted-foreground">
              {msg.isRead ? <CheckCheck className="h-3 w-3 text-primary" /> : <Check className="h-3 w-3" />}
            </span>
          )}
          {msg.reactions && msg.reactions.length > 0 && (
            <div className="flex items-center gap-1">
              {Object.entries(
                msg.reactions.reduce((acc, r) => {
                  acc[r.emoji] = (acc[r.emoji] ?? 0) + 1;
                  return acc;
                }, {} as Record<string, number>),
              ).map(([emoji, count]) => (
                <span key={emoji} className="flex items-center gap-0.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px]">
                  {emoji} {count}
                </span>
              ))}
            </div>
          )}
          {/* Action buttons on hover */}
          <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
            <button onClick={onReply} className="rounded p-0.5 text-muted-foreground hover:text-foreground">
              <Reply className="h-3 w-3" />
            </button>
            <button onClick={() => toast("React")} className="rounded p-0.5 text-muted-foreground hover:text-foreground">
              <Smile className="h-3 w-3" />
            </button>
            {isMe && (
              <>
                <button onClick={() => toast("Edit")} className="rounded p-0.5 text-muted-foreground hover:text-foreground">
                  <Edit2 className="h-3 w-3" />
                </button>
                <button onClick={() => toast.success("Message deleted")} className="rounded p-0.5 text-muted-foreground hover:text-destructive">
                  <Trash2 className="h-3 w-3" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── New DM Sheet ─── */

function NewDmSheet({ employees, onClose, onSelectEmployee }: { employees: User[]; onClose: () => void; onSelectEmployee: (emp: User) => void }) {
  const [search, setSearch] = React.useState("");

  const filteredEmployees = search
    ? employees.filter((e) => `${e.firstName} ${e.lastName}`.toLowerCase().includes(search.toLowerCase()) || e.email.toLowerCase().includes(search.toLowerCase()))
    : employees;

  return (
    <OrbitaSheet open onOpenChange={(v) => !v && onClose()}>
      <OrbitaSheetContent size="default" side="right">
        <OrbitaSheetHeader title="New Direct Message" description="Select a colleague to start chatting" icon={<Plus className="h-5 w-5" />} />
        <OrbitaSheetBody className="p-0">
          {/* Search */}
          <div className="border-b border-border p-4">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoFocus
                placeholder="Search by name or email…"
                className="h-9 w-full rounded-lg border border-border bg-card pl-8 pr-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>

          {/* Employee List */}
          <div className="overflow-y-auto scrollbar-thin">
            {filteredEmployees.map((emp) => (
              <button
                key={emp.id}
                onClick={() => onSelectEmployee(emp)}
                className="flex w-full items-center gap-3 p-3 text-left transition-colors hover:bg-muted/40"
              >
                <Avatar name={emp.name ?? `${emp.firstName} ${emp.lastName}`} size="md" status={emp.isActive ? "online" : "offline"} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium text-foreground">{emp.name ?? `${emp.firstName} ${emp.lastName}`}</p>
                  <p className="truncate text-[12px] text-muted-foreground">{emp.role ?? emp.email}</p>
                </div>
                <MessageSquare className="h-4 w-4 text-muted-foreground" />
              </button>
            ))}
            {filteredEmployees.length === 0 && (
              <div className="py-12 text-center text-[13px] text-muted-foreground">No employees found</div>
            )}
          </div>
        </OrbitaSheetBody>
      </OrbitaSheetContent>
    </OrbitaSheet>
  );
}
