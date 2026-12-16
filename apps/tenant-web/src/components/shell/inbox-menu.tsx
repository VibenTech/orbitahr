"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MessageSquare, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { LoadingSkeleton, fmtRelative } from "@/features/communication/chat-thread";
import { useCurrentUserId } from "@/hooks/use-communication-data";
import { useCanChat, useInbox, type Conversation } from "@/hooks/use-inbox";
import { chatKey, useChatDockStore } from "@/lib/stores/chat-dock-store";

const SHOWN = 8;

/** Recent chats in the top bar. Choosing one opens it at the bottom of the screen. */
export function InboxMenu() {
  return useCanChat() ? <Inbox /> : null;
}

function Inbox() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const openedChat = React.useRef(false);
  const { conversations, unread, isLoading } = useInbox();
  const openChat = useChatDockStore((s) => s.open);

  const goToPage = () => { setOpen(false); router.push("/communication"); };
  const choose = (c: Conversation) => {
    openedChat.current = true;
    setOpen(false);
    openChat(c.chat);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="icon-sm"
          className="relative"
          title="Messages"
          aria-label={unread > 0 ? `Messages, ${unread} unread` : "Messages"}
        >
          <MessageSquare className="h-4 w-4" />
          {unread > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-none text-primary-foreground">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        collisionPadding={12}
        className="w-[calc(100vw-1.5rem)] overflow-hidden rounded-xl p-0 sm:w-96"
        // The cursor goes to the chat that was opened, not back to this button.
        onCloseAutoFocus={(e) => { if (openedChat.current) { e.preventDefault(); openedChat.current = false; } }}
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="text-sm font-semibold">Messages</p>
          {unread > 0 && <p className="text-[12px] text-muted-foreground">{unread} unread</p>}
        </div>
        <div className="max-h-[min(26rem,60vh)] overflow-y-auto scrollbar-thin">
          {isLoading && <LoadingSkeleton />}
          {!isLoading && conversations.length === 0 && (
            <div className="px-4 py-10 text-center">
              <MessageSquare className="mx-auto h-8 w-8 text-muted-foreground/40" />
              <p className="mt-2 text-[13px] text-muted-foreground">No conversations yet</p>
            </div>
          )}
          {conversations.slice(0, SHOWN).map((c) => <ConversationRow key={chatKey(c.chat)} conversation={c} onChoose={() => choose(c)} />)}
        </div>
        <div className="border-t border-border p-2">
          <Button variant="ghost" size="sm" className="w-full" onClick={goToPage}>View all</Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function ConversationRow({ conversation: c, onChoose }: { conversation: Conversation; onChoose: () => void }) {
  const me = useCurrentUserId();
  const from = !c.last ? "" : c.last.senderId === me ? "You: " : c.chat.kind === "channel" && c.last.senderName ? `${c.last.senderName.split(" ")[0]}: ` : "";
  return (
    <button onClick={onChoose} className={cn("flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-muted/50", c.unread > 0 && "bg-primary/[0.04]")}>
      {c.chat.kind === "dm" ? (
        <Avatar name={c.name} src={c.avatarUrl ?? undefined} size="md" />
      ) : (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-muted-foreground"><Users className="h-5 w-5" /></span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className={cn("truncate text-[13px] text-foreground", c.unread > 0 ? "font-semibold" : "font-medium")}>{c.name}</span>
          <span className="shrink-0 text-[11px] text-muted-foreground">{fmtRelative(c.last?.createdAt)}</span>
        </span>
        <span className="flex items-center justify-between gap-2">
          <span className={cn("truncate text-[12px]", c.unread > 0 ? "font-medium text-foreground" : "text-muted-foreground")}>
            {c.last ? `${from}${c.last.content}` : "No messages yet"}
          </span>
          {c.unread > 0 && (
            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">{c.unread}</span>
          )}
        </span>
      </span>
    </button>
  );
}
