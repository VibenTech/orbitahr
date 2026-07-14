import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { settingsApi, type GeneralSettingsPayload, type OrganizationSettingsPayload } from "@/lib/api/settings";
import { toast } from "sonner";

export const SETTINGS_QUERY_KEYS = {
  general: ["settings", "general"] as const,
  organization: ["settings", "organization"] as const,
};

export function useGeneralSettings() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: SETTINGS_QUERY_KEYS.general,
    queryFn: async () => {
      const res = await settingsApi.getGeneralSettings();
      if (!res.success || !res.data) {
        throw new Error(res.message || "Failed to load general settings");
      }
      return res.data;
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (payload: Partial<GeneralSettingsPayload>) => {
      const res = await settingsApi.updateGeneralSettings(payload);
      if (!res.success || !res.data) {
        throw new Error(res.message || "Failed to update general settings");
      }
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(SETTINGS_QUERY_KEYS.general, data);
      toast.success("General settings saved successfully");
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to update general settings");
    },
  });

  return {
    settings: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    updateSettings: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
  };
}

export function useOrganizationSettings() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: SETTINGS_QUERY_KEYS.organization,
    queryFn: async () => {
      const res = await settingsApi.getOrganizationSettings();
      if (!res.success || !res.data) {
        throw new Error(res.message || "Failed to load organization settings");
      }
      return res.data;
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (payload: Partial<OrganizationSettingsPayload>) => {
      const res = await settingsApi.updateOrganizationSettings(payload);
      if (!res.success || !res.data) {
        throw new Error(res.message || "Failed to update organization settings");
      }
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(SETTINGS_QUERY_KEYS.organization, data);
      toast.success("Organization settings saved successfully");
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to update organization settings");
    },
  });

  return {
    settings: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    updateSettings: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
  };
}
