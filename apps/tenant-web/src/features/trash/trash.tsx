"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2, RotateCcw, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { trashApi, type TrashItem } from "@/lib/api/trash";
import { useActiveWorkspaceId } from "@/lib/stores/auth-store";
import { useCan } from "@/hooks/use-permission";
import { openConfirm } from "@/lib/orbita/modal-store";
import { formatDateOnly } from "@/lib/date-only";

export function TrashModule() {
  const workspaceId = useActiveWorkspaceId();
  const qc = useQueryClient();
  const canRestore = useCan("settings", "edit");
  const canPurge = useCan("settings", "delete");
  const canManage = canRestore || canPurge;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["trash", workspaceId],
    queryFn: async () => (await trashApi.list()).data ?? [],
  });
  const items: TrashItem[] = data ?? [];

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["trash", workspaceId] });
    // A restore/purge changes the underlying entity too — drop its caches.
    qc.invalidateQueries();
  };

  const restore = useMutation({
    mutationFn: ({ entity, id }: TrashItem) => trashApi.restore(entity, id),
    onSuccess: () => { toast.success("Restored"); invalidate(); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not restore"),
  });

  const purge = useMutation({
    mutationFn: ({ entity, id }: TrashItem) => trashApi.purge(entity, id),
    onSuccess: () => { toast.success("Permanently deleted"); invalidate(); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not delete"),
  });

  return (
    <ModuleScaffold>
      <PageHeader
        title="Trash"
        description={canPurge ? "Deleted records are kept here. Restore them, or delete them permanently." : "Deleted records are kept here."}
        icon={<Trash2 className="h-5 w-5" />}
      />

      {isLoading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">Loading…</div>
      ) : isError ? (
        <EmptyState
          icon={Trash2}
          title="Couldn't load trash"
          description="Something went wrong loading deleted records."
          primaryLabel="Retry"
          primaryAction={() => refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Undo2}
          title="Trash is empty"
          description="Deleted employees, documents, expenses, assets and more will show up here so you can recover them."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[12px] uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-2.5 text-left font-semibold">Name</th>
                  <th className="px-4 py-2.5 text-left font-semibold">Type</th>
                  <th className="px-4 py-2.5 text-left font-semibold">Deleted</th>
                  {canManage && <th className="px-4 py-2.5 text-right font-semibold">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {items.map((it) => (
                  <tr key={`${it.entity}:${it.id}`} className="border-b border-border/60 last:border-b-0 hover:bg-muted/20">
                    <td className="px-4 py-2.5 font-medium text-foreground">{it.name}</td>
                    <td className="px-4 py-2.5">
                      <Badge variant="secondary" size="sm">{it.entityLabel}</Badge>
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground tabular-nums">{formatDateOnly(it.deletedAt)}</td>
                    {canManage && (
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-end gap-1.5">
                          {canRestore && <Button
                            variant="outline"
                            size="sm"
                            className="gap-1.5"
                            disabled={restore.isPending}
                            onClick={() => restore.mutate(it)}
                          >
                            <RotateCcw className="h-3.5 w-3.5" /> Restore
                          </Button>}
                          {canPurge && <Button
                            variant="ghost"
                            size="sm"
                            className="gap-1.5 text-muted-foreground hover:text-destructive"
                            onClick={() =>
                              openConfirm({
                                title: `Permanently delete "${it.name}"?`,
                                description: "This can't be undone. The record will be removed for good.",
                                tone: "destructive",
                                confirmLabel: "Delete forever",
                                onConfirm: () => purge.mutateAsync(it).then(() => undefined),
                              })
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Delete forever
                          </Button>}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </ModuleScaffold>
  );
}
