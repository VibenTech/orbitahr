"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  OrbitaDialog, OrbitaDialogContent, OrbitaDialogHeader, OrbitaDialogBody, OrbitaDialogFooter,
} from "@/components/ui/orbita-dialog";
import { usePositions } from "@/hooks/use-entities";
import { useCan, usePlanFeatures } from "@/hooks/use-permission";
import { moduleInPlan } from "@/lib/orbita/feature-gate";
import { openConfirm } from "@/lib/orbita/modal-store";
import {
  useRoles, useCreateRole, useUpdateRole, useDeleteRole, useDuplicateRole,
  usePositionPermissions, useUpdatePositionPermissions, useEffectivePreview,
} from "@/hooks/use-rbac";
import type { RoleRow, RoleWriteInput } from "@/lib/api/rbac";
import type { Position } from "@/types";
import {
  MODULES, ACTIONS, ACTION_MAP, MODULE_MAP, getFieldLabel, moduleSupportsAction,
  type Permission, type ActionId, type Scope, type FieldMode,
} from "@/lib/orbita/rbac";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  Shield, Plus, Copy, Trash2, Users, Check, X, Lock, Eye, EyeOff,
  Settings2, Boxes,
  type LucideIcon,
} from "lucide-react";

type EntityType = "role" | "position";

function clonePermissions(perms: Permission[]): Permission[] {
  return perms.map((p) => ({ ...p, fields: { ...p.fields, list: [...p.fields.list] } }));
}

/** The modules the company's plan includes. Rules saved for other modules are kept and
 *  apply again if the plan is upgraded; they just aren't shown. */
function usePlanModules() {
  const features = usePlanFeatures();
  return React.useMemo(() => MODULES.filter((m) => moduleInPlan(m.id, features)), [features]);
}

export function RbacAdmin() {
  const modules = usePlanModules();
  const [tab, setTab] = React.useState<EntityType | "matrix" | "preview">("role");
  const { roles } = useRoles();
  const { items: positions } = usePositions();

  return (
    <div className="space-y-6">
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-card to-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Roles, Positions & Permissions
          </CardTitle>
          <CardDescription>
            Full RBAC with role-based and position-based permissions. Configure module access, action scope, and field-level visibility — applies instantly, no deploy needed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <StatTile icon={Shield} label="Roles" value={roles.length} tone="primary" />
            <StatTile icon={Users} label="Positions" value={positions.length} tone="info" />
            <StatTile icon={Boxes} label="Modules" value={modules.length} tone="success" />
            <StatTile icon={Settings2} label="Actions/module" value={ACTIONS.length} tone="warning" />
          </div>
        </CardContent>
      </Card>

      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
        <TabsList scrollable>
          <TabsTrigger value="role" className="gap-1.5"><Shield className="h-3.5 w-3.5" /> Roles</TabsTrigger>
          <TabsTrigger value="position" className="gap-1.5"><Users className="h-3.5 w-3.5" /> Positions</TabsTrigger>
          <TabsTrigger value="matrix" className="gap-1.5"><Settings2 className="h-3.5 w-3.5" /> Permission Matrix</TabsTrigger>
          <TabsTrigger value="preview" className="gap-1.5"><Eye className="h-3.5 w-3.5" /> Preview As</TabsTrigger>
        </TabsList>

        <TabsContent value="role"><RolesManager /></TabsContent>
        <TabsContent value="position"><PositionsManager /></TabsContent>
        <TabsContent value="matrix"><PermissionMatrix /></TabsContent>
        <TabsContent value="preview"><PreviewPanel /></TabsContent>
      </Tabs>
    </div>
  );
}

/* ================================================================== */
/* Stat tile                                                           */
/* ================================================================== */

