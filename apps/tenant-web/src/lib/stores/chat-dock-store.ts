"use client";

import { create } from "zustand";
import type { ActiveChat } from "@/features/communication/chat-thread";

/** The chat windows along the bottom of the screen. Presentation only: messages live in React Query. */
export type DockedChat = { key: string; chat: ActiveChat; minimized: boolean };

type ChatDockState = {
  /** First is furthest right; a new window joins on the left, so the others stay put. */
  docked: DockedChat[];
  /** Unsent text per chat, kept when its window closes. */
  drafts: Record<string, string>;
  /** The window the person is using now. */
  activeKey: string | null;
  /** Changes each time the person opens a window, which moves the cursor there. */
  focus: { key: string; n: number } | null;

  /** The person opened this chat. */
  open: (chat: ActiveChat) => void;
  /** A message arrived in this chat: show it without taking the cursor. */
  arrive: (chat: ActiveChat) => void;
  close: (key: string) => void;
  toggle: (key: string) => void;
  setActive: (key: string | null) => void;
  setDraft: (key: string, text: string) => void;
  reset: () => void;
};

const WINDOW = 332; // 320px wide plus the gap
const PHONE = 640;

/** How many windows fit across the screen; a phone shows one. */
export function windowsThatFit(width: number): number {
  return width < PHONE ? 1 : Math.max(1, Math.min(3, Math.floor((width - 32) / WINDOW)));
}

export const chatKey = (chat: ActiveChat) => (chat.kind === "dm" ? `dm:${chat.peerId}` : `channel:${chat.groupId}`);

/** Adds a window, letting go of the oldest one that isn't in use when there's no room. */
function withRoomFor(docked: DockedChat[], added: DockedChat, activeKey: string | null): DockedChat[] {
  const next = [...docked];
  while (next.length >= windowsThatFit(window.innerWidth)) {
    const idle = next.findIndex((d) => d.key !== activeKey);
    next.splice(Math.max(idle, 0), 1);
  }
  return [...next, added];
}

const EMPTY = { docked: [], drafts: {}, activeKey: null, focus: null };

export const useChatDockStore = create<ChatDockState>()((set) => ({
  ...EMPTY,

  open: (chat) =>
    set((s) => {
      const key = chatKey(chat);
      const focus = { key, n: (s.focus?.n ?? 0) + 1 };
      if (s.docked.some((d) => d.key === key)) {
        return { focus, docked: s.docked.map((d) => (d.key === key ? { ...d, minimized: false } : d)) };
      }
      return { focus, docked: withRoomFor(s.docked, { key, chat, minimized: false }, null) };
    }),

  arrive: (chat) =>
    set((s) => {
      const key = chatKey(chat);
      // Already there: an open window shows the message, a minimized one shows the count.
      if (s.docked.some((d) => d.key === key)) return s;
      const phone = window.innerWidth < PHONE;
      // On a phone an open window covers the page, so a message waits as a bar, and never replaces a chat in use.
      if (phone && s.docked.some((d) => !d.minimized)) return s;
      return { docked: withRoomFor(s.docked, { key, chat, minimized: phone }, s.activeKey) };
    }),

  close: (key) =>
    set((s) => ({
      docked: s.docked.filter((d) => d.key !== key),
      activeKey: s.activeKey === key ? null : s.activeKey,
      focus: s.focus?.key === key ? null : s.focus,
    })),

  toggle: (key) =>
    set((s) => {
      const opening = !!s.docked.find((d) => d.key === key)?.minimized;
      return {
        docked: s.docked.map((d) => (d.key === key ? { ...d, minimized: !opening } : d)),
        focus: opening ? { key, n: (s.focus?.n ?? 0) + 1 } : s.focus,
        activeKey: !opening && s.activeKey === key ? null : s.activeKey,
      };
    }),

  // The request to move the cursor is used up here, so a later message can't repeat it.
  setActive: (activeKey) => set({ activeKey, focus: null }),
  setDraft: (key, text) => set((s) => ({ drafts: { ...s.drafts, [key]: text } })),
  reset: () => set(EMPTY),
}));
