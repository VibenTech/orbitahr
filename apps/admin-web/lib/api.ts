async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const res = await fetch(path, {
    ...options,
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (res.status === 401) {
    if (typeof window !== 'undefined' && !window.location.pathname.endsWith('/login')) {
      window.location.href = '/login';
    }
    throw new Error('Unauthorized');
  }

  const raw = await res.text();
  let parsed: unknown = undefined;
  if (raw) {
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch {
      parsed = undefined;
    }
  }

  if (!res.ok) {
    const body = (parsed ?? {}) as {
      error?: string;
      message?: string;
      success?: boolean;
    };
    throw new Error(body.message || body.error || `HTTP ${res.status}`);
  }

  if (
    parsed &&
    typeof parsed === 'object' &&
    !Array.isArray(parsed) &&
    'success' in parsed &&
    (parsed as { success?: unknown }).success === true &&
    'data' in parsed
  ) {
    return (parsed as { data: T }).data;
  }

  return parsed as T;
}

export interface PlatformAdmin {
  id: string;
  email: string;
  name: string;
}

export interface PublicJob {
  id: string;
  title: string;
  description: string;
  department: string;
  location: string;
  type: string;
  isRemote: boolean;
  salaryRange?: string;
  postedAt: string;
  requirements?: string;
  benefits?: string;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PUT', body: JSON.stringify(body) }),
  delete: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'DELETE', ...(body !== undefined && { body: JSON.stringify(body) }) }),

  // ── Public Jobs ───────────────────────────────────────────────────────────
  getPublicJobs: () => request<PublicJob[]>('/api/public/jobs/v1/listings?tenant=worksyncpro'),
  getPublicJob: (id: string) => request<PublicJob>(`/api/public/jobs/v1/listings/${encodeURIComponent(id)}?tenant=worksyncpro`),
  applyForJob: (data: FormData) => fetch('/api/public/jobs/v1/applications?tenant=worksyncpro', {
    method: 'POST',
    body: data,
  }).then(async res => {
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'Failed to apply');
    return json;
  }),
};

export interface Tenant {
  id: string;
  slug: string;
  name: string;
  subdomain: string | null;
  customDomain: string | null;
  plan: string;
  features: string[];
  isActive: boolean;
  maxUsers: number;
  trialEndsAt: string | null;
  createdAt: string;
  updatedAt?: string;
  deletedAt: string | null;
  adminEmail: string;
  billingEmail?: string | null;
  userCount?: number;
  departmentCount?: number;
}

export interface DemoRequest {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  phone: string | null;
  companySize: string;
  message: string | null;
  status: 'NEW' | 'CONTACTED' | 'SCHEDULED' | 'CONVERTED' | 'REJECTED';
  notes: string | null;
  convertedTenantId: string | null;
  createdAt: string;
}

export interface Metrics {
  tenants: {
    total: number;
    active: number;
    trial: number;
    suspended: number;
  };
  planBreakdown: { plan: string; count: number }[];
  users: { total: number };
  demoRequests: { pending: number };
}

export interface TenantUsage {
  currentMonth: string;
  apiCallsThisMonth: number;
  loginsThisMonth: number;
  storageBytes: number;
  activeUsers: number;
  featureUsage: Record<string, number>;
  history: { month: string; apiCalls: number }[];
}
