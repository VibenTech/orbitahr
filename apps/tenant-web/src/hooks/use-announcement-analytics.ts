/**
 * Announcement engagement hooks — analytics feed + view/reaction mutations.
 * All data comes from the real tenant-api `/api/announcements` engagement endpoints.
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api/client";
import { useActiveWorkspaceId } from "@/lib/stores/auth-store";

export type AnnouncementAnalytics = {
  totals: {
    published: number;
    scheduled: number;
    drafts: number;
    archived: number;
    totalViews: number;
    totalReactions: number;
    viewsAvg: number;
  };
  viewsTrend: { d: string; v: number }[];
  reachByDept: { name: string; value: number }[];
  reactionBreakdown: { name: string; emoji: string; value: number }[];
};

const EMPTY_ANALYTICS: AnnouncementAnalytics = {
  totals: { published: 0, scheduled: 0, drafts: 0, archived: 0, totalViews: 0, totalReactions: 0, viewsAvg: 0 },
  viewsTrend: [],
  reachByDept: [],
  reactionBreakdown: [],
};

export function useAnnouncementAnalytics() {
  const workspaceId = useActiveWorkspaceId();
  const query = useQuery({
    queryKey: ["announcement-analytics", workspaceId],
    queryFn: async () => {
      const res = await apiRequest<AnnouncementAnalytics>("/api/announcements/analytics");
      return res.data ?? EMPTY_ANALYTICS;
    },
  });
  return { analytics: query.data ?? EMPTY_ANALYTICS, isLoading: query.isLoading, error: query.error };
}

export function useAnnouncementEngagement() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["announcements"] });
    queryClient.invalidateQueries({ queryKey: ["announcement-analytics"] });
  };

  const react = useMutation({
    mutationFn: async ({ id, emoji }: { id: string; emoji: string }) => {
      const res = await apiRequest<{ reactions: number; reacted: boolean }>(`/api/announcements/${id}/react`, {
        method: "POST",
        body: JSON.stringify({ emoji }),
      });
      return res.data;
    },
    onSuccess: invalidate,
  });

  const recordView = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest<{ views: number }>(`/api/announcements/${id}/view`, { method: "POST" });
      return res.data;
    },
    onSuccess: invalidate,
  });

  return { react, recordView };
}
