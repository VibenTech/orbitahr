"use client";

import * as React from "react";
import type { ActiveChat } from "@/features/communication/chat-thread";
import { useCan } from "@/hooks/use-permission";
import { useCurrentUserId, useDMThreads, useGroupChannels } from "@/hooks/use-communication-data";

export type Conversation = {
  chat: ActiveChat;
  name: string;
  avatarUrl?: string | null;
  last?: { id: string; content: string; createdAt: string; senderId: string; senderName?: string | null } | null;
  unread: number;
};

/** The workspace has messaging and this person's role may read it. */
export function useCanChat(): boolean {
  return useCan("communication", "view");
}

/** Direct messages and channels together, latest first. */
export function useInbox(): { conversations: Conversation[]; unread: number; isLoading: boolean; isReady: boolean } {
  const enabled = useCanChat();
  const threads = useDMThreads({ enabled });
  const channels = useGroupChannels({ enabled });

  return React.useMemo(() => {
    const conversations: Conversation[] = [
      ...(threads.data ?? []).map((t) => {
        const name = t.peer.name ?? "Unknown";
        return {
          chat: { kind: "dm" as const, peerId: t.peerId, peerName: name, peerAvatar: t.peer.avatarUrl },
          name, avatarUrl: t.peer.avatarUrl, last: t.lastMessage, unread: t.unreadCount,
        };
      }),
      ...(channels.data ?? []).map((c) => ({
        chat: { kind: "channel" as const, groupId: c.id, groupName: c.name },
        name: `#${c.name}`, last: c.lastMessage, unread: c.unreadCount ?? 0,
      })),
    ].sort((a, b) => (b.last?.createdAt ?? "").localeCompare(a.last?.createdAt ?? ""));
    return {
      conversations,
      unread: conversations.reduce((sum, c) => sum + c.unread, 0),
      isLoading: threads.isLoading || channels.isLoading,
      isReady: !!threads.data && !!channels.data,
    };
  }, [threads.data, threads.isLoading, channels.data, channels.isLoading]);
}

/** Calls back for each conversation a new message arrives in. What was already waiting on arrival doesn't count. */
export function useNewMessages(onMessage: (c: Conversation) => void): void {
  const me = useCurrentUserId();
  const { conversations, isReady } = useInbox();
  const seen = React.useRef<Map<string, { unread: number; last?: string }> | null>(null);
  const callback = React.useRef(onMessage);
  React.useEffect(() => { callback.current = onMessage; });

  React.useEffect(() => {
    if (!isReady) { seen.current = null; return; }
    const before = seen.current;
    seen.current = new Map(
      conversations.map((c) => [c.chat.kind === "dm" ? c.chat.peerId : c.chat.groupId, { unread: c.unread, last: c.last?.id }]),
    );
    if (!before) return;
    for (const c of conversations) {
      if (c.unread === 0) continue;
      const was = before.get(c.chat.kind === "dm" ? c.chat.peerId : c.chat.groupId);
      const newer = c.last && c.last.id !== was?.last && c.last.senderId !== me;
      if (newer || c.unread > (was?.unread ?? 0)) callback.current(c);
    }
  }, [conversations, isReady, me]);
}
