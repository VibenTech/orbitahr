'use client';

import { useEffect, useMemo, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { api, type PlatformAdminAccess, type PlatformPermissionDefinition, type PlatformRole } from '@/lib/api';
import { useAuthStore } from '@/lib/auth-store';
import {
  AlertCircle, Check, CheckCircle2, KeyRound, LockKeyhole, Plus, Save, Search, Shield, ShieldCheck,
  Trash2, UserPlus, Users, UserX, X,
} from 'lucide-react';

/* ───────────────────────────── Types & helpers ───────────────────────────── */

type RoleDraft = { id?: string; name: string; description: string; permissionKeys: string[] };
type Tab = 'roles' | 'admins';
type Notice = { tone: 'success' | 'error'; text: string } | null;

const MANAGE_KEY = 'platform_access.manage';
const blankRole = (): RoleDraft => ({ name: '', description: '', permissionKeys: [] });
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || '?';
const errText = (reason: unknown, fallback: string) => (reason instanceof Error ? reason.message : fallback);
const ownerOnly = (role: PlatformRole) => role.permissionKeys.includes(MANAGE_KEY);

function formatLastLogin(iso: string | null): string {
  if (!iso) return 'Never signed in';
  const d = new Date(iso);
  return `Last seen ${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
}

/* ───────────────────────────── Small building blocks ───────────────────────────── */

function StatCard({ icon, label, value, sub }: { icon: ReactNode; label: string; value: ReactNode; sub: string }) {
  return (
    <div className="admin-card flex items-center gap-4 p-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-glow)] text-[var(--primary)]">{icon}</div>
      <div className="min-w-0">
        <div className="text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">{label}</div>
        <div className="text-2xl font-semibold leading-tight text-[var(--text-primary)]">{value}</div>
        <div className="truncate text-xs text-[var(--text-faint)]">{sub}</div>
      </div>
    </div>
  );
}

function NoticeBanner({ notice, onClose }: { notice: NonNullable<Notice>; onClose: () => void }) {
  const ok = notice.tone === 'success';
  return (
    <div
      role={ok ? 'status' : 'alert'}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${
        ok
          ? 'border-[color-mix(in_srgb,#16a34a_35%,transparent)] bg-[color-mix(in_srgb,#16a34a_8%,var(--surface))] text-[var(--text-primary)]'
          : 'border-[color-mix(in_srgb,#dc2626_35%,transparent)] bg-[color-mix(in_srgb,#dc2626_8%,var(--surface))] text-[var(--text-primary)]'
      }`}
    >
      {ok ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-green-600" /> : <AlertCircle size={18} className="mt-0.5 shrink-0 text-red-600" />}
      <p className="flex-1">{notice.text}</p>
      <button type="button" onClick={onClose} aria-label="Dismiss" className="rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--surface-raised)] hover:text-[var(--text-primary)]">
        <X size={15} />
      </button>
    </div>
  );
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative">
      <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-faint)]" />
      <input className="admin-input w-full pl-9" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </div>
  );
}

