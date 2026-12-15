"use client";

import * as React from "react";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  OrbitaSheet, OrbitaSheetContent, OrbitaSheetHeader, OrbitaSheetBody, OrbitaSheetFooter,
} from "@/components/ui/orbita-sheet";
import {
  MessageSquare, Plus, Search, Send, FileText,
  ArrowLeft, X, CheckCheck, Check, Download,
  Reply, Trash2, Edit2, Users, Megaphone, Bell, Pin, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { toastError } from "@/lib/toast-error";
import {
  useDMThreads, useDMMessages, useGroupChannels, useGroupMessages,
  useSendMessage, useMarkDMRead, useTeammates, useCreateChannel, useChannelMember,
  useAlerts, useCreateAlert, useDeleteAlert, useCurrentUserId,
  type DMThread, type GroupChannel, type ChatMessage, type Alert,
} from "@/hooks/use-communication-data";
import { useCan } from "@/hooks/use-permission";
import { Checkbox } from "@/components/ui/checkbox";

/* ─── Helpers ─── */

const fmtTime = (iso: string) => {
  try { return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); }
  catch { return ""; }
};

const fmtRelative = (iso: string) => {
  try {
    const diff = Date.now() - new Date(iso).getTime();
    if (diff < 60000) return "just now";
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h`;
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch { return ""; }
};

type ActiveChat =
  | { kind: "dm"; peerId: string; peerName: string; peerAvatar: string | null }
  | { kind: "channel"; groupId: string; groupName: string };

const memberCount = (n: number) => `${n} ${n === 1 ? "member" : "members"}`;

/* ─── Module ─── */

export function CommunicationModule({ open }: { open?: { kind: "dm" | "channel"; id: string } } = {}) {
  const [activeTab, setActiveTab] = React.useState<"dm" | "channels" | "alerts">(open?.kind === "channel" ? "channels" : "dm");
  const [activeChat, setActiveChat] = React.useState<ActiveChat | null>(null);
  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [newDmOpen, setNewDmOpen] = React.useState(false);
  const [newChannelOpen, setNewChannelOpen] = React.useState(false);
  const [newAlertOpen, setNewAlertOpen] = React.useState(false);

  const { data: dmThreads = [], isLoading: dmLoading } = useDMThreads();
  const { data: channels = [], isLoading: chLoading } = useGroupChannels();
  const { mutate: markRead } = useMarkDMRead();

  const filteredDms = React.useMemo(() => debouncedSearch
    ? dmThreads.filter((t) => (t.peer.name ?? "").toLowerCase().includes(debouncedSearch.toLowerCase()))
    : dmThreads, [dmThreads, debouncedSearch]);

  const filteredChannels = React.useMemo(() => debouncedSearch
    ? channels.filter((c) => c.name.toLowerCase().includes(debouncedSearch.toLowerCase()))
    : channels, [channels, debouncedSearch]);

  const openDm = (thread: DMThread) => {
    setActiveChat({ kind: "dm", peerId: thread.peerId, peerName: thread.peer.name ?? thread.peerId, peerAvatar: thread.peer.avatarUrl });
    if (thread.unreadCount > 0) markRead(thread.peerId);
  };

  const openChannel = (ch: GroupChannel) => {
    setActiveChat({ kind: "channel", groupId: ch.id, groupName: ch.name });
  };

  // Arriving from a notification: open that chat once its name is known.
  const { data: teammates = [] } = useTeammates();
  const opened = React.useRef(false);
  React.useEffect(() => {
    if (!open || opened.current) return;
    if (open.kind === "channel") {
      const ch = channels.find((c) => c.id === open.id);
      if (ch) { opened.current = true; openChannel(ch); }
      return;
    }
    const peer = teammates.find((t) => t.id === open.id);
    if (peer) {
      opened.current = true;
      setActiveChat({ kind: "dm", peerId: peer.id, peerName: peer.name ?? peer.email, peerAvatar: peer.avatarUrl });
      markRead(peer.id);
    }
  }, [open, channels, teammates, markRead]);

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* ─── Chat List Sidebar ─── */}
      <div className={cn(
        "flex flex-col border-r border-border bg-card",
        activeChat ? "hidden md:flex" : "flex",
        "w-full md:w-80 lg:w-96 shrink-0",
      )}>
        {/* Header */}
        <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-4">
          <MessageSquare className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold">Messages</span>
          <div className="ml-auto flex items-center gap-1">
            {activeTab === "dm" && (
              <Button variant="ghost" size="icon-sm" aria-label="Start a conversation" onClick={() => setNewDmOpen(true)}>
                <Plus className="h-4 w-4" />
              </Button>
            )}
            {activeTab === "channels" && (
              <Button variant="ghost" size="icon-sm" aria-label="New channel" onClick={() => setNewChannelOpen(true)}>
                <Plus className="h-4 w-4" />
              </Button>
            )}
            {activeTab === "alerts" && (
              <Button variant="ghost" size="icon-sm" aria-label="New alert" onClick={() => setNewAlertOpen(true)}>
                <Plus className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex shrink-0 items-center gap-0.5 border-b border-border px-2 py-1.5">
          {([
            { id: "dm", label: "Direct", icon: MessageSquare },
            { id: "channels", label: "Channels", icon: Users },
            { id: "alerts", label: "Alerts", icon: Megaphone },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              onClick={() => { setActiveTab(tab.id); setActiveChat(null); }}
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
        {activeTab !== "alerts" && (
          <div className="shrink-0 p-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={activeTab === "dm" ? "Search people…" : "Search channels…"}
                className="h-9 w-full rounded-lg border border-border bg-card pl-8 pr-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>
        )}

        {/* Lists */}
        <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
          {activeTab === "dm" && (
            <>
              {dmLoading && <LoadingSkeleton />}
              {!dmLoading && filteredDms.length === 0 && (
                <EmptyPane icon={MessageSquare} label={search.trim() ? "No conversation with that name" : "No conversations yet"} action={() => setNewDmOpen(true)} actionLabel="Start a DM" />
              )}
              {filteredDms.map((t) => (
                <button
                  key={t.peerId}
                  onClick={() => openDm(t)}
                  className={cn(
                    "flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors",
                    activeChat?.kind === "dm" && activeChat.peerId === t.peerId ? "bg-primary/5" : "hover:bg-muted/40",
                  )}
                >
                  <Avatar name={t.peer.name ?? "?"} src={t.peer.avatarUrl ?? undefined} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13px] font-semibold text-foreground">{t.peer.name ?? t.peerId}</span>
                      <span className="shrink-0 text-[11px] text-muted-foreground">{fmtRelative(t.lastMessage.createdAt)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[12px] text-muted-foreground">{t.lastMessage.content}</span>
                      {t.unreadCount > 0 && (
                        <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">
                          {t.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </>
          )}

          {activeTab === "channels" && (
            <>
              {chLoading && <LoadingSkeleton />}
              {!chLoading && filteredChannels.length === 0 && (
                <EmptyPane icon={Users} label="No channels yet" action={() => setNewChannelOpen(true)} actionLabel="Create channel" />
              )}
              {filteredChannels.map((ch) => (
                <button
                  key={ch.id}
                  onClick={() => openChannel(ch)}
                  className={cn(
                    "flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors",
                    activeChat?.kind === "channel" && activeChat.groupId === ch.id ? "bg-primary/5" : "hover:bg-muted/40",
                  )}
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
                    <Users className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-foreground">#{ch.name}</p>
                    <p className="text-[12px] text-muted-foreground">{memberCount(ch.members.length)}</p>
                  </div>
                </button>
              ))}
            </>
          )}

          {activeTab === "alerts" && <AlertsList onNew={() => setNewAlertOpen(true)} />}
        </div>
      </div>

      {/* ─── Chat View ─── */}
      {activeChat ? (
        <ChatView chat={activeChat} onBack={() => setActiveChat(null)} />
      ) : (
        <div className="hidden flex-1 items-center justify-center md:flex">
          <div className="text-center">
            <MessageSquare className="mx-auto h-12 w-12 text-muted-foreground/30" />
            <p className="mt-3 text-sm font-medium text-foreground">Select a conversation</p>
            <p className="text-[13px] text-muted-foreground">Choose a chat from the left to start messaging</p>
          </div>
        </div>
      )}

      {/* ─── Sheets ─── */}
      {newDmOpen && (
        <NewDmSheet
          onClose={() => setNewDmOpen(false)}
          onSelect={(peerId, name, avatarUrl) => {
            setActiveChat({ kind: "dm", peerId, peerName: name, peerAvatar: avatarUrl });
            setActiveTab("dm");
            setNewDmOpen(false);
          }}
        />
      )}
      {newChannelOpen && <NewChannelSheet onClose={() => setNewChannelOpen(false)} />}
      {newAlertOpen && <NewAlertSheet onClose={() => setNewAlertOpen(false)} />}
    </div>
  );
}

/* ─── Chat view (DM + Channel) ─── */

function ChatView({ chat, onBack }: { chat: ActiveChat; onBack: () => void }) {
  const currentUserId = useCurrentUserId();
  const { data: dmMessages = [], isLoading: dmLoading } = useDMMessages(chat.kind === "dm" ? chat.peerId : null);
  const { data: groupMessages = [], isLoading: gLoading } = useGroupMessages(chat.kind === "channel" ? chat.groupId : null);
  const { mutate: sendMsg, isPending } = useSendMessage();

  const messages: ChatMessage[] = chat.kind === "dm" ? dmMessages : groupMessages;
  const isLoading = chat.kind === "dm" ? dmLoading : gLoading;
  const [input, setInput] = React.useState("");
  const [replyTo, setReplyTo] = React.useState<ChatMessage | null>(null);
  const scrollRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages.length]);

  const handleSend = () => {
    const typed = input.trim();
    if (!typed) return;
    const text = replyTo ? quoted(replyTo, typed) : typed;
    sendMsg(
      chat.kind === "dm" ? { content: text, receiverId: chat.peerId } : { content: text, groupId: chat.groupId },
      { onSuccess: () => { setInput(""); setReplyTo(null); }, onError: toastError("Failed to send") },
    );
  };

  const title = chat.kind === "dm" ? chat.peerName : `#${chat.groupName}`;
  const { data: channels = [] } = useGroupChannels();
  const channel = chat.kind === "channel" ? channels.find((c) => c.id === chat.groupId) : undefined;
  const [membersOpen, setMembersOpen] = React.useState(false);

  return (
    <div className="flex min-w-0 flex-1 flex-col bg-background">
      {/* Header */}
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-card px-3 lg:px-4">
        <Button variant="ghost" size="icon-sm" aria-label="Back to conversations" className="md:hidden" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        {chat.kind === "dm" ? (
          <Avatar name={chat.peerName} src={chat.peerAvatar ?? undefined} size="sm" />
        ) : (
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
            <Users className="h-4 w-4" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold text-foreground">{title}</p>
          {channel && <p className="text-[11px] text-muted-foreground">{memberCount(channel.members.length)}</p>}
        </div>
        {channel && (
          <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => setMembersOpen(true)}>
            <Users className="h-4 w-4" /> Members
          </Button>
        )}
      </div>
      {channel && membersOpen && <ChannelMembersSheet channel={channel} onClose={() => setMembersOpen(false)} onLeft={onBack} />}

      {/* Messages */}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto scrollbar-thin p-3 lg:p-4">
        <div className="mx-auto flex max-w-3xl flex-col gap-2">
          {isLoading && <LoadingSkeleton />}
          {!isLoading && messages.length === 0 && (
            <div className="flex flex-1 items-center justify-center py-12 text-center">
              <div>
                <MessageSquare className="mx-auto h-10 w-10 text-muted-foreground/30" />
                <p className="mt-2 text-[13px] text-muted-foreground">No messages yet. Start the conversation!</p>
              </div>
            </div>
          )}
          {messages.map((msg, i) => {
            const isMe = msg.senderId === currentUserId;
            const showAvatar = !isMe && (i === 0 || messages[i - 1]?.senderId !== msg.senderId);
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

      {/* Reply preview */}
      {replyTo && (
        <div className="flex items-center gap-2 border-t border-border bg-muted/30 px-3 py-2">
          <Reply className="h-3.5 w-3.5 text-muted-foreground" />
          <div className="min-w-0 flex-1 rounded-lg border-l-2 border-primary bg-card px-2 py-1">
            <p className="text-[11px] font-medium text-primary">{replyTo.sender?.name ?? replyTo.senderId}</p>
            <p className="truncate text-[11px] text-muted-foreground">{replyTo.content}</p>
          </div>
          <Button variant="ghost" size="icon-sm" aria-label="Cancel reply" onClick={() => setReplyTo(null)}>
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}

      {/* Input */}
      <div className="shrink-0 border-t border-border bg-card p-2 lg:p-3">
        <div className="mx-auto flex max-w-3xl items-end gap-2">
          <div className="flex flex-1 items-end gap-2 rounded-2xl border border-border bg-muted/50 px-3 py-2 focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/10">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
              rows={1}
              placeholder="Type a message…"
              className="max-h-32 flex-1 resize-none bg-transparent text-[14px] text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
          </div>
          <Button size="icon-sm" className="shrink-0" aria-label="Send message" onClick={handleSend} disabled={!input.trim() || isPending}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

/** A reply carries what it answers, so everyone reading the chat can follow it. */
function quoted(msg: ChatMessage, text: string): string {
  const said = msg.content.split("\n").at(-1) ?? "";
  return `↪ ${msg.sender?.name ?? "Message"}: ${said.length > 80 ? `${said.slice(0, 80)}…` : said}\n${text}`;
}

/* ─── Message bubble ─── */

function MessageBubble({ msg, isMe, showAvatar, onReply }: { msg: ChatMessage; isMe: boolean; showAvatar: boolean; onReply: () => void }) {
  const senderName = msg.sender?.name ?? msg.senderId;

  return (
    <div className={cn("flex items-end gap-2 group", isMe && "flex-row-reverse")}>
      <div className="w-8 shrink-0">
        {!isMe && showAvatar && <Avatar name={senderName} src={msg.sender?.avatarUrl ?? undefined} size="xs" />}
      </div>

      <div className={cn("max-w-[75%] sm:max-w-[60%]", isMe ? "items-end" : "items-start")}>
        {!isMe && showAvatar && (
          <p className="mb-0.5 ml-1 text-[11px] font-medium text-muted-foreground">{senderName}</p>
        )}

        <div className={cn(
          "rounded-2xl px-3 py-2 text-[14px] leading-relaxed",
          isMe ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md border border-border bg-card text-foreground",
        )}>
          {msg.content && <p className="whitespace-pre-wrap break-words">{msg.content}</p>}
        </div>

        <div className={cn("mt-0.5 flex items-center gap-2", isMe && "flex-row-reverse")}>
          <span className="text-[10px] text-muted-foreground">{fmtTime(msg.createdAt)}</span>
          {isMe && (
            <span className="text-muted-foreground">
              {msg.isRead ? <CheckCheck className="h-3 w-3 text-primary" /> : <Check className="h-3 w-3" />}
            </span>
          )}

          {/* hover actions */}
          <div className="flex items-center gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
            <button onClick={onReply} aria-label="Reply" className="rounded p-0.5 text-muted-foreground hover:text-foreground">
              <Reply className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Alerts list ─── */

const ALERT_CATEGORY_VARIANT: Record<string, "info" | "warning" | "destructive" | "success" | "secondary"> = {
  news: "info",
  policy: "warning",
  event: "success",
  benefit: "secondary",
  alert: "destructive",
};

function AlertsList({ onNew }: { onNew: () => void }) {
  const { data: alerts = [], isLoading } = useAlerts();
  const { mutate: deleteAlert } = useDeleteAlert();
  const canDelete = useCan("communication", "delete");

  if (isLoading) return <LoadingSkeleton />;

  if (alerts.length === 0) {
    return <EmptyPane icon={Megaphone} label="No alerts yet" action={onNew} actionLabel="Create alert" />;
  }

  return (
    <div className="divide-y divide-border">
      {alerts.map((a) => (
        <div key={a.id} className="flex w-full items-start gap-3 px-3 py-3 text-left hover:bg-muted/40">
          <div className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
            a.pinToTop ? "bg-warning/10 text-warning" : "bg-primary/10 text-primary",
          )}>
            {a.pinToTop ? <Pin className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate text-[13px] font-semibold text-foreground">{a.title}</p>
              {a.pinToTop && <Badge variant="warning" size="sm" dot>Pinned</Badge>}
              <Badge variant={ALERT_CATEGORY_VARIANT[a.category] ?? "secondary"} size="sm">{a.category}</Badge>
            </div>
            <p className="mt-0.5 line-clamp-2 text-[12px] text-muted-foreground">{a.body}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">{fmtRelative(a.publishDate)}</p>
          </div>
          {canDelete && (
            <button
              className="mt-0.5 shrink-0 rounded p-1 text-muted-foreground hover:text-destructive"
              onClick={() => deleteAlert(a.id, { onSuccess: () => toast.success("Alert deleted"), onError: toastError() })}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

/* ─── New DM sheet ─── */

function NewDmSheet({ onClose, onSelect }: {
  onClose: () => void;
  onSelect: (peerId: string, name: string, avatarUrl: string | null) => void;
}) {
  const [search, setSearch] = React.useState("");
  const debouncedSearch = useDebouncedValue(search);
  const { data: teammates = [], isLoading } = useTeammates();

  const filtered = React.useMemo(() => debouncedSearch
    ? teammates.filter((t) => (t.name ?? "").toLowerCase().includes(debouncedSearch.toLowerCase()) || t.email.toLowerCase().includes(debouncedSearch.toLowerCase()))
    : teammates, [teammates, debouncedSearch]);

  return (
    <OrbitaSheet open onOpenChange={(v) => !v && onClose()}>
      <OrbitaSheetContent size="default" side="right">
        <OrbitaSheetHeader title="New Direct Message" description="Select a colleague to start chatting" icon={<Plus className="h-5 w-5" />} />
        <OrbitaSheetBody className="p-0">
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
          <div className="overflow-y-auto scrollbar-thin">
            {isLoading && <LoadingSkeleton />}
            {filtered.map((t) => (
              <button
                key={t.id}
                onClick={() => onSelect(t.id, t.name ?? t.email, t.avatarUrl)}
                className="flex w-full items-center gap-3 p-3 text-left transition-colors hover:bg-muted/40"
              >
                <Avatar name={t.name ?? t.email} src={t.avatarUrl ?? undefined} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium text-foreground">{t.name ?? t.email}</p>
                  <p className="truncate text-[12px] text-muted-foreground">{t.email}</p>
                </div>
                <MessageSquare className="h-4 w-4 text-muted-foreground" />
              </button>
            ))}
            {!isLoading && filtered.length === 0 && (
              <div className="py-12 text-center text-[13px] text-muted-foreground">No teammates found</div>
            )}
          </div>
        </OrbitaSheetBody>
      </OrbitaSheetContent>
    </OrbitaSheet>
  );
}

/* ─── New Channel sheet ─── */

function NewChannelSheet({ onClose }: { onClose: () => void }) {
  const { mutate: create, isPending } = useCreateChannel();
  const [name, setName] = React.useState("");
  const [desc, setDesc] = React.useState("");
  const [memberIds, setMemberIds] = React.useState<string[]>([]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    create({ name: name.trim(), description: desc.trim() || undefined, memberIds }, {
      onSuccess: () => { toast.success(`#${name} created`); onClose(); },
      onError: toastError("Failed to create channel"),
    });
  };

  return (
    <OrbitaSheet open onOpenChange={(v) => !v && onClose()}>
      <OrbitaSheetContent size="default" side="right">
        <OrbitaSheetHeader title="New Channel" description="Create a group chat channel" icon={<Users className="h-5 w-5" />} />
        <OrbitaSheetBody>
          <form onSubmit={handleSubmit} className="space-y-4 p-4">
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-foreground">Channel name *</label>
              <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. design-team"
                className="h-9 w-full rounded-lg border border-border bg-card px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-foreground">Description</label>
              <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} placeholder="What is this channel for?"
                className="w-full resize-none rounded-lg border border-border bg-card px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <div className="space-y-1.5">
              <p className="text-[13px] font-medium text-foreground">Members{memberIds.length > 0 && ` · ${memberIds.length} chosen`}</p>
              <PeoplePicker selected={memberIds} onToggle={(id) => setMemberIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))} />
            </div>
            <Button type="submit" className="w-full" disabled={isPending || !name.trim()}>
              {isPending ? "Creating…" : "Create channel"}
            </Button>
          </form>
        </OrbitaSheetBody>
      </OrbitaSheetContent>
    </OrbitaSheet>
  );
}

/* ─── Channel members ─── */

function PeoplePicker({ selected, onToggle, exclude = [], disabled }: {
  selected: string[];
  onToggle: (userId: string) => void;
  exclude?: string[];
  disabled?: boolean;
}) {
  const [search, setSearch] = React.useState("");
  const { data: teammates = [], isLoading } = useTeammates();
  const q = search.trim().toLowerCase();
  const shown = teammates.filter((t) => !exclude.includes(t.id) && (!q || `${t.name ?? ""} ${t.email}`.toLowerCase().includes(q)));

  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label="Search people"
        placeholder="Search by name or email…"
        className="h-9 w-full border-b border-border bg-card px-3 text-[13px] focus:outline-none"
      />
      <div className="max-h-64 overflow-y-auto scrollbar-thin">
        {isLoading && <LoadingSkeleton />}
        {shown.map((t) => (
          <label key={t.id} className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-muted/40">
            <Checkbox checked={selected.includes(t.id)} disabled={disabled} onCheckedChange={() => onToggle(t.id)} />
            <Avatar name={t.name ?? t.email} src={t.avatarUrl ?? undefined} size="xs" />
            <span className="min-w-0 flex-1 truncate text-[13px] text-foreground">{t.name ?? t.email}</span>
          </label>
        ))}
        {!isLoading && shown.length === 0 && <p className="py-6 text-center text-[13px] text-muted-foreground">No one to show</p>}
      </div>
    </div>
  );
}

function ChannelMembersSheet({ channel, onClose, onLeft }: { channel: GroupChannel; onClose: () => void; onLeft: () => void }) {
  const me = useCurrentUserId();
  const canEdit = useCan("communication", "edit");
  const { mutate: change, isPending } = useChannelMember(channel.id);
  // Department and project channels fill themselves from the team.
  const custom = channel.channelType === "CUSTOM";
  const isAdmin = canEdit && custom && channel.members.some((m) => m.userId === me && m.role === "admin");

  return (
    <OrbitaSheet open onOpenChange={(v) => !v && onClose()}>
      <OrbitaSheetContent size="default" side="right">
        <OrbitaSheetHeader title={`#${channel.name}`} description={channel.description || memberCount(channel.members.length)} icon={<Users className="h-5 w-5" />} />
        <OrbitaSheetBody>
          <div className="space-y-5 p-4">
            <div className="divide-y divide-border rounded-lg border border-border">
              {channel.members.map((m) => {
                const name = m.user?.name ?? "Unknown";
                return (
                  <div key={m.userId} className="flex items-center gap-3 px-3 py-2">
                    <Avatar name={name} src={m.user?.avatarUrl ?? undefined} size="xs" />
                    <span className="min-w-0 flex-1 truncate text-[13px] text-foreground">{name}{m.userId === me && " (you)"}</span>
                    {m.role === "admin" && <Badge variant="secondary" size="sm">Admin</Badge>}
                    {isAdmin && m.userId !== me && (
                      <Button
                        variant="ghost" size="icon-sm" aria-label={`Remove ${name}`} disabled={isPending}
                        onClick={() => change({ userId: m.userId, remove: true }, { onSuccess: () => toast.success(`${name} removed`), onError: toastError() })}
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
            {isAdmin && (
              <div className="space-y-1.5">
                <p className="text-[13px] font-medium text-foreground">Add people</p>
                <PeoplePicker
                  selected={[]}
                  disabled={isPending}
                  exclude={channel.members.map((m) => m.userId)}
                  onToggle={(userId) => change({ userId }, { onSuccess: () => toast.success("Added to the channel"), onError: toastError() })}
                />
              </div>
            )}
            {canEdit && custom && me && (
              <Button
                variant="outline" className="w-full" disabled={isPending}
                onClick={() => change({ userId: me, remove: true }, { onSuccess: () => { toast.success(`You left #${channel.name}`); onClose(); onLeft(); }, onError: toastError() })}
              >
                Leave channel
              </Button>
            )}
          </div>
        </OrbitaSheetBody>
      </OrbitaSheetContent>
    </OrbitaSheet>
  );
}

/* ─── New Alert sheet ─── */

function NewAlertSheet({ onClose }: { onClose: () => void }) {
  const { mutate: create, isPending } = useCreateAlert();
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const [category, setCategory] = React.useState("news");
  const [pinToTop, setPinToTop] = React.useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    create({ title: title.trim(), body: body.trim(), category, pinToTop }, {
      onSuccess: () => { toast.success("Alert sent"); onClose(); },
      onError: toastError("Failed to send alert"),
    });
  };

  return (
    <OrbitaSheet open onOpenChange={(v) => !v && onClose()}>
      <OrbitaSheetContent size="default" side="right">
        <OrbitaSheetHeader title="New Alert" description="Broadcast a message to your team" icon={<Megaphone className="h-5 w-5" />} />
        <OrbitaSheetBody>
          <form onSubmit={handleSubmit} className="space-y-4 p-4">
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-foreground">Title *</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Alert title"
                className="h-9 w-full rounded-lg border border-border bg-card px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-foreground">Message *</label>
              <textarea value={body} onChange={(e) => setBody(e.target.value)} required rows={4} placeholder="Write the alert message…"
                className="w-full resize-none rounded-lg border border-border bg-card px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-foreground">Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-card px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring">
                {["news", "policy", "event", "benefit", "alert"].map((c) => (
                  <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-[13px]">
              <input type="checkbox" checked={pinToTop} onChange={(e) => setPinToTop(e.target.checked)} className="h-4 w-4 rounded" />
              Pin to top
            </label>
            <Button type="submit" className="w-full" disabled={isPending || !title.trim() || !body.trim()}>
              {isPending ? "Sending…" : "Send alert"}
            </Button>
          </form>
        </OrbitaSheetBody>
      </OrbitaSheetContent>
    </OrbitaSheet>
  );
}

/* ─── Shared helpers ─── */

function EmptyPane({ icon: Icon, label, action, actionLabel }: { icon: LucideIcon; label: string; action?: () => void; actionLabel?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center px-4">
      <Icon className="h-8 w-8 text-muted-foreground/40" />
      <p className="mt-2 text-[13px] text-muted-foreground">{label}</p>
      {action && actionLabel && (
        <Button size="sm" variant="outline" className="mt-3" onClick={action}>{actionLabel}</Button>
      )}
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="flex items-center justify-center py-10">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
    </div>
  );
}
