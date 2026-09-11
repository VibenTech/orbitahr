/**
 * Generic TanStack Query hooks factory.
 * Provides useQuery for listing + useMutation for CRUD with optimistic updates.
 * Usage: const { items, isLoading, create, update, remove, archive } = useCrud("employees", employeeService);
 */
import * as React from "react";
import {
  useQuery,
  useMutation,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import type { BaseEntity } from "@/types";
import type { CrudService } from "@/services/crud";
import { useActiveWorkspaceId } from "@/lib/stores/auth-store";
import { toast } from "sonner";

/** apiRequest() rejects with an Error carrying the backend's real message — prefer that over a generic fallback. */
function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

export type CrudHooks<T extends BaseEntity, TInput extends object = Partial<T>> = {
  items: T[];
  isLoading: boolean;
  error: Error | null;
  refetch: () => void;
  query: UseQueryResult<T[]>;
  create: (data: TInput) => Promise<T>;
  update: (id: string, patch: TInput) => Promise<T>;
  remove: (id: string) => Promise<void>;
  archive: (id: string) => Promise<T>;
  restore: (id: string) => Promise<T>;
  duplicate: (id: string) => Promise<T>;
  bulkDelete: (ids: string[]) => Promise<void>;
  bulkArchive: (ids: string[]) => Promise<void>;
  updateStatus: (id: string, status: string) => Promise<T>;
};

export function useCrud<T extends BaseEntity, TInput extends object = Partial<T>>(
  queryKey: string,
  service: CrudService<T, TInput>,
  options?: {
    filters?: Record<string, unknown>;
    onSuccess?: (action: string, item: T) => void;
    /** Skip the list query until this becomes true (default: always enabled). */
    enabled?: boolean;
  },
): CrudHooks<T, TInput> {
  const queryClient = useQueryClient();
  // Scopes the cache entry to the active workspace so switching workspaces
  // can't show stale data from the previous one while a refetch is in
  // flight — invalidateQueries/cancelQueries below still match via key
  // prefix ([queryKey, ...]) so they're unaffected by this addition.
  const workspaceId = useActiveWorkspaceId();

  const query = useQuery({
    queryKey: [queryKey, workspaceId, options?.filters],
    queryFn: () => service.list(options?.filters),
    enabled: options?.enabled ?? true,
  });

  // Optimistic update helper
  const optimisticUpdate = React.useCallback(
    (updater: (old: T[] | undefined) => T[]) => {
      queryClient.setQueryData([queryKey, workspaceId, options?.filters], updater);
    },
    [queryClient, queryKey, workspaceId, options?.filters],
  );

  // Create mutation
  const createMut = useMutation({
    mutationFn: (data: TInput) => service.create(data),
    onMutate: async (data) => {
      await queryClient.cancelQueries({ queryKey: [queryKey] });
      const tempItem = { ...data, id: `temp-${Date.now()}`, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), deletedAt: null, archivedAt: null } as unknown as T;
      optimisticUpdate((old) => [tempItem, ...(old ?? [])]);
      return { tempItem };
    },
    onError: (err, _data, ctx) => {
      if (ctx?.tempItem) {
        optimisticUpdate((old) => (old ?? []).filter((i) => i.id !== ctx.tempItem.id));
      }
      toast.error(errorMessage(err, "Failed to create"));
    },
    onSuccess: (item, _data, ctx) => {
      // Replace temp item with real one
      optimisticUpdate((old) => (old ?? []).map((i) => (i.id === ctx?.tempItem?.id ? item : i)));
      toast.success("Created successfully");
      options?.onSuccess?.("create", item);
    },
  });

  // Update mutation
  const updateMut = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: TInput }) => service.update(id, patch),
    onMutate: async ({ id, patch }) => {
      await queryClient.cancelQueries({ queryKey: [queryKey] });
      optimisticUpdate((old) => (old ?? []).map((i) => (i.id === id ? { ...i, ...patch } : i)));
      return { id };
    },
    onError: (err, { id }, _ctx) => {
      // Invalidate to refetch the correct state
      queryClient.invalidateQueries({ queryKey: [queryKey] });
      toast.error(errorMessage(err, "Failed to update"));
      void id;
    },
    onSuccess: (item) => {
      toast.success("Updated successfully");
      options?.onSuccess?.("update", item);
    },
  });

  // Delete mutation (soft delete)
  const deleteMut = useMutation({
    mutationFn: (id: string) => service.remove(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: [queryKey] });
      optimisticUpdate((old) => (old ?? []).filter((i) => i.id !== id));
      return { id };
    },
    onError: (err) => {
      queryClient.invalidateQueries({ queryKey: [queryKey] });
      toast.error(errorMessage(err, "Failed to delete"));
    },
    onSuccess: () => {
      toast.success("Deleted successfully");
    },
  });

  // Archive mutation
  const archiveMut = useMutation({
    mutationFn: (id: string) => service.archive(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: [queryKey] });
      optimisticUpdate((old) => (old ?? []).filter((i) => i.id !== id));
      return { id };
    },
    onError: (err) => {
      queryClient.invalidateQueries({ queryKey: [queryKey] });
      toast.error(errorMessage(err, "Failed to archive"));
    },
    onSuccess: () => {
      toast.success("Archived successfully");
    },
  });

  // Restore mutation
  const restoreMut = useMutation({
    mutationFn: (id: string) => service.restore(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: [queryKey] });
      optimisticUpdate((old) => (old ?? []).filter((i) => i.id !== id));
      return { id };
    },
    onError: (err) => {
      queryClient.invalidateQueries({ queryKey: [queryKey] });
      toast.error(errorMessage(err, "Failed to restore"));
    },
    onSuccess: () => {
      toast.success("Restored successfully");
    },
  });

  // Duplicate mutation
  const duplicateMut = useMutation({
    mutationFn: (id: string) => service.duplicate(id),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: [queryKey] });
    },
    onError: (err) => {
      toast.error(errorMessage(err, "Failed to duplicate"));
    },
    onSuccess: (item) => {
      optimisticUpdate((old) => [item, ...(old ?? [])]);
      toast.success("Duplicated successfully");
    },
  });

  // Bulk delete
  const bulkDeleteMut = useMutation({
    mutationFn: (ids: string[]) => service.bulkAction(ids, "delete"),
    onMutate: async (ids) => {
      await queryClient.cancelQueries({ queryKey: [queryKey] });
      const idSet = new Set(ids);
      optimisticUpdate((old) => (old ?? []).filter((i) => !idSet.has(i.id)));
    },
    onError: (err) => {
      queryClient.invalidateQueries({ queryKey: [queryKey] });
      toast.error(errorMessage(err, "Bulk delete failed"));
    },
    onSuccess: (_result, ids) => {
      toast.success(`${ids.length} items deleted`);
    },
  });

  // Bulk archive
  const bulkArchiveMut = useMutation({
    mutationFn: (ids: string[]) => service.bulkAction(ids, "archive"),
    onMutate: async (ids) => {
      await queryClient.cancelQueries({ queryKey: [queryKey] });
      const idSet = new Set(ids);
      optimisticUpdate((old) => (old ?? []).filter((i) => !idSet.has(i.id)));
    },
    onError: (err) => {
      queryClient.invalidateQueries({ queryKey: [queryKey] });
      toast.error(errorMessage(err, "Bulk archive failed"));
    },
    onSuccess: (_result, ids) => {
      toast.success(`${ids.length} items archived`);
    },
  });

  // Status update (approve/reject/etc.)
  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      service.update(id, { status } as unknown as TInput),
    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: [queryKey] });
      optimisticUpdate((old) => (old ?? []).map((i) => (i.id === id ? ({ ...i, status } as unknown as T) : i)));
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: [queryKey] });
    },
    onSuccess: (item) => {
      options?.onSuccess?.("status", item);
    },
  });

  return {
    items: query.data ?? [],
    isLoading: query.isLoading,
    error: (query.error as Error) ?? null,
    refetch: () => query.refetch(),
    query,
    create: (data) => createMut.mutateAsync(data),
    update: (id, patch) => updateMut.mutateAsync({ id, patch }),
    remove: (id) => deleteMut.mutateAsync(id).then(() => undefined),
    archive: (id) => archiveMut.mutateAsync(id),
    restore: (id) => restoreMut.mutateAsync(id),
    duplicate: (id) => duplicateMut.mutateAsync(id),
    bulkDelete: (ids) => bulkDeleteMut.mutateAsync(ids).then(() => undefined),
    bulkArchive: (ids) => bulkArchiveMut.mutateAsync(ids).then(() => undefined),
    updateStatus: (id, status) => statusMut.mutateAsync({ id, status }),
  };
}