function RoleChip({ selected, disabled, title, onClick, children }: { selected: boolean; disabled?: boolean; title?: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      title={title}
      onClick={onClick}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
        selected
          ? 'border-[color-mix(in_srgb,var(--primary)_45%,transparent)] bg-[var(--primary-glow)] text-[var(--primary)]'
          : 'border-[var(--border)] bg-[var(--surface-raised)] text-[var(--text-muted)] hover:border-[color-mix(in_srgb,var(--primary)_35%,transparent)] hover:text-[var(--text-primary)]'
      }`}
    >
      {selected && <Check size={12} />}
      {children}
    </button>
  );
}

/* ───────────────────────────── Page ───────────────────────────── */

export default function PlatformAccessPage() {
  const admin = useAuthStore((state) => state.admin);
  const canManage = admin?.cmsRole === 'OWNER' && admin.permissions?.includes(MANAGE_KEY);

  const [roles, setRoles] = useState<PlatformRole[]>([]);
  const [admins, setAdmins] = useState<PlatformAdminAccess[]>([]);
  const [catalog, setCatalog] = useState<PlatformPermissionDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [tab, setTab] = useState<Tab>('roles');

  // Roles tab
  const [draft, setDraft] = useState<RoleDraft>(blankRole());
  const [roleQuery, setRoleQuery] = useState('');
  const [permissionQuery, setPermissionQuery] = useState('');
  const [inlineRole, setInlineRole] = useState<RoleDraft | null>(null);

  // Admins tab
  const [roleSelections, setRoleSelections] = useState<Record<string, string[]>>({});
  const [adminQuery, setAdminQuery] = useState('');

  // Add-admin modal
  const [addOpen, setAddOpen] = useState(false);
  const [newAdmin, setNewAdmin] = useState({ name: '', email: '', password: '', cmsRole: 'EDITOR' as 'EDITOR' | 'PUBLISHER' | 'OWNER' });
  const [newAdminRoleIds, setNewAdminRoleIds] = useState<string[]>([]);

  async function load() {
    const [nextRoles, nextAdmins, nextCatalog] = await Promise.all([
      api.getPlatformRoles(), api.getPlatformAdminsAccess(), api.getPlatformAccessCatalog(),
    ]);
    setRoles(nextRoles);
    setAdmins(nextAdmins);
    setCatalog(nextCatalog);
    setRoleSelections(Object.fromEntries(nextAdmins.map((item) => [item.id, item.roles.map((role) => role.id)])));
    return nextRoles;
  }

  useEffect(() => {
    if (!canManage) return;
    let cancelled = false;
    Promise.all([api.getPlatformRoles(), api.getPlatformAdminsAccess(), api.getPlatformAccessCatalog()])
      .then(([nextRoles, nextAdmins, nextCatalog]) => {
        if (cancelled) return;
        setRoles(nextRoles); setAdmins(nextAdmins); setCatalog(nextCatalog);
        setRoleSelections(Object.fromEntries(nextAdmins.map((item) => [item.id, item.roles.map((role) => role.id)])));
        if (nextRoles[0]) selectRole(nextRoles[0]);
      })
      .catch((reason) => { if (!cancelled) setNotice({ tone: 'error', text: errText(reason, 'Could not load platform access.') }); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [canManage]);

  // Success notices fade on their own; errors stay until dismissed.
  useEffect(() => {
    if (notice?.tone !== 'success') return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  /* ── Derived ── */
  const permissionGroups = useMemo(() => catalog.reduce<Record<string, PlatformPermissionDefinition[]>>((groups, permission) => {
    (groups[permission.area] ??= []).push(permission);
    return groups;
  }, {}), [catalog]);

  const savedRole = draft.id ? roles.find((r) => r.id === draft.id) : undefined;
  const isSystemDraft = Boolean(savedRole?.isSystem);
  const draftDirty = savedRole
    ? draft.name !== savedRole.name || draft.description !== (savedRole.description ?? '') || !sameSet(draft.permissionKeys, savedRole.permissionKeys)
    : Boolean(draft.name || draft.description || draft.permissionKeys.length);

  const newUserPermissions = [...new Set(roles.filter((role) => newAdminRoleIds.includes(role.id)).flatMap((role) => role.permissionKeys))];
  const filteredRoles = roles.filter((r) => `${r.name} ${r.description ?? ''}`.toLowerCase().includes(roleQuery.trim().toLowerCase()));
  const filteredAdmins = admins.filter((a) => `${a.name} ${a.email}`.toLowerCase().includes(adminQuery.trim().toLowerCase()));
  const activeAdmins = admins.filter((a) => a.isActive).length;
  const adminsWithoutRoles = admins.filter((a) => a.isActive && a.roles.length === 0).length;
  const customRoles = roles.filter((r) => !r.isSystem).length;

  /* ── Role actions ── */
  function selectRole(role: PlatformRole) {
    setDraft({ id: role.id, name: role.name, description: role.description ?? '', permissionKeys: [...role.permissionKeys] });
  }

  function startNewRole() {
    setDraft(blankRole());
    setTab('roles');
  }

  function togglePermission(key: string) {
    setDraft((current) => ({
      ...current,
      permissionKeys: current.permissionKeys.includes(key)
        ? current.permissionKeys.filter((item) => item !== key)
        : [...current.permissionKeys, key],
    }));
  }

  function toggleArea(permissions: PlatformPermissionDefinition[]) {
    const keys = permissions.map((p) => p.key);
    setDraft((current) => {
      const allOn = keys.every((k) => current.permissionKeys.includes(k));
      return {
        ...current,
        permissionKeys: allOn
          ? current.permissionKeys.filter((k) => !keys.includes(k))
          : [...new Set([...current.permissionKeys, ...keys])],
      };
    });
  }

  async function saveRole(event: FormEvent) {
    event.preventDefault();
    if (busy || isSystemDraft) return;
    setBusy(true); setNotice(null);
    try {
      const payload = { name: draft.name.trim(), description: draft.description.trim(), permissionKeys: draft.permissionKeys };
      const saved = draft.id ? await api.updatePlatformRole(draft.id, payload) : await api.createPlatformRole(payload);
      await load();
      setDraft({ id: saved.id, name: saved.name, description: saved.description ?? '', permissionKeys: saved.permissionKeys });
      setNotice({ tone: 'success', text: draft.id ? `“${saved.name}” saved.` : `Role “${saved.name}” created.` });
    } catch (reason) {
      setNotice({ tone: 'error', text: errText(reason, 'Could not save role.') });
    } finally { setBusy(false); }
  }

  async function deleteRole(role: PlatformRole) {
    if (busy || role.isSystem || role.assignedCount) return;
    if (!window.confirm(`Delete the unassigned role “${role.name}”? This cannot be undone.`)) return;
    setBusy(true); setNotice(null);
    try {
      await api.deletePlatformRole(role.id);
      const next = await load();
      if (draft.id === role.id) { if (next[0]) selectRole(next[0]); else setDraft(blankRole()); }
      setNotice({ tone: 'success', text: `Role “${role.name}” deleted.` });
    } catch (reason) {
      setNotice({ tone: 'error', text: errText(reason, 'Could not delete role.') });
    } finally { setBusy(false); }
  }

  /* ── Admin actions ── */
  function toggleAdminRole(adminId: string, roleId: string) {
    setRoleSelections((current) => {
      const selected = current[adminId] ?? [];
      return { ...current, [adminId]: selected.includes(roleId) ? selected.filter((id) => id !== roleId) : [...selected, roleId] };
    });
  }

  async function saveAssignments(target: PlatformAdminAccess) {
    if (busy) return;
    setBusy(true); setNotice(null);
    try {
      await api.updatePlatformAdminRoles(target.id, roleSelections[target.id] ?? []);
      await load();
      setNotice({ tone: 'success', text: `Portal roles updated for ${target.name}.` });
    } catch (reason) {
      setNotice({ tone: 'error', text: errText(reason, 'Could not update portal roles.') });
    } finally { setBusy(false); }
  }

  async function createAdmin(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setNotice(null);
    try {
      await api.createPlatformAdmin({ ...newAdmin, roleIds: newAdminRoleIds });
      setNewAdmin({ name: '', email: '', password: '', cmsRole: 'EDITOR' as 'EDITOR' | 'PUBLISHER' | 'OWNER' });
      setNewAdminRoleIds([]);
      setAddOpen(false);
      await load();
      setTab('admins');
      setNotice({ tone: 'success', text: 'Platform admin created. The selected portal roles are now active.' });
    } catch (reason) {
      setNotice({ tone: 'error', text: errText(reason, 'Could not create platform admin.') });
    } finally { setBusy(false); }
  }

  async function createInlineRole() {
    if (!inlineRole || busy || inlineRole.name.trim().length < 2) return;
    setBusy(true); setNotice(null);
    try {
      const role = await api.createPlatformRole({ name: inlineRole.name.trim(), description: inlineRole.description.trim(), permissionKeys: inlineRole.permissionKeys });
      await load();
      setNewAdminRoleIds((current) => [...current, role.id]);
      setInlineRole(null);
      setNotice({ tone: 'success', text: `Role “${role.name}” created and selected for the new user.` });
    } catch (reason) { setNotice({ tone: 'error', text: errText(reason, 'Could not create role.') }); }
    finally { setBusy(false); }
  }

  /* ── Guard ── */
  if (!canManage) {
    return (
      <div className="admin-page-container">
        <section className="admin-card mx-auto mt-10 max-w-lg p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--primary-glow)] text-[var(--primary)]"><LockKeyhole size={22} /></div>
          <h1 className="admin-page-title">Platform Access</h1>
          <p className="admin-page-sub mt-2">Only a CMS Owner with the <span className="font-mono text-xs">platform_access.manage</span> permission can manage portal roles and platform admins.</p>
        </section>
      </div>
    );
  }

  /* ── Render ── */
  return (
    <div className="admin-page-container flex flex-col gap-5">
      {/* Header */}
      <div className="admin-page-header">
        <div>
          <h1 className="admin-page-title">Platform Access</h1>
          <p className="admin-page-sub">Create platform users, assign roles, and choose allowed actions for each module.</p>
        </div>
        <div className="admin-page-header-actions flex gap-2">
          <button className="admin-btn admin-btn-ghost" type="button" onClick={startNewRole}><Plus size={15} /> New role</button>
          <button className="admin-btn admin-btn-primary" type="button" onClick={() => setAddOpen(true)}><UserPlus size={15} /> Add user</button>
        </div>
      </div>

      {notice && <NoticeBanner notice={notice} onClose={() => setNotice(null)} />}

      {/* Overview */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={<Shield size={19} />} label="Portal roles" value={loading ? '—' : roles.length} sub={`${customRoles} custom · ${roles.length - customRoles} system`} />
        <StatCard icon={<Users size={19} />} label="Platform admins" value={loading ? '—' : activeAdmins} sub={`${admins.length - activeAdmins} inactive`} />
        <StatCard icon={<KeyRound size={19} />} label="Permissions" value={loading ? '—' : catalog.length} sub={`across ${Object.keys(permissionGroups).length} areas`} />
        <StatCard icon={<UserX size={19} />} label="Without a role" value={loading ? '—' : adminsWithoutRoles} sub={adminsWithoutRoles ? 'active admins with no portal access' : 'every active admin has a role'} />
      </div>

      {/* Tabs */}
      <div role="tablist" aria-label="Platform access sections" className="flex gap-1 border-b border-[var(--border)]">
        {([['roles', 'Roles & permissions', roles.length], ['admins', 'Platform users', admins.length]] as const).map(([key, label, count]) => (
          <button
            key={key}
            role="tab"
            type="button"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === key ? 'border-[var(--primary)] text-[var(--text-primary)]' : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {label}
            <span className={`rounded-full px-2 py-0.5 text-[11px] ${tab === key ? 'bg-[var(--primary-glow)] text-[var(--primary)]' : 'bg-[var(--surface-raised)] text-[var(--text-muted)]'}`}>{count}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
          <div className="admin-skeleton h-80" />
          <div className="admin-skeleton h-80" />
        </div>
      ) : tab === 'roles' ? (
        /* ─────────────── Roles tab ─────────────── */
        <div className="grid items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
          {/* Role list */}
          <aside className="admin-card flex flex-col overflow-hidden lg:sticky lg:top-4">
            <div className="flex flex-col gap-3 border-b border-[var(--border)] p-3">
              <SearchBox value={roleQuery} onChange={setRoleQuery} placeholder="Search roles" />
            </div>
            <ul className="flex max-h-[60vh] flex-col gap-1 overflow-auto p-2">
              {filteredRoles.map((role) => {
                const active = draft.id === role.id;
                return (
                  <li key={role.id}>
                    <button
                      type="button"
                      onClick={() => selectRole(role)}
                      className={`w-full rounded-lg border px-3 py-2.5 text-left transition-colors ${
                        active ? 'border-[color-mix(in_srgb,var(--primary)_40%,transparent)] bg-[var(--primary-glow)]' : 'border-transparent hover:bg-[var(--surface-raised)]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-[var(--text-primary)]">{role.name}</span>
                        {role.isSystem && <LockKeyhole size={12} className="shrink-0 text-[var(--text-faint)]" aria-label="System role" />}
                      </div>
                      <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {role.permissionKeys.length} permission{role.permissionKeys.length === 1 ? '' : 's'} · {role.assignedCount ?? 0} admin{(role.assignedCount ?? 0) === 1 ? '' : 's'}
                      </div>
                    </button>
                  </li>
                );
              })}
              {!filteredRoles.length && <li className="admin-empty py-8">No roles match “{roleQuery}”.</li>}
            </ul>
            <div className="border-t border-[var(--border)] p-3">
              <button type="button" className="admin-btn admin-btn-ghost w-full justify-center" onClick={startNewRole}><Plus size={14} /> New role</button>
            </div>
          </aside>

          {/* Role editor */}
          <form className="admin-card flex flex-col overflow-hidden" onSubmit={(e) => void saveRole(e)}>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] p-5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-lg font-semibold text-[var(--text-primary)]">{draft.id ? draft.name || 'Untitled role' : 'New role'}</h2>
                  {isSystemDraft && <span className="admin-badge"><LockKeyhole size={11} /> System</span>}
                  {draftDirty && !isSystemDraft && <span className="admin-badge">Unsaved</span>}
                </div>
                <p className="admin-page-sub mt-1">
                  {isSystemDraft ? 'System roles are built in and read-only. Duplicate the idea in a custom role to change it.' : 'Pick the exact actions holders of this role can perform.'}
                </p>
              </div>
              {savedRole && !savedRole.isSystem && (
                <button
                  type="button"
                  className="admin-btn admin-btn-ghost admin-btn-sm text-red-600"
                  disabled={busy || Boolean(savedRole.assignedCount)}
                  title={savedRole.assignedCount ? `Assigned to ${savedRole.assignedCount} admin(s) — unassign it first` : 'Delete role'}
                  onClick={() => void deleteRole(savedRole)}
                >
                  <Trash2 size={14} /> Delete
                </button>
              )}
            </div>

            <div className="flex flex-col gap-5 p-5">
              <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
                <label className="flex flex-col">
                  <span className="admin-label">Role name</span>
                  <input className="admin-input" required minLength={2} maxLength={80} disabled={isSystemDraft} placeholder="e.g. Support lead"
                    value={draft.name} onChange={(e) => setDraft((c) => ({ ...c, name: e.target.value }))} />
                </label>
                <label className="flex flex-col">
                  <span className="admin-label">Description</span>
                  <input className="admin-input" maxLength={300} disabled={isSystemDraft} placeholder="What is this role for?"
                    value={draft.description} onChange={(e) => setDraft((c) => ({ ...c, description: e.target.value }))} />
                </label>
              </div>

              <div className="flex flex-col gap-3">
                <SearchBox value={permissionQuery} onChange={setPermissionQuery} placeholder="Search modules or actions" />
                <p className="text-xs text-[var(--text-muted)]">Select actions within each module. Include view access when a user needs to open that module. Website CMS actions also follow the user’s CMS workflow role.</p>
                {Object.entries(permissionGroups).filter(([area, permissions]) => `${area} ${permissions.map((permission) => `${permission.label} ${permission.key}`).join(' ')}`.toLowerCase().includes(permissionQuery.toLowerCase())).map(([area, permissions]) => {
                  const on = permissions.filter((p) => draft.permissionKeys.includes(p.key)).length;
                  const all = on === permissions.length;
                  return (
                    <fieldset key={area} className="rounded-xl border border-[var(--border)]">
                      <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--surface-raised)] px-4 py-2.5">
                        <legend className="contents">
                          <span className="text-sm font-semibold text-[var(--text-primary)]">{area}</span>
                        </legend>
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-[var(--text-muted)]">{on}/{permissions.length}</span>
                          <button type="button" disabled={isSystemDraft} onClick={() => toggleArea(permissions)}
                            className="text-xs font-medium text-[var(--primary)] hover:underline disabled:cursor-not-allowed disabled:opacity-40">
                            {all ? 'Clear all' : 'Select all'}
                          </button>
                        </div>
                      </div>
                      <div className="grid gap-2 p-3 sm:grid-cols-2 2xl:grid-cols-3">
                        {permissions.map((permission) => {
                          const checked = draft.permissionKeys.includes(permission.key);
                          return (
                            <label key={permission.key}
                              className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 text-sm transition-colors ${
                                checked ? 'border-[color-mix(in_srgb,var(--primary)_40%,transparent)] bg-[var(--primary-glow)]' : 'border-[var(--border-subtle)] hover:border-[var(--border)]'
                              } ${isSystemDraft ? 'cursor-default opacity-80' : ''}`}>
                              <input type="checkbox" className="mt-0.5 accent-[var(--primary)]" disabled={isSystemDraft} checked={checked} onChange={() => togglePermission(permission.key)} />
                              <span className="min-w-0">
                                <span className="block text-[var(--text-primary)]">{permission.label}</span>
                                <span className="block truncate font-mono text-[11px] text-[var(--text-faint)]">{permission.key}</span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  );
                })}
              </div>
            </div>

            {/* Save bar */}
            <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] bg-[var(--surface)] px-5 py-3">
              <span className="text-sm text-[var(--text-muted)]">
                <span className="font-semibold text-[var(--text-primary)]">{draft.permissionKeys.length}</span> of {catalog.length} permissions selected
              </span>
              <div className="flex gap-2">
                <button className="admin-btn admin-btn-ghost" type="button" disabled={busy || isSystemDraft || !draftDirty}
                  onClick={() => (savedRole ? selectRole(savedRole) : setDraft(blankRole()))}>
                  Discard
                </button>
                <button className="admin-btn admin-btn-primary" type="submit" disabled={busy || isSystemDraft || !draftDirty}>
                  <Save size={14} /> {busy ? 'Saving…' : draft.id ? 'Save changes' : 'Create role'}
                </button>
              </div>
            </div>
          </form>
        </div>
      ) : (
        /* ─────────────── Admins tab ─────────────── */
        <section className="admin-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] p-4">
            <div className="w-full sm:w-72"><SearchBox value={adminQuery} onChange={setAdminQuery} placeholder="Search admins by name or email" /></div>
            <p className="text-xs text-[var(--text-muted)]">Toggle roles on an admin, then save that row. Roles that manage platform access can only go to CMS Owners.</p>
          </div>
          <div className="admin-table-wrap overflow-x-auto">
            <table className="admin-table w-full">
              <thead>
                <tr><th>Admin</th><th>CMS role</th><th>Status</th><th className="min-w-[280px]">Portal roles</th><th className="w-28" /></tr>
              </thead>
              <tbody>
                {filteredAdmins.map((item) => {
                  const selected = roleSelections[item.id] ?? [];
                  const dirty = !sameSet(selected, item.roles.map((r) => r.id));
                  return (
                    <tr key={item.id} className={item.isActive ? '' : 'opacity-60'}>
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--primary-glow)] text-xs font-semibold text-[var(--primary)]">{initials(item.name)}</div>
                          <div className="min-w-0">
                            <div className="truncate font-medium text-[var(--text-primary)]">{item.name}</div>
                            <div className="truncate text-xs text-[var(--text-muted)]">{item.email}</div>
                            <div className="text-[11px] text-[var(--text-faint)]">{formatLastLogin(item.lastLoginAt)}</div>
                          </div>
                        </div>
                      </td>
                      <td><span className="admin-badge">{item.cmsRole === 'OWNER' && <ShieldCheck size={11} />}{item.cmsRole.charAt(0) + item.cmsRole.slice(1).toLowerCase()}</span></td>
                      <td>
                        <span className="inline-flex items-center gap-1.5 text-sm">
                          <span className={`h-2 w-2 rounded-full ${item.isActive ? 'bg-green-500' : 'bg-[var(--text-faint)]'}`} />
                          {item.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-1.5">
                          {roles.map((role) => {
                            const blocked = item.cmsRole !== 'OWNER' && ownerOnly(role);
                            return (
                              <RoleChip key={role.id} selected={selected.includes(role.id)} disabled={busy || !item.isActive || blocked}
                                title={blocked ? 'Only CMS Owners can hold roles that manage platform access' : undefined}
                                onClick={() => toggleAdminRole(item.id, role.id)}>
                                {role.name}
                              </RoleChip>
                            );
                          })}
                          {!selected.length && <span className="text-xs italic text-[var(--text-faint)]">No portal access</span>}
                        </div>
                      </td>
                      <td className="text-right">
                        {dirty && item.isActive && (
                          <div className="flex justify-end gap-1">
                            <button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" disabled={busy}
                              onClick={() => setRoleSelections((c) => ({ ...c, [item.id]: item.roles.map((r) => r.id) }))}>
                              Undo
                            </button>
                            <button type="button" className="admin-btn admin-btn-primary admin-btn-sm" disabled={busy} onClick={() => void saveAssignments(item)}>
                              <Check size={13} /> Save
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {!filteredAdmins.length && (
                  <tr><td colSpan={5} className="admin-empty">{admins.length ? `No admins match “${adminQuery}”.` : 'No platform admin accounts yet.'}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ─────────────── Add-admin modal ─────────────── */}
      {addOpen && (
        <div className="admin-modal-overlay" onClick={() => !busy && setAddOpen(false)}>
          <div className="admin-modal platform-user-modal" role="dialog" aria-modal="true" aria-labelledby="add-admin-title" onClick={(e) => e.stopPropagation()}>
            <form onSubmit={(e) => void createAdmin(e)}>
              <div className="admin-modal-header">
                <div>
                  <div id="add-admin-title" className="admin-modal-title">Add platform user</div>
                  <p className="text-xs text-[var(--text-muted)]">Assign existing roles or create a role with specific module actions.</p>
                </div>
                <button type="button" className="admin-modal-close" aria-label="Close" disabled={busy} onClick={() => setAddOpen(false)}><X size={16} /></button>
              </div>
              <div className="admin-modal-body flex flex-col gap-4">
                {notice && <NoticeBanner notice={notice} onClose={() => setNotice(null)} />}
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="flex flex-col">
                    <span className="admin-label">Full name</span>
                    <input className="admin-input" required autoFocus value={newAdmin.name} onChange={(e) => setNewAdmin((c) => ({ ...c, name: e.target.value }))} />
                  </label>
                  <label className="flex flex-col">
                    <span className="admin-label">Email</span>
                    <input className="admin-input" type="email" required value={newAdmin.email} onChange={(e) => setNewAdmin((c) => ({ ...c, email: e.target.value }))} />
                  </label>
                </div>
                <label className="template-field">Website CMS workflow role<select className="admin-input" disabled={busy} value={newAdmin.cmsRole} onChange={(event) => { const cmsRole = event.target.value as typeof newAdmin.cmsRole; setNewAdmin((current) => ({ ...current, cmsRole })); if (cmsRole !== 'OWNER') setNewAdminRoleIds((ids) => ids.filter((id) => !roles.find((role) => role.id === id)?.permissionKeys.includes(MANAGE_KEY))); }}><option value="EDITOR">Editor — edit content</option><option value="PUBLISHER">Publisher — review and publish</option><option value="OWNER">Owner — full CMS governance</option></select><span className="text-xs text-[var(--text-muted)]">CMS access still requires a selected role with Website CMS permission. Only Owners can manage platform access.</span></label>
                <label className="flex flex-col">
                  <span className="admin-label">Temporary password</span>
                  <input className="admin-input" type="password" minLength={12} required autoComplete="new-password" value={newAdmin.password} onChange={(e) => setNewAdmin((c) => ({ ...c, password: e.target.value }))} />
                  <span className="text-xs text-[var(--text-faint)]">At least 12 characters. Share it securely; the admin should change it after signing in.</span>
                </label>
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2"><span className="admin-label">Assign roles</span><button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" disabled={busy} onClick={() => setInlineRole(blankRole())}><Plus size={14}/> Create role</button></div>
                  <div className="flex flex-wrap gap-1.5">
                    {roles.map((role) => {
                      const blocked = newAdmin.cmsRole !== 'OWNER' && ownerOnly(role);
                      return (
                        <RoleChip key={role.id} selected={newAdminRoleIds.includes(role.id)} disabled={blocked || busy}
                          title={blocked ? 'Choose CMS Owner to assign access-management roles' : undefined}
                          onClick={() => setNewAdminRoleIds((c) => (c.includes(role.id) ? c.filter((id) => id !== role.id) : [...c, role.id]))}>
                          {role.name}
                        </RoleChip>
                      );
                    })}
                  </div>
                  {inlineRole && <section className="platform-inline-role">
                    <label className="template-field">New role name<input className="admin-input" minLength={2} maxLength={80} disabled={busy} value={inlineRole.name} onChange={(event) => setInlineRole({ ...inlineRole, name: event.target.value })} placeholder="e.g. Email support"/></label>
                    <label className="template-field">Description<input className="admin-input" maxLength={300} disabled={busy} value={inlineRole.description} onChange={(event) => setInlineRole({ ...inlineRole, description: event.target.value })}/></label>
                    <div className="platform-inline-permissions">{Object.entries(permissionGroups).map(([area, permissions]) => <fieldset key={area}><legend>{area}</legend>{permissions.filter((permission) => permission.key !== MANAGE_KEY && permission.key !== 'templates.manage').map((permission) => <label key={permission.key}><input type="checkbox" disabled={busy} checked={inlineRole.permissionKeys.includes(permission.key)} onChange={() => setInlineRole((current) => current ? { ...current, permissionKeys: current.permissionKeys.includes(permission.key) ? current.permissionKeys.filter((key) => key !== permission.key) : [...current.permissionKeys, permission.key] } : null)}/><span>{permission.label}</span></label>)}</fieldset>)}</div>
                    <div className="flex flex-wrap gap-2"><button type="button" className="admin-btn admin-btn-primary admin-btn-sm" disabled={busy || inlineRole.name.trim().length < 2} onClick={() => void createInlineRole()}>Create & assign role</button><button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" disabled={busy} onClick={() => setInlineRole(null)}>Cancel role</button></div>
                  </section>}
                  <details className="platform-permission-summary"><summary>Assigned access · {newUserPermissions.length} permissions across {Object.values(permissionGroups).filter((permissions) => permissions.some((permission) => newUserPermissions.includes(permission.key))).length} modules</summary>{Object.entries(permissionGroups).filter(([, permissions]) => permissions.some((permission) => newUserPermissions.includes(permission.key))).map(([area, permissions]) => <div key={area}><strong>{area}</strong><p>{permissions.filter((permission) => newUserPermissions.includes(permission.key)).map((permission) => permission.label).join(' · ')}</p></div>)}{!newUserPermissions.length && <p>This user will have no module access until you assign a role.</p>}</details>
                  <span className="text-xs text-[var(--text-faint)]">Choose only what they need. Leave empty to create an account with no portal access.</span>
                </div>
              </div>
              <div className="admin-modal-footer justify-end">
                <button className="admin-btn admin-btn-ghost" type="button" disabled={busy} onClick={() => setAddOpen(false)}>Cancel</button>
                <button className="admin-btn admin-btn-primary" type="submit" disabled={busy || Boolean(inlineRole)}><UserPlus size={14} /> {busy ? 'Creating…' : 'Create user'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
