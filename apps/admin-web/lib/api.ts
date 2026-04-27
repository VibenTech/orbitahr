function getBaseUrl(): string {
  if (typeof window === 'undefined') return 'http://localhost:4001';
  return (window as unknown as { __ENV?: { PLATFORM_API_URL?: string } }).__ENV?.PLATFORM_API_URL
    || 'http://localhost:4001';
}

function getCookie(name: string): string | undefined {
  return document.cookie
    .split('; ')
    .find(row => row.startsWith(`${name}=`))
    ?.split('=')[1];
}

function deleteCookie(name: string): void {
  document.cookie = `${name}=; Max-Age=0; path=/`;
}

function getToken(): string | undefined {
  return getCookie('platform_token');
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getToken();
  const res = await fetch(`${getBaseUrl()}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers,
    },
  });

  if (res.status === 401) {
    deleteCookie('platform_token');
    if (typeof window !== 'undefined') {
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

// ── Types ─────────────────────────────────────────────────────────────────────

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

export interface PlatformAdmin {
  id: string;
  email: string;
  name: string;
}
