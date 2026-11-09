'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { api, type CmsMediaAsset, type StorageOverview } from '@/lib/api';
import { useHasPlatformPermission } from '@/lib/auth-store';
import { HardDrive, Image, Users, Search, RefreshCw, ExternalLink, Copy, Save, ShieldCheck } from 'lucide-react';

type Tab = 'website' | 'tenants' | 'limits';
const gb = 1024 ** 3;
const formatBytes = (value: number | string) => {
  const bytes = Number(value);
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'GB', 'TB'];
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / (1024 ** index)).toFixed(index > 0 ? 1 : 0)} ${units[index]}`;
};
const storagePercent = (usedBytes: string, limitBytes: string | null) => limitBytes ? Math.min(100, Math.round((Number(usedBytes) / Number(limitBytes)) * 100)) : null;

export default function StoragePage() {
  const canView = useHasPlatformPermission('storage.view');
  const canManage = useHasPlatformPermission('storage.manage_limits');
  const canViewTenantMedia = useHasPlatformPermission('storage.view_tenant_media');
  const [tab, setTab] = useState<Tab>('website');
  const [overview, setOverview] = useState<StorageOverview | null>(null);
  const [assets, setAssets] = useState<CmsMediaAsset[]>([]);
  const [selectedTenant, setSelectedTenant] = useState('');
  const [tenantObjects, setTenantObjects] = useState<Awaited<ReturnType<typeof api.getTenantStorageObjects>> | null>(null);
  const [query, setQuery] = useState('');
  const [tenantLoading, setTenantLoading] = useState(false);
  const [planGb, setPlanGb] = useState<Record<string, string>>({});
  const [tenantGb, setTenantGb] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ error: boolean; message: string } | null>(null);
  const filteredAssets = useMemo(() => assets.filter((asset) => `${asset.filename} ${asset.altText}`.toLowerCase().includes(query.toLowerCase())), [assets, query]);
  const filteredTenants = useMemo(() => overview?.tenants.filter((tenant) => `${tenant.name} ${tenant.slug}`.toLowerCase().includes(query.toLowerCase())) ?? [], [overview, query]);
  const filteredObjects = useMemo(() => tenantObjects?.objects.filter((object) => `${object.filename} ${object.category}`.toLowerCase().includes(query.toLowerCase())) ?? [], [tenantObjects, query]);

  useEffect(() => { if (canView) void load(); else setLoading(false); }, [canView]);
  async function load() {
    setLoading(true); setNotice(null);
    try {
      const [summary, media] = await Promise.all([api.getStorageOverview(), api.getStorageWebsiteMedia()]);
      setOverview(summary); setAssets(media);
      setPlanGb(Object.fromEntries(summary.plans.map((plan) => [plan.plan, plan.limitBytes === null ? '' : (Number(plan.limitBytes) / gb).toString()])));
      if (selectedTenant && summary.tenants.some((tenant) => tenant.id === selectedTenant)) {
        const selected = summary.tenants.find((tenant) => tenant.id === selectedTenant);
        setTenantGb(selected?.overrideLimitBytes ? (Number(selected.overrideLimitBytes) / gb).toString() : '');
        await loadTenant(selectedTenant);
      } else if (summary.tenants[0]) { setSelectedTenant(summary.tenants[0].id); setTenantGb(''); await loadTenant(summary.tenants[0].id); }
    } catch (error) { setNotice({ error: true, message: error instanceof Error ? error.message : 'Could not load storage.' }); }
    finally { setLoading(false); }
  }
  async function loadTenant(id: string) {
    setSelectedTenant(id); setTenantObjects(null); setTenantLoading(true);
    try { setTenantObjects(await api.getTenantStorageObjects(id)); }
    catch (error) { setNotice({ error: true, message: error instanceof Error ? error.message : 'Could not load tenant media.' }); }
    finally { setTenantLoading(false); }
  }
  async function savePlan(plan: string) {
    setBusy(true); setNotice(null);
    try { const value = planGb[plan]?.trim(); await api.updatePlanStorageLimit(plan, value ? String(Math.round(Number(value) * gb)) : null); await load(); setNotice({ error: false, message: `${plan} plan storage limit saved.` }); }
    catch (error) { setNotice({ error: true, message: error instanceof Error ? error.message : 'Could not save the plan limit.' }); }
    finally { setBusy(false); }
  }
  async function saveTenantLimit() {
    if (!selectedTenant) return;
    setBusy(true); setNotice(null);
    try { await api.updateTenantStorageLimit(selectedTenant, tenantGb.trim() ? String(Math.round(Number(tenantGb) * gb)) : null); await load(); setNotice({ error: false, message: 'Tenant storage override saved.' }); }
    catch (error) { setNotice({ error: true, message: error instanceof Error ? error.message : 'Could not save the tenant override.' }); }
    finally { setBusy(false); }
  }
  async function viewObject(objectKey: string) {
    if (!selectedTenant) return;
    try { window.open(api.getTenantStorageObjectUrl(selectedTenant, objectKey), '_blank', 'noopener,noreferrer'); }
    catch (error) { setNotice({ error: true, message: error instanceof Error ? error.message : 'Could not open this file.' }); }
  }

  if (!canView) return <div className="admin-page-container"><div className="admin-empty">You don’t have permission to view storage.</div></div>;
  return <div className="admin-page-container">
    <div className="admin-page-header"><div><h1 className="admin-page-title">Storage</h1><p className="admin-page-sub">Browse shared CMS media, inspect tenant MinIO files, and set tenant storage quotas.</p></div><button type="button" className="admin-btn admin-btn-secondary" onClick={() => void load()} disabled={loading}><RefreshCw size={15} className={loading ? 'admin-spin' : ''}/> Refresh</button></div>
    {notice && <div role={notice.error ? 'alert' : 'status'} className={notice.error ? 'admin-alert-error' : 'admin-alert-success'}>{notice.message}</div>}
    <div className="storage-summary"><article className="admin-card"><Image size={18}/><span>Website media</span><strong>{formatBytes(overview?.websiteMedia.usedBytes ?? 0)}</strong><small>{overview?.websiteMedia.assetCount ?? 0} CMS assets · separate from tenant quotas</small></article><article className="admin-card"><Users size={18}/><span>Tenant workspaces</span><strong>{overview?.tenants.length ?? 0}</strong><small>Tenant prefixes only are included in quota usage</small></article><article className="admin-card"><HardDrive size={18}/><span>Inventory source</span><strong>{overview?.tenantMediaAvailable ? 'MinIO live' : 'Usage ledger'}</strong><small>{overview?.tenantMediaAvailable ? 'Current bucket object scan' : 'MinIO scan unavailable'}</small></article></div>
    <section className="admin-card storage-workspace"><div className="storage-tabs" role="tablist" aria-label="Storage sections"><button type="button" role="tab" aria-selected={tab === 'website'} className={tab === 'website' ? 'active' : ''} onClick={() => setTab('website')}><Image size={15}/> Website media</button>{canViewTenantMedia && <button type="button" role="tab" aria-selected={tab === 'tenants'} className={tab === 'tenants' ? 'active' : ''} onClick={() => setTab('tenants')}><Users size={15}/> Tenant media</button>}<button type="button" role="tab" aria-selected={tab === 'limits'} className={tab === 'limits' ? 'active' : ''} onClick={() => setTab('limits')}><ShieldCheck size={15}/> Quotas & limits</button></div>
      <div className="storage-panel">
        {tab !== 'limits' && <label className="storage-search"><Search size={16}/><input className="admin-input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={tab === 'website' ? 'Search CMS media by filename or alt text' : 'Search tenants by name or slug'} aria-label="Search storage"/></label>}
        {tab === 'website' && <><div className="storage-panel-heading"><div><h2>Shared website media library</h2><p>These are the same CMS media records used by the website and page editor. Referenced assets remain protected from deletion.</p></div><Link className="admin-btn admin-btn-secondary" href="/website-cms/media">Manage in CMS <ExternalLink size={14}/></Link></div>{filteredAssets.length ? <div className="storage-media-grid">{filteredAssets.map((asset) => <article className="storage-media-card" key={asset.id}><img src={asset.previewUrl ?? asset.url} alt={asset.altText} loading="lazy"/><div><strong title={asset.filename}>{asset.filename}</strong><small>{formatBytes(asset.sizeBytes)} · {asset.mimeType}</small><button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => void navigator.clipboard.writeText(new URL(asset.url, window.location.origin).toString()).then(() => setNotice({ error: false, message: 'Website asset URL copied.' })).catch(() => setNotice({ error: true, message: 'Could not copy the asset URL.' }))}><Copy size={14}/> Copy URL</button></div></article>)}</div> : <div className="admin-empty">No website media matches that search.</div>}</>}
        {tab === 'tenants' && <><div className="storage-panel-heading"><div><h2>Tenant media · view only</h2><p>Files are opened through a permission checked application route. This view does not allow upload, edit, or delete.</p></div><label className="storage-tenant-picker">Tenant workspace<select className="admin-input storage-tenant-select" aria-label="Select tenant" disabled={loading || !filteredTenants.length} value={filteredTenants.some((tenant) => tenant.id === selectedTenant) ? selectedTenant : ''} onChange={(event) => void loadTenant(event.target.value)}><option value="" disabled>{loading ? 'Loading tenants…' : filteredTenants.length ? 'Select a tenant' : query ? 'No matching tenants' : 'No tenants available'}</option>{filteredTenants.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.name} ({tenant.slug})</option>)}</select></label></div>{tenantObjects ? <><div className="storage-tenant-usage"><span>{tenantObjects.tenant.name}</span><strong>{formatBytes(overview?.tenants.find((tenant) => tenant.id === selectedTenant)?.usedBytes ?? 0)} used</strong><span>{tenantObjects.objects.length} objects · {overview?.tenants.find((tenant) => tenant.id === selectedTenant)?.plan}</span></div>{filteredObjects.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>File</th><th>Category</th><th>Size</th><th>Last modified</th><th>Access</th></tr></thead><tbody>{filteredObjects.map((object) => <tr key={object.objectKey}><td className="storage-file-name" title={object.objectKey}>{object.filename}</td><td>{object.category}</td><td>{formatBytes(object.sizeBytes)}</td><td>{object.lastModified ? new Date(object.lastModified).toLocaleString() : '—'}</td><td><button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => void viewObject(object.objectKey)}><ExternalLink size={14}/> View</button></td></tr>)}</tbody></table></div> : <div className="admin-empty">No tenant media matches that search.</div>}</> : <div className="storage-inventory-state" role="status">{loading || tenantLoading ? <><RefreshCw size={18} className="admin-spin"/><span>Loading tenant inventory…</span></> : <><HardDrive size={24}/><strong>{selectedTenant ? 'Tenant inventory unavailable' : 'No tenant workspace selected'}</strong><span>{selectedTenant ? 'Refresh to try loading these files again.' : 'Tenant files will appear here when a workspace is available.'}</span></>}</div>}</>}
        {tab === 'limits' && <><div className="storage-panel-heading"><div><h2>Plan storage limits</h2><p>Tenant files in MinIO prefixes count toward these limits. Website CMS media stays outside tenant quotas.</p></div></div><div className="storage-default-note"><ShieldCheck size={16}/><span>Defaults: Free 5 GB · Starter 50 GB · Professional 500 GB · Growth 500 GB · Enterprise uncapped. Configurable warnings show at 80% and 95% usage.</span></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Plan</th><th>Default storage limit</th><th>Current setting</th><th>Action</th></tr></thead><tbody>{overview?.plans.map((plan) => <tr key={plan.plan}><td><strong>{plan.plan}</strong></td><td>{plan.plan === 'ENTERPRISE' ? 'Contract / custom' : plan.plan === 'FREE' ? '5 GB proposed default' : plan.plan === 'STARTER' ? '50 GB' : '500 GB'}</td><td><label className="storage-limit-input"><input className="admin-input" type="number" min="0" step="1" value={planGb[plan.plan] ?? ''} disabled={!canManage} onChange={(event) => setPlanGb((current) => ({ ...current, [plan.plan]: event.target.value }))} placeholder="Uncapped"/><span>{planGb[plan.plan] ? 'GB' : 'Uncapped'}</span></label></td><td>{canManage && <button type="button" className="admin-btn admin-btn-secondary admin-btn-sm" disabled={busy} onClick={() => void savePlan(plan.plan)}><Save size={14}/> Save</button>}</td></tr>)}</tbody></table></div><h3 className="storage-usage-title">Tenant usage</h3><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Tenant</th><th>Plan</th><th>Objects</th><th>Usage</th></tr></thead><tbody>{overview?.tenants.map((tenant) => { const percent = storagePercent(tenant.usedBytes, tenant.limitBytes); const warning = percent !== null && percent >= 95 ? 'critical' : percent !== null && percent >= 80 ? 'warning' : ''; return <tr key={tenant.id}><td>{tenant.name}</td><td>{tenant.plan}</td><td>{tenant.objectCount}</td><td><div className={`storage-usage-cell ${warning}`}><div className="storage-usage-label"><strong>{formatBytes(tenant.usedBytes)}</strong><span>{tenant.limitBytes ? `${percent}% of ${formatBytes(tenant.limitBytes)}` : 'Uncapped'}</span></div>{percent !== null && <div className="storage-usage-track" role="progressbar" aria-label={`${tenant.name} storage usage`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span style={{ width: `${percent}%` }}/></div>}{warning && <small>{warning === 'critical' ? 'Critical: at least 95% used' : 'Warning: at least 80% used'}</small>}</div></td></tr>; })}</tbody></table></div><div className="storage-override"><div><h3>Tenant override</h3><p>Set a tenant specific cap. Leave blank to inherit its plan limit.</p></div><select className="admin-input" aria-label="Tenant for quota override" value={selectedTenant} onChange={(event) => { setSelectedTenant(event.target.value); const row = overview?.tenants.find((tenant) => tenant.id === event.target.value); setTenantGb(row?.overrideLimitBytes ? (Number(row.overrideLimitBytes) / gb).toString() : ''); }}><option value="">Select tenant</option>{overview?.tenants.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.name}</option>)}</select><label className="storage-limit-input"><input className="admin-input" type="number" min="0" step="1" value={tenantGb} disabled={!canManage || !selectedTenant} onChange={(event) => setTenantGb(event.target.value)} placeholder="Inherit plan"/><span>{tenantGb ? 'GB' : 'Inherit'}</span></label>{canManage && <button type="button" className="admin-btn admin-btn-primary" disabled={busy || !selectedTenant} onClick={() => void saveTenantLimit()}><Save size={15}/> Save override</button>}</div><p className="storage-enforcement-note">At the limit, new uploads are rejected with an actionable quota error. Existing files stay in place if a plan is downgraded; admins can review tenant files in the Tenant media tab.</p></>}
      </div>
    </section>
  </div>;
}
