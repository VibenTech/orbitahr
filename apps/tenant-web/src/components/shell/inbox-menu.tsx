"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MessageSquare, Search, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { OrbitaSheet, OrbitaSheetContent, OrbitaSheetTrigger } from "@/components/ui/orbita-sheet";
import { LoadingSkeleton, fmtRelative, type ActiveChat } from "@/features/communication/chat-thread";
import { useCurrentUserId, useTeammates } from "@/hooks/use-communication-data";
import { useCanChat, useInbox, type Conversation } from "@/hooks/use-inbox";
import { useCan } from "@/hooks/use-permission";
import { chatKey, useChatDockStore } from "@/lib/stores/chat-dock-store";

/** Chats in a side drawer, opened from the top bar. Choosing one opens it at the bottom of the screen. */
export function InboxMenu() {
  return useCanChat() ? <Inbox /> : null;
}

function Inbox() {
  const [open, setOpen] = React.useState(false);
  const openedChat = React.useRef(false);
  const { unread } = useInbox();
  const openChat = useChatDockStore((s) => s.open);

  return (
    <OrbitaSheet open={open} onOpenChange={setOpen}>
      <OrbitaSheetTrigger asChild>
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
      </OrbitaSheetTrigger>
      <OrbitaSheetContent
        // The cursor goes to the chat that was opened, not back to the button.
        onCloseAutoFocus={(e) => { if (openedChat.current) { e.preventDefault(); openedChat.current = false; } }}
      >
        <InboxDrawer
          onClose={() => setOpen(false)}
          onChoose={(chat) => { openedChat.current = true; setOpen(false); openChat(chat); }}
        />
      </OrbitaSheetContent>
    </OrbitaSheet>
  );
}

function InboxDrawer({ onClose, onChoose }: { onClose: () => void; onChoose: (chat: ActiveChat) => void }) {
  const router = useRouter();
  const [search, setSearch] = React.useState("");
  const canWrite = useCan("communication", "create");
  const { conversations, unread, isLoading } = useInbox();
  const teammates = useTeammates({ enabled: canWrite });

  const term = search.trim().toLowerCase();
  const matches = (...texts: (string | null | undefined)[]) => texts.some((text) => text?.toLowerCase().includes(term));
  const chats = term ? conversations.filter((c) => matches(c.name, c.last?.content)) : conversations;
  // Colleagues there is no chat with yet: found by searching, or offered when there are no chats at all.
  const chattedWith = new Set(conversations.map((c) => (c.chat.kind === "dm" ? c.chat.peerId : "")));
  const people = canWrite && !isLoading && (term || conversations.length === 0)
    ? (teammates.data ?? []).filter((t) => !chattedWith.has(t.id) && (!term || matches(t.name, t.email)))
    : [];
  const loading = isLoading || (teammates.isLoading && people.length === 0 && chats.length === 0);

  return (
    <>
      <div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-border pl-4 pr-14">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <MessageSquare className="h-4.5 w-4.5" />
        </div>
        <div>
          <p className="text-sm font-semibold">Messages</p>
          <p className="text-[11px] text-muted-foreground">{unread} unread</p>
        </div>
      </div>

      <div className="shrink-0 border-b border-border p-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search people and chats"
            placeholder="Search people and chats…"
            className="h-10 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin pb-2">
        {loading && <LoadingSkeleton />}
        {chats.length > 0 && term && <SectionLabel>Chats</SectionLabel>}
        {chats.map((c) => <ConversationRow key={chatKey(c.chat)} conversation={c} onChoose={() => onChoose(c.chat)} />)}
        {people.length > 0 && <SectionLabel>{term ? "People" : "Start a conversation"}</SectionLabel>}
        {people.map((t) => {
          const name = t.name ?? t.email;
          return (
            <button
              key={t.id}
              onClick={() => onChoose({ kind: "dm", peerId: t.id, peerName: name, peerAvatar: t.avatarUrl })}
              className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-muted/50"
            >
              <Avatar name={name} src={t.avatarUrl ?? undefined} size="md" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium text-foreground">{name}</span>
                <span className="block truncate text-[12px] text-muted-foreground">{t.email}</span>
              </span>
            </button>
          );
        })}
        {!loading && chats.length === 0 && people.length === 0 && (
          <div className="px-4 py-16 text-center">
            <MessageSquare className="mx-auto h-8 w-8 text-muted-foreground/40" />
            <p className="mt-2 text-[13px] text-muted-foreground">{term ? "No people or chats match your search" : "No conversations yet"}</p>
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-border p-3">
        <Button variant="outline" size="sm" className="w-full" onClick={() => { onClose(); router.push("/communication"); }}>
          View all
        </Button>
      </div>
    </>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="px-4 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{children}</p>;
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
