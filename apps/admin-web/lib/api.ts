import Cookies from 'js-cookie';

const BASE_URL =
  (typeof window !== 'undefined'
    ? (window as unknown as { __ENV?: { PLATFORM_API_URL?: string } }).__ENV?.PLATFORM_API_URL
    : process.env['PLATFORM_API_URL']) || 'http://localhost:4001';

function getToken(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  return Cookies.get('platform_token');
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getToken();
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers,
    },
  });

  if (res.status === 401) {
    Cookies.remove('platform_token');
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
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};

// ── Types ─────────────────────────────────────────────────────────────────────

export interface Tenant {
  id: string;
  slug: string;
  name: string;
  subdomain: string;
  customDomain: string | null;
  plan: string;
  features: string[];
  isActive: boolean;
  maxUsers: number;
  trialEndsAt: string | null;
  createdAt: string;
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
