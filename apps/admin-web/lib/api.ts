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

  const data = await res.json() as T;
  if (!res.ok) {
    const err = data as { error?: string };
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return data;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  put: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'PUT', body: JSON.stringify(body) }),
  delete: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'DELETE', ...(body !== undefined && { body: JSON.stringify(body) }) }),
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

export interface PlatformAdmin {
  id: string;
  email: string;
  name: string;
}
