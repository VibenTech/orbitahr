'use client';

import { useMemo } from 'react';
import {
  Activity, BriefcaseBusiness, ChartNoAxesCombined, Check,
  CircleDollarSign, Code2, Files, FolderKanban, LayoutGrid, ShieldCheck,
  UserRound, UsersRound, Clock3,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { TENANT_FEATURE_OPTIONS, type TenantFeatureId } from '@/lib/tenant-features';

type FeatureOption = (typeof TENANT_FEATURE_OPTIONS)[number];

const MODULE_ORDER = [
  'Overview', 'People', 'Time', 'Compensation', 'Talent', 'Hiring', 'Work',
  'Compliance', 'Resources', 'Developer tools',
];

const MODULE_ICONS: Record<string, LucideIcon> = {
  Overview: ChartNoAxesCombined,
  People: UsersRound,
  Time: Clock3,
  Compensation: CircleDollarSign,
  Talent: Activity,
  Hiring: BriefcaseBusiness,
  Work: FolderKanban,
  Compliance: ShieldCheck,
  Resources: Files,
  'Developer tools': Code2,
};

interface Props {
  selected: string[];
  onChange?: (features: string[]) => void;
  options?: readonly FeatureOption[];
  description?: string;
  viewOnly?: boolean;
  hideHeading?: boolean;
}

export function FeatureModuleSelector({
  selected,
  onChange,
  options = TENANT_FEATURE_OPTIONS,
  description = 'Choose which modules this workspace can access. These settings control the tenant navigation.',
  viewOnly = false,
  hideHeading = false,
}: Props) {
  const modules = useMemo(() => {
    const groups = new Map<string, FeatureOption[]>();
    for (const option of options) {
      const list = groups.get(option.module) ?? [];
      list.push(option);
      groups.set(option.module, list);
    }
    return [...groups.entries()].sort(([a], [b]) => {
      const ai = MODULE_ORDER.indexOf(a);
      const bi = MODULE_ORDER.indexOf(b);
      return (ai < 0 ? MODULE_ORDER.length : ai) - (bi < 0 ? MODULE_ORDER.length : bi);
    }).filter(([, features]) => !viewOnly || features.some(({ id }) => selected.includes(id)));
  }, [options, selected, viewOnly]);

  const allIds = options.map(({ id }) => id);
  const optionIds = new Set<string>(allIds);
  const toggleFeature = (id: TenantFeatureId) => {
    onChange?.(selected.includes(id)
      ? selected.filter((feature) => feature !== id)
      : [...selected, id]);
  };

  const setModule = (ids: string[], enabled: boolean) => {
    const idSet = new Set(ids);
    onChange?.(enabled
      ? [...new Set([...selected, ...ids])]
      : selected.filter((id) => !idSet.has(id)));
  };

  return (
    <section className="feature-selector" aria-labelledby="feature-selector-title">
      {!hideHeading && <div className="feature-selector-heading">
        <div>
          <div className="feature-selector-title-row">
            <h3 id="feature-selector-title">Features</h3>
            <span className="feature-selector-total">{selected.filter((id) => optionIds.has(id)).length} of {allIds.length} enabled</span>
          </div>
          <p>{description}</p>
        </div>
        <div className="feature-selector-actions">
          <button type="button" className="admin-btn admin-btn-ghost" onClick={() => onChange?.([...allIds])}>Enable all</button>
          <button type="button" className="admin-btn admin-btn-ghost" onClick={() => onChange?.([])}>Clear all</button>
        </div>
      </div>}

      <div className="feature-module-grid">
        {modules.map(([module, features]) => {
          const enabledCount = features.filter(({ id }) => selected.includes(id)).length;
          const Icon = MODULE_ICONS[module] ?? LayoutGrid;
          const allEnabled = enabledCount === features.length;
          return (
            <section className="feature-module" key={module} aria-label={`${module} module`}>
              <header className="feature-module-header">
                <div className="feature-module-name">
                  <span className="feature-module-icon"><Icon size={16} aria-hidden="true" /></span>
                  <div>
                    <h4>{module}</h4>
                    <span>{viewOnly ? `${enabledCount} enabled` : `${enabledCount} of ${features.length} enabled`}</span>
                  </div>
                </div>
                {!viewOnly && <button
                  type="button"
                  className="feature-module-action"
                  onClick={() => setModule(features.map(({ id }) => id), !allEnabled)}
                  aria-label={`${allEnabled ? 'Clear' : 'Enable'} all ${module} features`}
                >
                  {allEnabled ? 'Clear' : 'Enable'}
                </button>}
              </header>
              <div className={`feature-module-options${viewOnly ? ' is-readonly' : ''}`}>
                {features.filter((feature) => !viewOnly || selected.includes(feature.id)).map((feature) => {
                  const active = selected.includes(feature.id);
                  if (viewOnly) {
                    return <span className="feature-readonly-chip" key={feature.id}>{feature.label}</span>;
                  }
                  return (
                    <button
                      key={feature.id}
                      type="button"
                      className={`feature-option${active ? ' is-enabled' : ''}`}
                      onClick={() => toggleFeature(feature.id)}
                      aria-pressed={active}
                      title={feature.hint ?? feature.label}
                    >
                      <span className="feature-option-check" aria-hidden="true">{active && <Check size={13} strokeWidth={2.5} />}</span>
                      <span className="feature-option-copy">
                        <span className="feature-option-label">{feature.label}</span>
                        {feature.hint && <span className="feature-option-hint">{feature.hint}</span>}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </section>
  );
}
