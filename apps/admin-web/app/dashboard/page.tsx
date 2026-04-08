'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Shell } from '@/components/shell';
import { api, type Metrics } from '@/lib/api';
import {
  Building2,
  Users,
  InboxIcon,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';

function StatCard({
  label,
  value,
  icon: Icon,
  color,
  sub,
}: {
  label: string;
  value: number | string;
  icon: React.ElementType;
  color: string;
  sub?: string;
}) {
  return (
    <div className="bg-white rounded-xl border p-5 flex items-start gap-4">
      <div className={`p-2 rounded-lg ${color}`}>
        <Icon className="h-5 w-5 text-white" />
      </div>
      <div>
        <div className="text-2xl font-bold text-gray-900">{value}</div>
        <div className="text-sm text-gray-500">{label}</div>
        {sub && <div className="text-xs text-gray-400 mt-0.5">{sub}</div>}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<Metrics>('/api/platform/metrics')
      .then(setMetrics)
      .catch(() => setError('Failed to load metrics'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Shell>
      <div className="max-w-5xl mx-auto space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Platform Overview</h1>
          <p className="text-sm text-gray-500 mt-1">Real-time metrics across all tenants.</p>
        </div>

        {loading && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="bg-white rounded-xl border p-5 h-24 animate-pulse" />
            ))}
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg p-4">
            <AlertTriangle className="h-4 w-4 flex-shrink-0" />
            {error}
          </div>
        )}

        {metrics && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard
                label="Total Tenants"
                value={metrics.tenants.total}
                icon={Building2}
                color="bg-blue-500"
                sub={`${metrics.tenants.active} active`}
              />
              <StatCard
                label="Active Users"
                value={metrics.users.total}
                icon={Users}
                color="bg-green-500"
              />
              <StatCard
                label="On Trial"
                value={metrics.tenants.trial}
                icon={TrendingUp}
                color="bg-orange-500"
              />
              <StatCard
                label="Pending Demos"
                value={metrics.demoRequests.pending}
                icon={InboxIcon}
                color="bg-purple-500"
              />
            </div>

            {/* Plan breakdown */}
            <div className="bg-white rounded-xl border p-6">
              <h2 className="text-base font-semibold text-gray-900 mb-4">Tenants by Plan</h2>
              <div className="space-y-3">
                {metrics.planBreakdown.length === 0 && (
                  <p className="text-sm text-gray-400">No tenants yet.</p>
                )}
                {metrics.planBreakdown.map(({ plan, count }) => {
                  const pct = metrics.tenants.total
                    ? Math.round((count / metrics.tenants.total) * 100)
                    : 0;
                  return (
                    <div key={plan}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="font-medium text-gray-700 capitalize">
                          {plan.toLowerCase()}
                        </span>
                        <span className="text-gray-500">
                          {count} tenant{count !== 1 ? 's' : ''} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full bg-gray-100 rounded-full h-2">
                        <div
                          className="bg-blue-500 h-2 rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Health summary */}
            <div className="bg-white rounded-xl border p-6">
              <h2 className="text-base font-semibold text-gray-900 mb-4">Health</h2>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  {metrics.tenants.suspended === 0 ? (
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-orange-500" />
                  )}
                  <span className="text-gray-700">
                    {metrics.tenants.suspended === 0
                      ? 'All tenants active'
                      : `${metrics.tenants.suspended} tenant(s) suspended`}
                  </span>
                  {metrics.tenants.suspended > 0 && (
                    <Link
                      href="/tenants?filter=suspended"
                      className="text-blue-600 hover:underline text-xs ml-auto"
                    >
                      View
                    </Link>
                  )}
                </div>
                <div className="flex items-center gap-2 text-sm">
                  {metrics.demoRequests.pending === 0 ? (
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-orange-500" />
                  )}
                  <span className="text-gray-700">
                    {metrics.demoRequests.pending === 0
                      ? 'No pending demo requests'
                      : `${metrics.demoRequests.pending} demo request(s) awaiting review`}
                  </span>
                  {metrics.demoRequests.pending > 0 && (
                    <Link
                      href="/demo-requests"
                      className="text-blue-600 hover:underline text-xs ml-auto"
                    >
                      Review
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </Shell>
  );
}
