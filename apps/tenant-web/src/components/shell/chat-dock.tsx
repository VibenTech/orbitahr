"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { Maximize2, Minus, Users, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ChatThread } from "@/features/communication/chat-thread";
import { useCanChat, useInbox, useNewMessages } from "@/hooks/use-inbox";
import { useAuthStore } from "@/lib/stores/auth-store";
import { chatKey, useChatDockStore, windowsThatFit, type DockedChat } from "@/lib/stores/chat-dock-store";

/**
 * Chat windows along the bottom of every page. One opens when the person picks a chat from the
 * inbox, or when a message arrives. The Communication page shows its own chats, so they stay away there.
 */
export function ChatDock() {
  return useCanChat() ? <Dock /> : null;
}

function Dock() {
  const onChatPage = usePathname().startsWith("/communication");
  const { docked, arrive, reset } = useChatDockStore();
  const { conversations } = useInbox();

  useNewMessages((c) => { if (!onChatPage) arrive(c.chat); });

  // Another workspace has other chats.
  const workspaceId = useAuthStore((s) => s.user?.workspaceId);
  React.useEffect(() => reset, [workspaceId, reset]);

  const [fits, setFits] = React.useState(1);
  React.useEffect(() => {
    const measure = () => setFits(windowsThatFit(window.innerWidth));
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  if (onChatPage || docked.length === 0) return null;
  const unread = new Map(conversations.map((c) => [chatKey(c.chat), c.unread]));

  return (
    <div className="pointer-events-none fixed bottom-0 right-4 z-40 flex flex-row-reverse items-end gap-3 max-sm:right-2">
      {docked.slice(-fits).map((d) => <ChatWindow key={d.key} docked={d} unread={unread.get(d.key) ?? 0} />)}
    </div>
  );
}

function ChatWindow({ docked: { key, chat, minimized }, unread }: { docked: DockedChat; unread: number }) {
  const router = useRouter();
  const { close, toggle, setActive, setDraft } = useChatDockStore();
  const active = useChatDockStore((s) => s.activeKey === key);
  const draft = useChatDockStore((s) => s.drafts[key] ?? "");
  const focusKey = useChatDockStore((s) => (s.focus?.key === key ? s.focus.n : undefined));
  const name = chat.kind === "dm" ? chat.peerName : `#${chat.groupName}`;
  const highlight = unread > 0 && !active;

  // Leaving the screen, for example for the Communication page, sends no blur event.
  React.useEffect(() => () => {
    if (useChatDockStore.getState().activeKey === key) setActive(null);
  }, [key, setActive]);

  const openPage = () => {
    router.push(chat.kind === "dm" ? `/communication/direct/${chat.peerId}` : `/communication/groups/${chat.groupId}`);
    close(key);
  };

  return (
    <section
      aria-label={`Chat with ${name}`}
      tabIndex={-1}
      onFocus={() => setActive(key)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setActive(null); }}
      onKeyDown={(e) => { if (e.key === "Escape") close(key); }}
      className={cn(
        "pointer-events-auto flex flex-col overflow-hidden rounded-t-xl border border-b-0 border-border bg-background shadow-premium-lg outline-none",
        minimized ? "w-60" : "h-[28rem] max-h-[calc(100dvh-5rem)] w-80 max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:h-[75dvh] max-sm:w-full",
      )}
    >
      <div className={cn("flex h-12 shrink-0 items-center gap-1 border-b border-border pl-3 pr-1.5 transition-colors", highlight ? "bg-primary text-primary-foreground" : "bg-card")}>
        <button
          onClick={() => toggle(key)}
          aria-expanded={!minimized}
          aria-label={minimized ? `Open chat with ${name}` : `Minimize chat with ${name}`}
          className="flex h-full min-w-0 flex-1 items-center gap-2 text-left outline-none focus-visible:underline"
        >
          {chat.kind === "dm" ? (
            <Avatar name={chat.peerName} src={chat.peerAvatar ?? undefined} size="xs" />
          ) : (
            <Users className="h-4 w-4 shrink-0" />
          )}
          <span className="truncate text-[13px] font-semibold">{name}</span>
          {highlight && (
            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary-foreground px-1.5 text-[10px] font-bold text-primary">{unread}</span>
          )}
        </button>
        {!minimized && (
          <>
            <HeaderButton label="Open in Communication" onClick={openPage}><Maximize2 className="h-3.5 w-3.5" /></HeaderButton>
            <HeaderButton label="Minimize chat" onClick={() => toggle(key)}><Minus className="h-4 w-4" /></HeaderButton>
          </>
        )}
        <HeaderButton label="Close chat" onClick={() => close(key)}><X className="h-4 w-4" /></HeaderButton>
      </div>
      {!minimized && (
        <ChatThread chat={chat} active={active} compact draft={draft} onDraftChange={(text) => setDraft(key, text)} focusKey={focusKey} />
      )}
    </section>
  );
}

function HeaderButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Button variant="ghost" size="icon-sm" className="h-7 w-7 shrink-0 text-current hover:bg-current/10 hover:text-current" title={label} aria-label={label} onClick={onClick}>
      {children}
    </Button>
  );
}