function StatTile({ icon: Icon, label, value, tone }: { icon: LucideIcon; label: string; value: number; tone: string }) {
  const toneMap: Record<string, string> = {
    primary: "bg-primary/10 text-primary",
    info: "bg-info/10 text-info",
    success: "bg-success/10 text-success",
    warning: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning",
  };
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
      <div className={cn("flex h-9 w-9 items-center justify-center rounded-lg", toneMap[tone])}>
        <Icon className="h-4.5 w-4.5" />
      </div>
      <div>
        <p className="text-xl font-semibold tabular-nums">{value}</p>
        <p className="text-[11px] text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

/* ================================================================== */
/* Roles manager                                                       */
/* ================================================================== */

function RolesManager() {
  const canEdit = useCan("settings", "edit");
  const { roles, isLoading } = useRoles();
  const deleteRole = useDeleteRole();
  const duplicateRole = useDuplicateRole();
  const [editing, setEditing] = React.useState<RoleRow | null>(null);
  const [creating, setCreating] = React.useState(false);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <div>
          <CardTitle className="text-sm">Roles</CardTitle>
          <CardDescription>Role-based permission groups. Users inherit their role's permissions.</CardDescription>
        </div>
        {canEdit && <Button size="sm" className="gap-1.5" onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" /> New role
        </Button>}
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Loading roles…</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {roles.map((r) => (
              <div key={r.id} className="group rounded-xl border border-border p-4 transition-all hover:border-primary/30">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white", r.color)}>
                      <Shield className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-semibold text-foreground truncate">{r.name}</p>
                        {r.isSystem && <Badge variant="secondary" size="sm"><Lock className="h-2.5 w-2.5" /> System</Badge>}
                      </div>
                      <p className="text-[12px] text-muted-foreground line-clamp-2">{r.description}</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {r.permissions.length} permission rules · {r.assignedCount} assigned
                      </p>
                    </div>
                  </div>
                </div>
                {canEdit && <div className="mt-3 flex items-center gap-1">
                  <Button variant="outline" size="sm" className="gap-1 text-[13px]" onClick={() => setEditing(r)}>
                    <Settings2 className="h-3.5 w-3.5" /> Configure
                  </Button>
                  <Button
                    variant="ghost" size="sm" className="gap-1 text-[13px]"
                    aria-label={`Duplicate ${r.name}`}
                    onClick={() => duplicateRole.mutate(r.id)}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                  {!r.isSystem && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1 text-[13px] ml-auto text-destructive hover:text-destructive"
                      aria-label={`Delete ${r.name}`}
                      onClick={() =>
                        openConfirm({
                          title: `Delete ${r.name}?`,
                          description: r.assignedCount > 0
                            ? "People still hold this role. Give them another one first."
                            : "The role and its permission rules will be removed.",
                          tone: "destructive",
                          confirmLabel: "Delete",
                          onConfirm: () => deleteRole.mutateAsync(r.id).then(() => undefined).catch(() => undefined),
                        })
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>}
              </div>
            ))}
          </div>
        )}
      </CardContent>

      {(editing || creating) && (
        <PermissionEditor
          target={{ type: "role", entity: editing }}
          isNew={creating}
          onClose={() => { setEditing(null); setCreating(false); }}
        />
      )}
    </Card>
  );
}

/* ================================================================== */
/* Positions manager                                                   */
/* ================================================================== */

function PositionsManager() {
  const canEdit = useCan("settings", "edit");
  const { items: positions, isLoading, remove } = usePositions();
  const [editing, setEditing] = React.useState<Position | null>(null);
  const [creating, setCreating] = React.useState(false);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <div>
          <CardTitle className="text-sm">Positions</CardTitle>
          <CardDescription>Position-based permissions stack on top of role permissions. A user's effective access = role + position.</CardDescription>
        </div>
        {canEdit && <Button size="sm" className="gap-1.5" onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" /> New position
        </Button>}
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Loading positions…</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {positions.map((p) => (
              <div key={p.id} className="rounded-xl border border-border p-4 transition-all hover:border-primary/30">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-foreground">
                    <Users className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground truncate">{p.name}</p>
                    <p className="text-[12px] text-muted-foreground line-clamp-2">{p.description}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">{p.employeeCount ?? 0} employees</p>
                  </div>
                </div>
                {canEdit && <div className="mt-3 flex items-center gap-1">
                  <Button variant="outline" size="sm" className="gap-1 text-[13px]" onClick={() => setEditing(p)}>
                    <Settings2 className="h-3.5 w-3.5" /> Configure
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-1 text-[13px] ml-auto text-destructive hover:text-destructive"
                    aria-label={`Delete ${p.name}`}
                    onClick={() =>
                      openConfirm({
                        title: `Delete ${p.name}?`,
                        description: (p.employeeCount ?? 0) > 0
                          ? "People still hold this position. Give them another one first."
                          : "The position and its permission rules will be removed.",
                        tone: "destructive",
                        confirmLabel: "Delete",
                        onConfirm: () => remove(p.id).then(() => undefined).catch(() => undefined),
                      })
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>}
              </div>
            ))}
          </div>
        )}
      </CardContent>

      {(editing || creating) && (
        <PermissionEditor
          target={{ type: "position", entity: editing }}
          isNew={creating}
          onClose={() => { setEditing(null); setCreating(false); }}
        />
      )}
    </Card>
  );
}

