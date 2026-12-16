"use client";

import * as React from "react";
import { Check, CheckCheck, MessageSquare, Reply, Send, X } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toastError } from "@/lib/toast-error";
import { useCan } from "@/hooks/use-permission";
import {
  useCurrentUserId, useDMMessages, useGroupChannels, useGroupMessages, useMarkChannelRead, useMarkDMRead, useSendMessage,
  type ChatMessage,
} from "@/hooks/use-communication-data";

/* One conversation: its messages and the box to write in. The Communication page and the
   chat windows at the bottom of the screen both show it. */

export type ActiveChat =
  | { kind: "dm"; peerId: string; peerName: string; peerAvatar: string | null }
  | { kind: "channel"; groupId: string; groupName: string };

export const memberCount = (n: number) => `${n} ${n === 1 ? "member" : "members"}`;

const fmtTime = (iso: string) => {
  try { return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); }
  catch { return ""; }
};

export const fmtRelative = (iso?: string) => {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diff)) return "";
  if (diff < 60000) return "just now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

export function ChatThread({ chat, active, compact = false, draft, onDraftChange, focusKey }: {
  chat: ActiveChat;
  /** The viewer is looking at this conversation, so what arrives counts as read. */
  active: boolean;
  /** Tighter spacing, for the chat windows. */
  compact?: boolean;
  /** Keeps what was typed outside this component, so it survives the window closing. */
  draft?: string;
  onDraftChange?: (text: string) => void;
  /** Moves the cursor to the message box whenever it changes. */
  focusKey?: number;
}) {
  const currentUserId = useCurrentUserId();
  const canWrite = useCan("communication", "create");
  const dm = useDMMessages(chat.kind === "dm" ? chat.peerId : null);
  const group = useGroupMessages(chat.kind === "channel" ? chat.groupId : null);
  const { data: messages = [], isLoading, isError } = chat.kind === "dm" ? dm : group;
  const { data: channels = [] } = useGroupChannels();
  const channel = chat.kind === "channel" ? channels.find((c) => c.id === chat.groupId) : undefined;
  const adminsOnly = !!channel?.onlyAdminsCanPost && !channel.members?.some((m) => m.userId === currentUserId && m.role === "admin");
  const { mutate: sendMsg, isPending } = useSendMessage();
  const { mutate: markDMRead } = useMarkDMRead();
  const { mutate: markChannelRead } = useMarkChannelRead();

  const [typed, setTyped] = React.useState("");
  const input = draft ?? typed;
  const setInput = onDraftChange ?? setTyped;
  const [replyTo, setReplyTo] = React.useState<ChatMessage | null>(null);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);

  const last = messages.at(-1);
  React.useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [last?.id]);

  React.useEffect(() => {
    if (focusKey) inputRef.current?.focus();
  }, [focusKey]);

  const chatId = chat.kind === "dm" ? chat.peerId : chat.groupId;
  const lastIncoming = messages.findLast((m) => m.senderId !== currentUserId)?.id;
  React.useEffect(() => {
    if (!active || !lastIncoming) return;
    if (chat.kind === "dm") markDMRead(chatId);
    else markChannelRead(chatId);
  }, [active, lastIncoming, chat.kind, chatId, markDMRead, markChannelRead]);

  const handleSend = () => {
    const text = input.trim();
    if (!text || isPending) return;
    const content = replyTo ? quoted(replyTo, text) : text;
    sendMsg(
      chat.kind === "dm" ? { content, receiverId: chat.peerId } : { content, groupId: chat.groupId },
      { onSuccess: () => { setInput(""); setReplyTo(null); }, onError: toastError("Failed to send") },
    );
  };

  return (
    <>
      {/* Messages */}
      <div ref={scrollRef} className={cn("min-h-0 flex-1 overflow-y-auto scrollbar-thin p-3", !compact && "lg:p-4")}>
        <div className="mx-auto flex max-w-3xl flex-col gap-2">
          {isLoading && <LoadingSkeleton />}
          {isError && <p className="py-8 text-center text-[13px] text-muted-foreground">Couldn&apos;t load this conversation.</p>}
          {!isLoading && !isError && messages.length === 0 && (
            <div className="py-12 text-center">
              <MessageSquare className="mx-auto h-10 w-10 text-muted-foreground/30" />
              <p className="mt-2 text-[13px] text-muted-foreground">No messages yet. Start the conversation!</p>
            </div>
          )}
          {messages.map((msg, i) => {
            const isMe = msg.senderId === currentUserId;
            return (
              <MessageBubble
                key={msg.id}
                msg={msg}
                isMe={isMe}
                showAvatar={!isMe && messages[i - 1]?.senderId !== msg.senderId}
                compact={compact}
                onReply={canWrite && !adminsOnly ? () => { setReplyTo(msg); inputRef.current?.focus(); } : undefined}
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
      <div className={cn("shrink-0 border-t border-border bg-card p-2", !compact && "lg:p-3")}>
        {!canWrite || adminsOnly ? (
          <p className="py-1.5 text-center text-[12px] text-muted-foreground">
            {adminsOnly ? "Only admins can post here." : "You can read messages, but not send them."}
          </p>
        ) : (
          <div className="mx-auto flex max-w-3xl items-end gap-2">
            <div className="flex min-w-0 flex-1 items-end gap-2 rounded-2xl border border-border bg-muted/50 px-3 py-2 focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/10">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); handleSend(); }
                }}
                rows={1}
                aria-label="Message"
                placeholder="Type a message…"
                className="max-h-32 min-w-0 flex-1 resize-none bg-transparent text-[14px] text-foreground [field-sizing:content] placeholder:text-muted-foreground focus:outline-none"
              />
            </div>
            <Button size="icon-sm" className="mb-0.5 shrink-0" aria-label="Send message" onClick={handleSend} disabled={!input.trim() || isPending}>
              <Send className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>
    </>
  );
}

/** A reply carries what it answers, so everyone reading the chat can follow it. */
function quoted(msg: ChatMessage, text: string): string {
  const said = msg.content.split("\n").at(-1) ?? "";
  return `↪ ${msg.sender?.name ?? "Message"}: ${said.length > 80 ? `${said.slice(0, 80)}…` : said}\n${text}`;
}

function MessageBubble({ msg, isMe, showAvatar, compact, onReply }: {
  msg: ChatMessage; isMe: boolean; showAvatar: boolean; compact: boolean; onReply?: () => void;
}) {
  const senderName = msg.sender?.name ?? msg.senderId;

  return (
    <div className={cn("group flex items-end gap-2", isMe && "flex-row-reverse")}>
      {!(compact && isMe) && (
        <div className={cn("shrink-0", compact ? "w-6" : "w-8")}>
          {showAvatar && <Avatar name={senderName} src={msg.sender?.avatarUrl ?? undefined} size="xs" />}
        </div>
      )}

      <div className={cn(compact ? "max-w-[80%]" : "max-w-[75%] sm:max-w-[60%]", isMe ? "items-end" : "items-start")}>
        {showAvatar && <p className="mb-0.5 ml-1 text-[11px] font-medium text-muted-foreground">{senderName}</p>}

        <div className={cn(
          "rounded-2xl px-3 py-2 leading-relaxed",
          compact ? "text-[13px]" : "text-[14px]",
          isMe ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md border border-border bg-card text-foreground",
        )}>
          {msg.content && <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{msg.content}</p>}
        </div>

        <div className={cn("mt-0.5 flex items-center gap-2", isMe && "flex-row-reverse")}>
          <span className="text-[10px] text-muted-foreground">{fmtTime(msg.createdAt)}</span>
          {isMe && (
            <span className="text-muted-foreground">
              {msg.isRead ? <CheckCheck className="h-3 w-3 text-primary" /> : <Check className="h-3 w-3" />}
            </span>
          )}
          {onReply && (
            <button
              onClick={onReply}
              aria-label="Reply"
              className="rounded p-0.5 text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
            >
              <Reply className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function LoadingSkeleton() {
  return (
    <div className="flex items-center justify-center py-10">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
    </div>
  );
}
