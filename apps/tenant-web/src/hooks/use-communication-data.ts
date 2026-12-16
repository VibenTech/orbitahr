"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api/client";
import { useAuthStore } from "@/lib/stores/auth-store";

// ── Types ────────────────────────────────────────────────────────────────────

export type DMThread = {
  peerId: string;
  peer: { id: string; name: string | null; avatarUrl: string | null };
  /** Absent when the viewer's role hides the Last Message field. */
  lastMessage?: { id: string; content: string; createdAt: string; senderId: string };
  unreadCount: number;
};

export type ChatMessage = {
  id: string;
  senderId: string;
  receiverId?: string | null;
  groupId?: string | null;
  content: string;
  type: string;
  isRead: boolean;
  createdAt: string;
  sender?: { id: string; name: string | null; avatarUrl: string | null };
  receiver?: { id: string; name: string | null; avatarUrl: string | null } | null;
};

export type GroupChannel = {
  id: string;
  name: string;
  description?: string | null;
  channelType: string;
  onlyAdminsCanPost: boolean;
  lastMessage?: { id: string; content: string; createdAt: string; senderId: string; senderName: string | null } | null;
  unreadCount?: number;
  members: Array<{ userId: string; role: string; user?: { id: string; name: string | null; avatarUrl: string | null } }>;
};

export type Teammate = {
  id: string;
  name: string | null;
  email: string;
  avatarUrl: string | null;
};

export type Alert = {
  id: string;
  title: string;
  body: string;
  category: string;
  audience: string;
  pinToTop: boolean;
  status: string;
  authorId?: string | null;
  publishDate: string;
  viewsCount: number;
  reactionsCount: number;
  createdAt: string;
  updatedAt: string;
};

const QK = {
  dmThreads: ["dm-threads"] as const,
  dmMessages: (peerId: string) => ["dm-messages", peerId] as const,
  groups: ["comm-groups"] as const,
  groupMessages: (groupId: string) => ["group-messages", groupId] as const,
  teammates: ["teammates"] as const,
  alerts: ["comm-alerts"] as const,
};

// ── Current user helper ───────────────────────────────────────────────────────

export function useCurrentUserId() {
  return useAuthStore((s) => s.user?.id ?? null);
}

// ── Teammates (new DM picker) ─────────────────────────────────────────────────

export function useTeammates({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery<Teammate[]>({
    enabled,
    queryKey: QK.teammates,
    queryFn: async () => {
      const res = await apiRequest<Teammate[]>("/api/communication/teammates");
      return (res.data ?? []) as Teammate[];
    },
  });
}

// ── DM threads ───────────────────────────────────────────────────────────────

export function useDMThreads({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery<DMThread[]>({
    enabled,
    queryKey: QK.dmThreads,
    queryFn: async () => {
      const res = await apiRequest<DMThread[]>("/api/communication/messages/direct/threads");
      return (res.data ?? []) as DMThread[];
    },
    refetchInterval: 8000,
  });
}

// ── DM message history for a peer ────────────────────────────────────────────

export function useDMMessages(peerId: string | null) {
  return useQuery<ChatMessage[]>({
    queryKey: QK.dmMessages(peerId ?? ""),
    enabled: !!peerId,
    queryFn: async () => {
      const res = await apiRequest<ChatMessage[]>(
        `/api/communication/messages/direct/${peerId}?limit=50`,
      );
      return (res.data ?? []) as ChatMessage[];
    },
    refetchInterval: 4000,
    // Opening a chat again must show what arrived since, not the cached copy.
    staleTime: 0,
  });
}

// ── Groups / channels ─────────────────────────────────────────────────────────

export function useGroupChannels({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery<GroupChannel[]>({
    enabled,
    queryKey: QK.groups,
    queryFn: async () => {
      const res = await apiRequest<GroupChannel[]>("/api/communication/groups");
      return (res.data ?? []) as GroupChannel[];
    },
    refetchInterval: 10000,
  });
}

// ── Group messages ────────────────────────────────────────────────────────────

export function useGroupMessages(groupId: string | null) {
  return useQuery<ChatMessage[]>({
    queryKey: QK.groupMessages(groupId ?? ""),
    enabled: !!groupId,
    queryFn: async () => {
      const res = await apiRequest<ChatMessage[]>(
        `/api/communication/groups/${groupId}/messages?limit=50`,
      );
      return (res.data ?? []) as ChatMessage[];
    },
    refetchInterval: 4000,
    // Opening a chat again must show what arrived since, not the cached copy.
    staleTime: 0,
  });
}

// ── Send message ──────────────────────────────────────────────────────────────

export function useSendMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { content: string; receiverId?: string; groupId?: string }) => {
      const res = await apiRequest("/api/communication/messages", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      return res.data;
    },
    onSuccess: (_, vars) => {
      if (vars.receiverId) {
        qc.invalidateQueries({ queryKey: QK.dmMessages(vars.receiverId) });
        qc.invalidateQueries({ queryKey: QK.dmThreads });
      }
      if (vars.groupId) {
        qc.invalidateQueries({ queryKey: QK.groupMessages(vars.groupId) });
        qc.invalidateQueries({ queryKey: QK.groups });
      }
    },
  });
}

// ── Mark DM thread read ───────────────────────────────────────────────────────

export function useMarkDMRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (peerId: string) => {
      await apiRequest("/api/communication/messages/direct/read", {
        method: "PATCH",
        body: JSON.stringify({ peerId }),
      });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: QK.dmThreads }),
  });
}

/** Record that the viewer has read everything in a channel. */
export function useMarkChannelRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (groupId: string) => {
      await apiRequest(`/api/communication/groups/${groupId}/read`, { method: "PATCH" });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: QK.groups }),
  });
}

// ── Create channel ────────────────────────────────────────────────────────────

export function useCreateChannel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: { name: string; description?: string; memberIds?: string[] }) => {
      const res = await apiRequest("/api/communication/groups", {
        method: "POST",
        body: JSON.stringify(data),
      });
      return res.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: QK.groups }),
  });
}

// ── Channel members ───────────────────────────────────────────────────────────

/** Add someone to a channel, or take them out (`remove`) — taking yourself out is leaving. */
export function useChannelMember(groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, remove }: { userId: string; remove?: boolean }) => {
      if (remove) await apiRequest(`/api/communication/groups/${groupId}/members/${userId}`, { method: "DELETE" });
      else await apiRequest(`/api/communication/groups/${groupId}/members`, { method: "POST", body: JSON.stringify({ userId }) });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: QK.groups }),
  });
}

// ── Alerts ────────────────────────────────────────────────────────────────────

export function useAlerts() {
  return useQuery<Alert[]>({
    queryKey: QK.alerts,
    queryFn: async () => {
      const res = await apiRequest<Alert[]>("/api/communication/alerts");
      return (res.data ?? []) as Alert[];
    },
  });
}

export function useCreateAlert() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: {
      title: string;
      body: string;
      category?: string;
      audience?: string;
      pinToTop?: boolean;
    }) => {
      const res = await apiRequest("/api/communication/alerts", {
        method: "POST",
        body: JSON.stringify(data),
      });
      return res.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: QK.alerts }),
  });
}

export function useDeleteAlert() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiRequest(`/api/communication/alerts/${id}`, { method: "DELETE" });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: QK.alerts }),
  });
}