/* ================================================================== */
/* Permission editor — the matrix + field-level config                 */
/* ================================================================== */

type EditorTarget =
  | { type: "role"; entity: RoleRow | null }
  | { type: "position"; entity: Position | null };

/** A new role starts with chat, which everyone in a workspace has; it can be unticked. */
const NEW_ROLE_PERMISSIONS: Permission[] = (["view", "create"] as const).map((action) => ({
  module: "communication", action, scope: "all", fields: { mode: "all", list: [] },
}));

function PermissionEditor({
  target,
  isNew,
  onClose,
}: {
  target: EditorTarget;
  isNew: boolean;
  onClose: () => void;
}) {
  const modules = usePlanModules();
  const isRole = target.type === "role";
  const entity = target.entity;

  const { roles } = useRoles();
  const createRole = useCreateRole();
  const updateRole = useUpdateRole();
  const { create: createPosition, update: updatePosition } = usePositions();
  const positionPerms = usePositionPermissions(!isRole && !isNew ? entity?.id : undefined);
  const updatePositionPerms = useUpdatePositionPermissions();

  const [name, setName] = React.useState(entity?.name ?? "");
  const [description, setDescription] = React.useState(entity?.description ?? "");
  const [color, setColor] = React.useState(isRole ? ((entity as RoleRow | null)?.color ?? "from-blue-500 to-indigo-600") : "");
  const [parentRoleId, setParentRoleId] = React.useState<string | null>(isRole ? ((entity as RoleRow | null)?.parentRoleId ?? null) : null);
  const [fieldModal, setFieldModal] = React.useState<{ module: string; action: ActionId } | null>(null);

  const [perms, setPerms] = React.useState<Permission[]>(
    isRole ? clonePermissions((entity as RoleRow | null)?.permissions ?? NEW_ROLE_PERMISSIONS) : [],
  );

  // Position permissions are fetched separately (not embedded on the base Position row) — seed once loaded.
  const seededRef = React.useRef(false);
  const createdPositionId = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!isRole && !isNew && !seededRef.current && positionPerms.query.isSuccess) {
      setPerms(clonePermissions(positionPerms.permissions));
      seededRef.current = true;
    }
  }, [isRole, isNew, positionPerms.query.isSuccess, positionPerms.permissions]);

  const saving = isRole
    ? createRole.isPending || updateRole.isPending
    : updatePositionPerms.isPending;

  const getPerm = (module: string, action: ActionId): Permission | undefined =>
    perms.find((p) => p.module === module && p.action === action);

  const togglePerm = (module: string, action: ActionId, enabled: boolean) => {
    if (enabled) {
      const newPerm: Permission = {
        module, action,
        // A punch is always the actor's own, so Time Clock defaults to 'own'.
        scope: module === "time-clock" ? "own" : "all",
        fields: { mode: "all", list: [] },
      };
      setPerms((p) => [...p.filter((x) => !(x.module === module && x.action === action)), newPerm]);
    } else {
      setPerms((p) => p.filter((x) => !(x.module === module && x.action === action)));
    }
  };

  const setScope = (module: string, action: ActionId, scope: Scope) => {
    setPerms((p) =>
      p.map((x) => (x.module === module && x.action === action ? { ...x, scope } : x)),
    );
  };

  const setFields = (module: string, action: ActionId, fields: Permission["fields"]) => {
    setPerms((p) =>
      p.map((x) => (x.module === module && x.action === action ? { ...x, fields } : x)),
    );
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Name is required");
      return;
    }
    try {
      if (isRole) {
        const data: RoleWriteInput = { name, description, color, parentRoleId, permissions: perms };
        if (isNew) {
          await createRole.mutateAsync(data);
        } else if (entity) {
          await updateRole.mutateAsync({ id: entity.id, patch: data });
        }
      } else if (isNew) {
        // Created once: a retry after refused permissions must not add it again.
        createdPositionId.current ??= (await createPosition({ name, description })).id;
        await updatePositionPerms.mutateAsync({ positionId: createdPositionId.current, permissions: perms });
      } else if (entity) {
        await updatePosition(entity.id, { name, description });
        await updatePositionPerms.mutateAsync({ positionId: entity.id, permissions: perms });
      }
      onClose();
    } catch {
      // Every mutation above shows its own error toast; keep the editor open.
    }
  };

  const loadingInitialPerms = !isRole && !isNew && positionPerms.isLoading;
  // Saving replaces every rule, so never save over rules that failed to load.
  const permsUnavailable = !isRole && !isNew && !positionPerms.query.isSuccess;

  return (
    <OrbitaDialog open onOpenChange={(v) => !v && onClose()}>
      <OrbitaDialogContent size="xl">
        <OrbitaDialogHeader
          title={isNew ? `Create ${target.type}` : `Edit ${entity?.name}`}
          description={isRole ? "Configure role permissions across modules and actions" : "Configure position permissions (stacks on top of role)"}
          icon={isRole ? <Shield className="h-5 w-5" /> : <Users className="h-5 w-5" />}
        />
        <OrbitaDialogBody>
          {/* Identity fields */}
          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-medium">Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isRole ? "e.g. HR Manager" : "e.g. VP Engineering"}
                className="h-9 rounded-lg border border-input bg-card px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-medium">Description</label>
              <input
                value={description ?? ""}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What this role/position can do"
                className="h-9 rounded-lg border border-input bg-card px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            {isRole && (
              <>
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <label className="text-[13px] font-medium">Color</label>
                  <div className="flex flex-wrap gap-2">
                    {["from-blue-500 to-indigo-600", "from-emerald-500 to-teal-600", "from-amber-500 to-orange-600", "from-violet-500 to-purple-600", "from-rose-500 to-red-600", "from-cyan-500 to-blue-600"].map((c) => (
                      <button
                        key={c}
                        onClick={() => setColor(c)}
                        className={cn("h-8 w-8 rounded-lg bg-gradient-to-br", c, color === c && "ring-2 ring-offset-2 ring-ring")}
                      />
                    ))}
                  </div>
                </div>
                {(!entity || !(entity as RoleRow).isSystem) && (
                  <div className="flex flex-col gap-1.5 sm:col-span-2">
                    <label className="text-[13px] font-medium">Inherit Permissions From (Parent Role)</label>
                    <select
                      value={parentRoleId ?? "none"}
                      onChange={(e) => setParentRoleId(e.target.value === "none" ? null : e.target.value)}
                      className="h-9 rounded-lg border border-input bg-card px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      <option value="none">None — No inheritance</option>
                      {roles
                        .filter((r) => r.id !== entity?.id) // Prevent self-inheritance
                        .map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name} {r.isSystem ? "(System)" : ""}
                          </option>
                        ))}
                    </select>
                    <p className="text-[11px] text-muted-foreground">
                      Inherits all permission rules from the parent role. You can still add additional grants or overrides.
                    </p>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Permission matrix */}
          <div className="mb-3 flex items-center justify-between">
            <h4 className="text-[13px] font-semibold uppercase tracking-wide text-muted-foreground">Permission Matrix</h4>
            <Badge variant="secondary" size="sm">{perms.length} rules</Badge>
          </div>

          {loadingInitialPerms ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading current permissions…</p>
          ) : permsUnavailable ? (
            <p className="py-8 text-center text-sm text-destructive">Couldn&apos;t load this position&apos;s permissions. Close and try again.</p>
          ) : (
            <div className="overflow-x-auto scrollbar-thin rounded-xl border border-border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40">
                    <th className="sticky left-0 z-10 bg-muted/40 px-4 py-2.5 text-left text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">Module</th>
                    {ACTIONS.map((a) => (
                      <th key={a.id} className="px-2 py-2.5 text-center text-[12px] font-semibold uppercase tracking-wide text-muted-foreground" style={{ minWidth: 90 }}>
                        {a.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {modules.map((m) => (
                    <tr key={m.id} className="border-b border-border/60 last:border-b-0 hover:bg-muted/20">
                      <td className="sticky left-0 z-10 bg-card px-4 py-2.5 font-medium text-foreground whitespace-nowrap">
                        {m.label}
                        {m.fields.length > 0 && (
                          <span className="ml-1.5 text-[11px] text-muted-foreground">({m.fields.length} fields)</span>
                        )}
                      </td>
                      {ACTIONS.map((a) => {
                        if (!moduleSupportsAction(m.id, a.id)) {
                          return (
                            <td key={a.id} className="px-2 py-2 text-center text-muted-foreground/40" title={`${m.label} has no ${a.label} action`}>
                              —
                            </td>
                          );
                        }
                        const perm = getPerm(m.id, a.id);
                        const enabled = !!perm;
                        return (
                          <td key={a.id} className="px-2 py-2 text-center">
                            <PermissionCell
                              enabled={enabled}
                              scope={perm?.scope}
                              fieldMode={perm?.fields.mode}
                              hiddenCount={perm?.fields.mode === "exclude" ? perm.fields.list.length : perm?.fields.mode === "include" ? m.fields.length - perm.fields.list.length : 0}
                              onToggle={(en) => togglePerm(m.id, a.id, en)}
                              onScopeChange={(sc) => setScope(m.id, a.id, sc)}
                              onConfigureFields={() => setFieldModal({ module: m.id, action: a.id })}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Scope legend */}
          <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-success" /> all</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[oklch(0.55_0.2_295)]" /> department</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-info" /> team</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-warning" /> own</span>
            <span className="ml-auto">Click a cell to toggle · click the field icon to configure field-level visibility</span>
          </div>
        </OrbitaDialogBody>
        <OrbitaDialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving || permsUnavailable} className="gap-1.5">
            <Check className="h-4 w-4" /> {isNew ? "Create" : "Save changes"}
          </Button>
        </OrbitaDialogFooter>
      </OrbitaDialogContent>

      {fieldModal && (
        <FieldLevelEditor
          module={fieldModal.module}
          action={fieldModal.action}
          current={getPerm(fieldModal.module, fieldModal.action)?.fields ?? { mode: "all", list: [] }}
          onSave={(f) => { setFields(fieldModal.module, fieldModal.action, f); setFieldModal(null); }}
          onClose={() => setFieldModal(null)}
        />
      )}
    </OrbitaDialog>
  );
}

/* ------------------------------------------------------------------ */
/* Single permission cell in the matrix                                */
/* ------------------------------------------------------------------ */

function PermissionCell({
  enabled,
  scope,
  fieldMode,
  hiddenCount,
  onToggle,
  onScopeChange,
  onConfigureFields,
}: {
  enabled: boolean;
  scope?: Scope;
  fieldMode?: FieldMode;
  hiddenCount: number;
  onToggle: (en: boolean) => void;
  onScopeChange: (sc: Scope) => void;
  onConfigureFields: () => void;
}) {
  const scopeColor: Record<Scope, string> = {
    all: "bg-success/15 text-success border-success/30",
    department: "bg-[oklch(0.55_0.2_295)]/15 text-[oklch(0.45_0.2_295)] dark:text-[oklch(0.72_0.16_295)] border-[oklch(0.55_0.2_295)]/30",
    team: "bg-info/15 text-info border-info/30",
    own: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning border-warning/30",
  };
  const scopeDot: Record<Scope, string> = {
    all: "bg-success",
    department: "bg-[oklch(0.55_0.2_295)]",
    team: "bg-info",
    own: "bg-warning",
  };

  if (!enabled) {
    return (
      <button
        onClick={() => onToggle(true)}
        className="flex h-7 w-7 mx-auto items-center justify-center rounded-lg border border-dashed border-border text-muted-foreground/50 transition-colors hover:border-primary/40 hover:text-primary"
        title="Click to grant"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1">
      <button
        onClick={() => onToggle(false)}
        className={cn("flex h-7 w-7 items-center justify-center rounded-lg border text-xs font-bold transition-colors", scopeColor[scope ?? "all"])}
        title={`${scope ?? "all"} scope — click to revoke`}
      >
        <Check className="h-4 w-4" />
      </button>
      {/* scope selector */}
      <div className="flex items-center gap-0.5">
        {(["own", "team", "department", "all"] as Scope[]).map((sc) => (
          <button
            key={sc}
            onClick={(e) => { e.stopPropagation(); onScopeChange(sc); }}
            className={cn(
              "h-2 w-2 rounded-full transition-all",
              scope === sc ? scopeDot[sc] : "bg-muted-foreground/20 hover:bg-muted-foreground/40",
            )}
            title={`Scope: ${sc}`}
          />
        ))}
      </div>
      {/* field config button */}
      <button
        onClick={(e) => { e.stopPropagation(); onConfigureFields(); }}
        className={cn(
          "flex items-center gap-0.5 rounded px-1 text-[10px] font-medium transition-colors",
          fieldMode === "all" ? "text-muted-foreground hover:text-foreground" : "text-primary hover:text-primary/80",
        )}
        title="Configure field-level visibility"
      >
        {(() => {
          const FieldIcon = fieldMode === "include" ? Eye : fieldMode === "exclude" ? EyeOff : Settings2;
          const labelText = fieldMode === "all" ? "all" : (hiddenCount > 0 ? `-${hiddenCount}` : "");
          return (
            <span className="inline-flex items-center gap-0.5">
              <FieldIcon className="h-2.5 w-2.5" />
              <span className="tabular-nums">{labelText}</span>
            </span>
          );
        })()}
      </button>
    </div>
  );
}

/* ================================================================== */
/* Field-level editor modal                                            */
/* ================================================================== */

function FieldLevelEditor({
  module,
  action,
  current,
  onSave,
  onClose,
}: {
  module: string;
  action: ActionId;
  current: Permission["fields"];
  onSave: (f: Permission["fields"]) => void;
  onClose: () => void;
}) {
  const m = MODULE_MAP[module];
  const [mode, setMode] = React.useState<FieldMode>(current.mode);
  const [selected, setSelected] = React.useState<Set<string>>(new Set(current.list));

  if (!m) return null;

  const toggleField = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const handleSave = () => {
    onSave({ mode, list: Array.from(selected) });
    toast.success(`Field permissions updated for ${m.label} → ${ACTION_MAP[action]}`);
  };

  return (
    <OrbitaDialog open onOpenChange={(v) => !v && onClose()}>
      <OrbitaDialogContent size="default">
        <OrbitaDialogHeader
          title={`Field Visibility — ${m.label}`}
          description={`${ACTION_MAP[action]} action · Configure which fields this role can see`}
          icon={<Settings2 className="h-5 w-5" />}
        />
        <OrbitaDialogBody>
          {/* Mode selector */}
          <div className="mb-4 grid grid-cols-3 gap-2">
            <ModeButton
              active={mode === "all"}
              onClick={() => { setMode("all"); setSelected(new Set()); }}
              icon={Check}
              label="All Fields"
              desc="See everything"
              tone="success"
            />
            <ModeButton
              active={mode === "include"}
              onClick={() => setMode("include")}
              icon={Eye}
              label="Include Only"
              desc="See only selected"
              tone="primary"
            />
            <ModeButton
              active={mode === "exclude"}
              onClick={() => setMode("exclude")}
              icon={EyeOff}
              label="Exclude"
              desc="Hide selected"
              tone="warning"
            />
          </div>

          {mode === "all" ? (
            <div className="rounded-lg border border-dashed border-border bg-muted/30 p-6 text-center">
              <Check className="mx-auto h-8 w-8 text-success" />
              <p className="mt-2 text-sm font-medium">All {m.fields.length} fields visible</p>
              <p className="text-xs text-muted-foreground">No field-level restrictions.</p>
            </div>
          ) : (
            <>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[13px] font-medium">
                  {mode === "include" ? "Select fields to SHOW" : "Select fields to HIDE"}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setSelected(new Set(m.fields.map((f) => f.id)))}
                    className="text-[11px] text-primary hover:underline"
                  >
                    Select all
                  </button>
                  <button
                    onClick={() => setSelected(new Set())}
                    className="text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    Clear
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {m.fields.map((f) => {
                  const isSel = selected.has(f.id);
                  return (
                    <button
                      key={f.id}
                      onClick={() => toggleField(f.id)}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg border p-2.5 text-left transition-all",
                        isSel ? "border-primary bg-primary/5" : "border-border hover:border-primary/30",
                      )}
                    >
                      <span className={cn(
                        "flex h-4 w-4 items-center justify-center rounded border",
                        isSel ? "border-primary bg-primary text-primary-foreground" : "border-border",
                      )}>
                        {isSel && <Check className="h-3 w-3" />}
                      </span>
                      <span className="flex-1 text-[13px] text-foreground">{f.label}</span>
                      {f.sensitive && <Badge variant="warning" size="sm">Sensitive</Badge>}
                    </button>
                  );
                })}
              </div>
              <p className="mt-3 text-[11px] text-muted-foreground">
                {selected.size} of {m.fields.length} fields selected · {m.fields.filter((f) => f.sensitive).length} marked sensitive
              </p>
            </>
          )}
        </OrbitaDialogBody>
        <OrbitaDialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} className="gap-1.5">
            <Check className="h-4 w-4" /> Save field rules
          </Button>
        </OrbitaDialogFooter>
      </OrbitaDialogContent>
    </OrbitaDialog>
  );
}

function ModeButton({ active, onClick, icon: Icon, label, desc, tone }: { active: boolean; onClick: () => void; icon: LucideIcon; label: string; desc: string; tone: string }) {
  const toneMap: Record<string, string> = {
    success: "border-success bg-success/5 text-success",
    primary: "border-primary bg-primary/5 text-primary",
    warning: "border-warning bg-warning/5 text-[oklch(0.42_0.08_75)] dark:text-warning",
  };
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-col items-center gap-1 rounded-xl border p-3 transition-all",
        active ? toneMap[tone] : "border-border text-muted-foreground hover:border-primary/30",
      )}
    >
      <Icon className="h-4 w-4" />
      <span className="text-[12px] font-semibold">{label}</span>
      <span className="text-[10px] text-muted-foreground">{desc}</span>
    </button>
  );
}

const SCOPE_RANK: Record<Scope, number> = { own: 1, team: 2, department: 3, all: 4 };

/* ================================================================== */
/* Permission matrix (read-only view of any role's effective perms)    */
/* ================================================================== */

function PermissionMatrix() {
  const modules = usePlanModules();
  const { roles } = useRoles();
  const { items: positions } = usePositions();
  const [roleId, setRoleId] = React.useState<string | undefined>(undefined);
  const [positionId, setPositionId] = React.useState<string | undefined>(undefined);

  React.useEffect(() => {
    if (!roleId && roles.length > 0) setRoleId(roles[0].id);
  }, [roleId, roles]);

  const { data: allPerms = [], isLoading } = useEffectivePreview(roleId, positionId);
  const role = roles.find((r) => r.id === roleId);
  const position = positions.find((p) => p.id === positionId);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm flex items-center gap-2">
          <Settings2 className="h-4 w-4 text-primary" /> Effective Permission Matrix
        </CardTitle>
        <CardDescription>Inspect any role's (optionally + a position's) real, persisted permissions</CardDescription>
        <div className="mt-2 flex flex-wrap gap-2">
          <select
            value={roleId ?? ""}
            onChange={(e) => setRoleId(e.target.value || undefined)}
            className="h-8 rounded-lg border border-input bg-card px-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="">— Select role —</option>
            {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <select
            value={positionId ?? ""}
            onChange={(e) => setPositionId(e.target.value || undefined)}
            className="h-8 rounded-lg border border-input bg-card px-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="">No position</option>
            {positions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {!roleId && !positionId ? (
          <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            Select a role to inspect its effective permissions.
          </div>
        ) : isLoading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>
        ) : (
          <div className="overflow-x-auto scrollbar-thin rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  <th className="sticky left-0 z-10 bg-muted/40 px-4 py-2.5 text-left text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">Module</th>
                  {ACTIONS.map((a) => (
                    <th key={a.id} className="px-3 py-2.5 text-center text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">{a.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {modules.map((m) => (
                  <tr key={m.id} className="border-b border-border/60 last:border-b-0 hover:bg-muted/20">
                    <td className="sticky left-0 z-10 bg-card px-4 py-2.5 font-medium text-foreground whitespace-nowrap">{m.label}</td>
                    {ACTIONS.map((a) => {
                      if (!moduleSupportsAction(m.id, a.id)) {
                        return (
                          <td key={a.id} className="px-3 py-2 text-center text-muted-foreground/40">—</td>
                        );
                      }
                      const effective = allPerms.filter((p) => p.module === m.id && p.action === a.id);
                      const allowed = effective.length > 0;
                      const scope = effective.reduce<Scope>((acc, p) => (SCOPE_RANK[p.scope] > SCOPE_RANK[acc] ? p.scope : acc), "own");
                      const hasFieldRule = effective.some((p) => p.fields.mode !== "all");
                      return (
                        <td key={a.id} className="px-3 py-2 text-center">
                          {allowed ? (
                            <div className="flex flex-col items-center gap-1">
                              <span className={cn("flex h-6 w-6 items-center justify-center rounded-md text-[10px] font-bold",
                                scope === "all" ? "bg-success/15 text-success" : scope === "department" ? "bg-[oklch(0.55_0.2_295)]/15 text-[oklch(0.45_0.2_295)] dark:text-[oklch(0.72_0.16_295)]" : scope === "team" ? "bg-info/15 text-info" : "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning"
                              )}>
                                <Check className="h-3.5 w-3.5" />
                              </span>
                              <span className="text-[10px] text-muted-foreground">{scope}</span>
                              {hasFieldRule && <Settings2 className="h-2.5 w-2.5 text-primary" />}
                            </div>
                          ) : (
                            <X className="mx-auto h-3.5 w-3.5 text-muted-foreground/30" />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {(role || position) && (
          <p className="mt-2 text-[11px] text-muted-foreground">
            Showing: <span className="font-medium text-foreground">{role?.name ?? "—"}</span>
            {position && <> + <span className="font-medium text-foreground">{position.name}</span></>}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/* ================================================================== */
/* Preview panel — pick a role/position and see the effect             */
/* ================================================================== */

function PreviewPanel() {
  const modules = usePlanModules();
  const { roles } = useRoles();
  const { items: positions } = usePositions();
  const [roleId, setRoleId] = React.useState<string | undefined>(undefined);
  const [positionId, setPositionId] = React.useState<string | undefined>(undefined);

  React.useEffect(() => {
    if (!roleId && roles.length > 0) setRoleId(roles[0].id);
  }, [roleId, roles]);

  const { data: allPerms = [] } = useEffectivePreview(roleId, positionId);
  const role = roles.find((r) => r.id === roleId);
  const position = positions.find((p) => p.id === positionId);

  const allowedModules = modules.filter((m) => allPerms.some((p) => p.module === m.id)).length;
  const restrictedFields = modules.reduce((acc, m) => {
    return acc + allPerms.filter((p) => p.module === m.id && p.fields.mode !== "all").reduce((a, p) => a + p.fields.list.length, 0);
  }, 0);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-1">
        <CardHeader>
          <CardTitle className="text-sm">Preview As</CardTitle>
          <CardDescription>Pick a role & position to preview effective permissions</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-0">
          <div>
            <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">Role</label>
            <div className="space-y-1.5">
              {roles.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setRoleId(r.id)}
                  className={cn("flex w-full items-center gap-2.5 rounded-lg border p-2 text-left transition-all",
                    r.id === roleId ? "border-primary bg-primary/5" : "border-border hover:border-primary/30")}
                >
                  <div className={cn("flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br text-white", r.color)}>
                    <Shield className="h-3.5 w-3.5" />
                  </div>
                  <span className="flex-1 text-[13px] font-medium">{r.name}</span>
                  {r.id === roleId && <Check className="h-4 w-4 text-primary" />}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">Position</label>
            <div className="space-y-1.5">
              <button
                onClick={() => setPositionId(undefined)}
                className={cn("flex w-full items-center gap-2.5 rounded-lg border p-2 text-left transition-all",
                  !positionId ? "border-primary bg-primary/5" : "border-border hover:border-primary/30")}
              >
                <span className="flex-1 text-[13px] font-medium text-muted-foreground">No position</span>
                {!positionId && <Check className="h-4 w-4 text-primary" />}
              </button>
              {positions.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setPositionId(p.id)}
                  className={cn("flex w-full items-center gap-2.5 rounded-lg border p-2 text-left transition-all",
                    p.id === positionId ? "border-primary bg-primary/5" : "border-border hover:border-primary/30")}
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-secondary text-foreground">
                    <Users className="h-3.5 w-3.5" />
                  </div>
                  <span className="flex-1 text-[13px] font-medium">{p.name}</span>
                  {p.id === positionId && <Check className="h-4 w-4 text-primary" />}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-sm">Effective Access Summary</CardTitle>
          <CardDescription>
            {role?.name ?? "No role selected"}{position && <> + {position.name}</>}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-0">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-lg border border-border p-3 text-center">
              <p className="text-2xl font-semibold text-success tabular-nums">{allowedModules}</p>
              <p className="text-[11px] text-muted-foreground">Modules accessible</p>
            </div>
            <div className="rounded-lg border border-border p-3 text-center">
              <p className="text-2xl font-semibold text-primary tabular-nums">{allPerms.length}</p>
              <p className="text-[11px] text-muted-foreground">Permission rules</p>
            </div>
            <div className="rounded-lg border border-border p-3 text-center">
              <p className="text-2xl font-semibold text-warning tabular-nums">{restrictedFields}</p>
              <p className="text-[11px] text-muted-foreground">Field restrictions</p>
            </div>
          </div>

          <div>
            <h5 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">Field-Level Restrictions</h5>
            {modules.map((m) => {
              const fieldPerms = allPerms.filter((p) => p.module === m.id && p.fields.mode !== "all");
              if (fieldPerms.length === 0) return null;
              const hidden = new Set<string>();
              fieldPerms.forEach((p) => {
                if (p.fields.mode === "exclude") p.fields.list.forEach((f) => hidden.add(f));
                if (p.fields.mode === "include") m.fields.filter((f) => !p.fields.list.includes(f.id)).forEach((f) => hidden.add(f.id));
              });
              if (hidden.size === 0) return null;
              return (
                <div key={m.id} className="mb-2 rounded-lg border border-border p-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[13px] font-medium">{m.label}</span>
                    <Badge variant="warning" size="sm">{hidden.size} hidden</Badge>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {Array.from(hidden).map((f) => (
                      <span key={f} className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                        <EyeOff className="h-2.5 w-2.5" /> {getFieldLabel(m.id, f)}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
            {restrictedFields === 0 && (
              <div className="rounded-lg border border-dashed border-border p-4 text-center text-[13px] text-muted-foreground">
                No field-level restrictions — all visible fields are shown.
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
