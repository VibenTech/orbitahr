'use client';

import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { api, type PlatformAdminAccess, type PlatformPermissionDefinition, type PlatformRole } from '@/lib/api';
import { useAuthStore } from '@/lib/auth-store';
import { Check, LockKeyhole, Plus, Save, Shield, Trash2, UserPlus } from 'lucide-react';

type RoleDraft = { id?: string; name: string; description: string; permissionKeys: string[] };
const blankRole = (): RoleDraft => ({ name: '', description: '', permissionKeys: [] });

export default function PlatformAccessPage() {
  const admin = useAuthStore((state) => state.admin);
  const [roles, setRoles] = useState<PlatformRole[]>([]);
  const [admins, setAdmins] = useState<PlatformAdminAccess[]>([]);
  const [catalog, setCatalog] = useState<PlatformPermissionDefinition[]>([]);
  const [draft, setDraft] = useState<RoleDraft>(blankRole());
  const [roleSelections, setRoleSelections] = useState<Record<string, string[]>>({});
  const [newAdmin, setNewAdmin] = useState({ name: '', email: '', password: '' });
  const [newAdminRoleIds, setNewAdminRoleIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const canManage = admin?.cmsRole === 'OWNER' && admin.permissions?.includes('platform_access.manage');

  async function load() {
    setError('');
    const [nextRoles, nextAdmins, nextCatalog] = await Promise.all([
      api.getPlatformRoles(), api.getPlatformAdminsAccess(), api.getPlatformAccessCatalog(),
    ]);
    setRoles(nextRoles);
    setAdmins(nextAdmins);
    setCatalog(nextCatalog);
    setRoleSelections(Object.fromEntries(nextAdmins.map((item) => [item.id, item.roles.map((role) => role.id)])));
  }

  useEffect(() => { if (canManage) void load().catch((reason: Error) => setError(reason.message)); }, [canManage]);

  const permissionGroups = useMemo(() => catalog.reduce<Record<string, PlatformPermissionDefinition[]>>((groups, permission) => {
    (groups[permission.area] ??= []).push(permission);
    return groups;
  }, {}), [catalog]);

  function editRole(role: PlatformRole) {
    setDraft({ id: role.id, name: role.name, description: role.description ?? '', permissionKeys: [...role.permissionKeys] });
    setMessage(''); setError('');
  }

  function togglePermission(key: string) {
    setDraft((current) => ({ ...current, permissionKeys: current.permissionKeys.includes(key)
      ? current.permissionKeys.filter((item) => item !== key)
      : [...current.permissionKeys, key] }));
  }

  async function saveRole(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const payload = { name: draft.name, description: draft.description, permissionKeys: draft.permissionKeys };
      const saved = draft.id ? await api.updatePlatformRole(draft.id, payload) : await api.createPlatformRole(payload);
      await load();
      setDraft({ id: saved.id, name: saved.name, description: saved.description ?? '', permissionKeys: saved.permissionKeys });
      setMessage(draft.id ? 'Role changes saved.' : 'Role created.');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save role.'); }
    finally { setBusy(false); }
  }

  async function deleteRole(role: PlatformRole) {
    if (busy || role.isSystem || role.assignedCount) return;
    if (!window.confirm(`Delete the unassigned role “${role.name}”?`)) return;
    setBusy(true); setError(''); setMessage('');
    try {
      await api.deletePlatformRole(role.id);
      if (draft.id === role.id) setDraft(blankRole());
      await load(); setMessage('Role deleted.');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not delete role.'); }
    finally { setBusy(false); }
  }

  async function saveAssignments(target: PlatformAdminAccess) {
    if (busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      await api.updatePlatformAdminRoles(target.id, roleSelections[target.id] ?? []);
      await load(); setMessage(`Portal roles updated for ${target.name}.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not update portal roles.'); }
    finally { setBusy(false); }
  }

  async function createAdmin(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      await api.createPlatformAdmin({ ...newAdmin, roleIds: newAdminRoleIds });
      setNewAdmin({ name: '', email: '', password: '' });
      setNewAdminRoleIds([]);
      await load(); setMessage('Platform admin created. The selected portal roles are now active.');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not create platform admin.'); }
    finally { setBusy(false); }
  }

  if (!canManage) return <div className="admin-page-container"><section className="admin-card"><div className="admin-card-body"><h1 className="admin-page-title">Platform Access</h1><p className="admin-page-sub">A CMS Owner with platform access management permission is required to manage portal roles.</p></div></section></div>;

  return <div className="admin-page-container">
    <div className="admin-page-header"><div><h1 className="admin-page-title">Platform Access</h1><p className="admin-page-sub">Configure access to platform tools and assign roles to platform admins.</p></div></div>
    {message && <div className="admin-card" role="status"><div className="admin-card-body">{message}</div></div>}
    {error && <div className="admin-card" role="alert"><div className="admin-card-body" style={{ color: 'var(--danger, #b42318)' }}>{error}</div></div>}

    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 0.8fr) minmax(420px, 1.4fr)', gap: '1rem', alignItems: 'start' }}>
      <section className="admin-card">
        <div className="admin-card-header"><span className="admin-card-title">Portal roles</span><button className="admin-btn admin-btn-primary admin-btn-sm" type="button" onClick={() => { setDraft(blankRole()); setMessage(''); }}><Plus size={14} /> New role</button></div>
        <div className="admin-card-body" style={{ display: 'grid', gap: '.6rem' }}>
          {roles.map((role) => <article key={role.id} style={{ border: '1px solid var(--border, #d8dee8)', borderRadius: 10, padding: '.8rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '.5rem', alignItems: 'start' }}>
              <div><strong>{role.name}</strong>{role.isSystem && <span className="admin-badge" style={{ marginLeft: '.4rem' }}>System</span>}<p className="admin-page-sub">{role.description || `${role.permissionKeys.length} permissions · ${role.assignedCount ?? 0} assigned`}</p></div>
              <div style={{ display: 'flex', gap: '.25rem' }}>
                <button className="admin-btn admin-btn-ghost admin-btn-sm" type="button" onClick={() => editRole(role)}><Shield size={13} /> Edit</button>
                {!role.isSystem && <button className="admin-btn admin-btn-ghost admin-btn-sm" type="button" disabled={busy || Boolean(role.assignedCount)} title={role.assignedCount ? 'Unassign the role first' : 'Delete role'} onClick={() => void deleteRole(role)}><Trash2 size={13} /></button>}
              </div>
            </div>
          </article>)}
        </div>
      </section>

      <form className="admin-card" onSubmit={(event) => void saveRole(event)}>
        <div className="admin-card-header"><span className="admin-card-title">{draft.id ? 'Edit role' : 'Create role'}</span><span className="admin-page-sub">{draft.id && roles.find((role) => role.id === draft.id)?.isSystem ? <><LockKeyhole size={13} /> System role is read-only</> : 'Choose the exact actions this role can perform.'}</span></div>
        <div className="admin-card-body" style={{ display: 'grid', gap: '1rem' }}>
          <div className="cms-grid-2">
            <label className="cms-field"><span>Role name</span><input className="admin-input" required minLength={2} maxLength={80} disabled={Boolean(draft.id && roles.find((role) => role.id === draft.id)?.isSystem)} value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} /></label>
            <label className="cms-field"><span>Description</span><input className="admin-input" maxLength={300} disabled={Boolean(draft.id && roles.find((role) => role.id === draft.id)?.isSystem)} value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} /></label>
          </div>
          <div style={{ display: 'grid', gap: '.7rem', maxHeight: 540, overflow: 'auto' }}>
            {Object.entries(permissionGroups).map(([area, permissions]) => <fieldset key={area} style={{ border: '1px solid var(--border, #d8dee8)', borderRadius: 10, padding: '.75rem' }}>
              <legend style={{ padding: '0 .35rem', fontWeight: 700 }}>{area}</legend>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: '.45rem .8rem' }}>
                {permissions.map((permission) => <label key={permission.key} style={{ display: 'flex', gap: '.45rem', alignItems: 'start', fontSize: '.85rem' }}>
                  <input type="checkbox" disabled={Boolean(draft.id && roles.find((role) => role.id === draft.id)?.isSystem)} checked={draft.permissionKeys.includes(permission.key)} onChange={() => togglePermission(permission.key)} />
                  <span>{permission.label}</span>
                </label>)}
              </div>
            </fieldset>)}
          </div>
          <div style={{ display: 'flex', justifyContent: 'end', gap: '.5rem' }}>
            <button className="admin-btn admin-btn-ghost" type="button" disabled={busy} onClick={() => setDraft(blankRole())}>Clear</button>
            <button className="admin-btn admin-btn-primary" type="submit" disabled={busy || Boolean(draft.id && roles.find((role) => role.id === draft.id)?.isSystem)}><Save size={14} /> {busy ? 'Saving…' : 'Save role'}</button>
          </div>
        </div>
      </form>
    </div>

    <section className="admin-card" style={{ marginTop: '1rem' }}>
      <div className="admin-card-header"><span className="admin-card-title">Platform admins and role assignments</span></div>
      <div className="admin-card-body" style={{ overflowX: 'auto' }}>
        <table className="admin-table" style={{ width: '100%' }}><thead><tr><th>Admin</th><th>CMS workflow role</th><th>Account</th><th>Portal roles</th><th /></tr></thead><tbody>
          {admins.map((item) => <tr key={item.id}>
            <td><strong>{item.name}</strong><br /><small>{item.email}</small></td>
            <td>{item.cmsRole}</td><td>{item.isActive ? 'Active' : 'Inactive'}</td>
            <td><select className="admin-input" multiple value={roleSelections[item.id] ?? []} disabled={busy || !item.isActive} aria-label={`Portal roles for ${item.name}`} onChange={(event) => setRoleSelections((current) => ({ ...current, [item.id]: Array.from(event.target.selectedOptions, (option) => option.value) }))} style={{ minWidth: 200, minHeight: 72 }}>
              {roles.map((role) => <option key={role.id} value={role.id} disabled={item.cmsRole !== 'OWNER' && role.permissionKeys.includes('platform_access.manage')}>{role.name}</option>)}
            </select></td>
            <td><button className="admin-btn admin-btn-secondary admin-btn-sm" type="button" disabled={busy || !item.isActive} onClick={() => void saveAssignments(item)}><Check size={13} /> Save</button></td>
          </tr>)}
          {!admins.length && <tr><td colSpan={5}>No platform admin accounts found.</td></tr>}
        </tbody></table>
      </div>
    </section>

    <section className="admin-card" style={{ marginTop: '1rem' }}>
      <div className="admin-card-header"><span className="admin-card-title"><UserPlus size={16} /> Add platform admin</span></div>
      <form className="admin-card-body" onSubmit={(event) => void createAdmin(event)}>
        <div className="cms-grid-2"><label className="cms-field"><span>Name</span><input className="admin-input" required value={newAdmin.name} onChange={(event) => setNewAdmin((current) => ({ ...current, name: event.target.value }))} /></label><label className="cms-field"><span>Email</span><input className="admin-input" type="email" required value={newAdmin.email} onChange={(event) => setNewAdmin((current) => ({ ...current, email: event.target.value }))} /></label><label className="cms-field"><span>Temporary password</span><input className="admin-input" type="password" minLength={12} required value={newAdmin.password} onChange={(event) => setNewAdmin((current) => ({ ...current, password: event.target.value }))} /></label></div>
        <fieldset style={{ border: '1px solid var(--border, #d8dee8)', borderRadius: 10, padding: '.75rem', margin: '0 0 1rem' }}><legend style={{ padding: '0 .35rem', fontWeight: 700 }}>Starting portal roles</legend><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: '.45rem .8rem' }}>{roles.map((role) => <label key={role.id} style={{ display: 'flex', alignItems: 'center', gap: '.45rem', fontSize: '.85rem' }}><input type="checkbox" disabled={role.permissionKeys.includes('platform_access.manage')} checked={newAdminRoleIds.includes(role.id)} onChange={() => setNewAdminRoleIds((current) => current.includes(role.id) ? current.filter((id) => id !== role.id) : [...current, role.id])} />{role.name}{role.permissionKeys.includes('platform_access.manage') && <small>(CMS Owner required)</small>}</label>)}</div></fieldset>
        <p className="admin-page-sub">New accounts default to CMS Editor. Choose only the portal roles they need; leave this empty to create an account with no portal grants.</p>
        <button className="admin-btn admin-btn-primary" type="submit" disabled={busy}><UserPlus size={14} /> Create admin</button>
      </form>
    </section>
  </div>;
}
