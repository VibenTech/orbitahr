// Communication types, mock data, and helpers for WorkSyncPro
// Supports direct messages and role-guarded group chats

import { type User } from "@/lib/auth"
import { toUserRole } from "@/lib/role-utils"

export type ConversationType = "direct" | "group"

export interface Message {
  id: string
  conversationId: string
  senderId: string
  content: string
  createdAt: string
}

export interface DirectConversation {
  id: string
  type: "direct"
  participantIds: [string, string]
  lastMessageAt?: string
}

export interface GroupConversation {
  id: string
  type: "group"
  name: string
  createdBy: string
  memberIds: string[]
  lastMessageAt?: string
}

export type Conversation = DirectConversation | GroupConversation

const STORAGE_KEY = "worksyncpro_communication_state_v1"

interface CommunicationState {
  conversations: Conversation[]
  messages: Message[]
}

function nowIso(): string {
  return new Date().toISOString()
}

function loadState(): CommunicationState {
  if (typeof window === "undefined") {
    return { conversations: [], messages: [] }
  }
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return { conversations: [], messages: [] }
  try {
    const parsed = JSON.parse(raw) as CommunicationState
    return parsed
  } catch {
    return { conversations: [], messages: [] }
  }
}

function saveState(state: CommunicationState) {
  if (typeof window === "undefined") return
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

function ensureSeeded() {
  const state = loadState()
  if (state.conversations.length === 0) {
    const seeded: CommunicationState = {
      conversations: [
        {
          id: "dm-1-4",
          type: "direct",
          participantIds: ["1", "4"],
          lastMessageAt: nowIso(),
        },
        {
          id: "grp-engineering",
          type: "group",
          name: "Engineering",
          createdBy: "5",
          memberIds: ["5", "4", "2"],
          lastMessageAt: nowIso(),
        },
      ],
      messages: [
        {
          id: "m1",
          conversationId: "dm-1-4",
          senderId: "1",
          content: "Hey Mike, can you review the deployment plan?",
          createdAt: nowIso(),
        },
        {
          id: "m2",
          conversationId: "grp-engineering",
          senderId: "5",
          content: "Standup in 10 minutes.",
          createdAt: nowIso(),
        },
      ],
    }
    saveState(seeded)
  }
}

export function listDirectConversations(userId: string): DirectConversation[] {
  ensureSeeded()
  const state = loadState()
  return state.conversations.filter((c): c is DirectConversation => c.type === "direct" && c.participantIds.includes(userId))
}

export function listGroupConversations(userId: string): GroupConversation[] {
  ensureSeeded()
  const state = loadState()
  return state.conversations.filter((c): c is GroupConversation => c.type === "group" && c.memberIds.includes(userId))
}

export function getConversationById(id: string): Conversation | undefined {
  ensureSeeded()
  const state = loadState()
  return state.conversations.find((c) => c.id === id)
}

export function getMessages(conversationId: string): Message[] {
  ensureSeeded()
  const state = loadState()
  return state.messages
    .filter((m) => m.conversationId === conversationId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

export function sendMessage(conversationId: string, senderId: string, content: string): Message {
  const state = loadState()
  const message: Message = {
    id: `msg-${Date.now()}`,
    conversationId,
    senderId,
    content,
    createdAt: nowIso(),
  }
  state.messages.push(message)
  const convo = state.conversations.find((c) => c.id === conversationId)
  if (convo) {
    convo.lastMessageAt = message.createdAt
  }
  saveState(state)
  return message
}

export function getOrCreateDirectConversation(currentUserId: string, otherUserId: string): DirectConversation {
  const state = loadState()
  const existing = state.conversations.find(
    (c): c is DirectConversation => c.type === "direct" && ((c.participantIds[0] === currentUserId && c.participantIds[1] === otherUserId) || (c.participantIds[0] === otherUserId && c.participantIds[1] === currentUserId))
  )
  if (existing) return existing
  const newConvo: DirectConversation = {
    id: `dm-${currentUserId}-${otherUserId}`,
    type: "direct",
    participantIds: [currentUserId, otherUserId],
    lastMessageAt: nowIso(),
  }
  state.conversations.push(newConvo)
  saveState(state)
  return newConvo
}

export function canCreateGroup(user: { role: string }): boolean {
  const r = toUserRole(user.role)
  return r === "ADMIN" || r === "MANAGER"
}

export function createGroup(user: User, name: string, memberIds: string[]): GroupConversation {
  if (!canCreateGroup(user)) {
    throw new Error("Only admin or manager can create groups")
  }
  const state = loadState()
  const newGroup: GroupConversation = {
    id: `grp-${Date.now()}`,
    type: "group",
    name,
    createdBy: user.id,
    memberIds: Array.from(new Set([user.id, ...memberIds])),
    lastMessageAt: nowIso(),
  }
  state.conversations.push(newGroup)
  saveState(state)
  return newGroup
}

export function addMembersToGroup(user: User, groupId: string, memberIds: string[]): GroupConversation {
  if (!canCreateGroup(user)) {
    throw new Error("Only admin or manager can modify groups")
  }
  const state = loadState()
  const group = state.conversations.find((c): c is GroupConversation => c.type === "group" && c.id === groupId)
  if (!group) throw new Error("Group not found")
  group.memberIds = Array.from(new Set([...group.memberIds, ...memberIds]))
  saveState(state)
  return group
}

export function removeMemberFromGroup(user: User, groupId: string, memberId: string): GroupConversation {
  if (!canCreateGroup(user)) {
    throw new Error("Only admin or manager can modify groups")
  }
  const state = loadState()
  const group = state.conversations.find((c): c is GroupConversation => c.type === "group" && c.id === groupId)
  if (!group) throw new Error("Group not found")
  group.memberIds = group.memberIds.filter((id) => id !== memberId)
  saveState(state)
  return group
}


