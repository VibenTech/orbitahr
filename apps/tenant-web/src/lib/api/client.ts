export class ApiError extends Error {
  constructor(message: string, public readonly status: number, public readonly data: unknown) {
    super(message);
    this.name = "ApiError";
  }
}

// Core API client for the OrbitaHR tenant backend.
//
// All requests go to relative `/api/*` paths and are routed through the Next.js
// BFF proxy (`app/api/[...path]/route.ts`), which injects the auth token (from an
// httpOnly cookie) and `X-Tenant-Slug` before forwarding to tenant-api. The
// browser never sees the backend URL, the token, or the slug.
//
// Domain-specific request groups (auth, employees, leave, …) live in sibling
// files and build on `apiRequest`. This file owns only the shared transport:
// types, the fetch wrapper, and the silent-refresh-on-401 retry.
import { redirectToLogin } from "@/lib/auth-redirect";

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface PaginationQuery {
  page?: number;
  limit?: number;
}

export interface SortQuery {
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export type FilterQuery = Record<string, string | number | boolean | undefined>;

// Fired when the backend reports the session's workspace no longer exists
// (403 "Workspace access revoked" — e.g. another admin deleted it). The
// auth store registers a handler that switches the session to a surviving
// workspace; registration avoids a client → store circular import.
let onWorkspaceAccessRevoked: (() => void) | null = null;

export function setWorkspaceAccessRevokedHandler(handler: () => void): void {
  onWorkspaceAccessRevoked = handler;
}

// Singleton refresh promise so concurrent 401s trigger only one refresh call.
let refreshPromise: Promise<boolean> | null = null;

function tryRefreshToken(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "same-origin",
    })
      .then((r) => r.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

/**
 * Perform a request against the BFF. On a 401 (outside the login page) it attempts
 * a single silent token refresh and retries once; if that fails it redirects to login.
 */
export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
  _isRetry = false,
): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  // Default to JSON unless sending FormData or a caller-set Content-Type.
  if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const config: RequestInit = {
    ...options,
    credentials: "same-origin",
    headers,
  };

  try {
    const response = await fetch(endpoint, config);

    if (!response.ok) {
      if (
        response.status === 401 &&
        !_isRetry &&
        typeof window !== "undefined" &&
        !window.location.pathname.includes("/login")
      ) {
        const refreshed = await tryRefreshToken();
        if (refreshed) {
          return apiRequest<T>(endpoint, options, true);
        }
        redirectToLogin();
        throw new Error("Session expired. Please log in again.");
      }

      let errorMessage = `HTTP error! status: ${response.status}`;
      let errorBody: unknown = null;
      try {
        errorBody = await response.json();
        errorMessage = (errorBody as { message?: string })?.message || errorMessage;
      } catch {
        errorMessage = response.statusText || errorMessage;
      }

      if (
        response.status === 401 &&
        typeof window !== "undefined" &&
        !window.location.pathname.includes("/login")
      ) {
        redirectToLogin();
      }

      if (response.status === 403 && /workspace access revoked/i.test(errorMessage)) {
        // Fire-and-forget: the request still fails, but the registered
        // handler re-anchors the session on a surviving workspace.
        onWorkspaceAccessRevoked?.();
      }

      const err = new ApiError(errorMessage, response.status, errorBody);
      // Full parsed body — mutation error handlers read structured payloads
      // from here (e.g. the 409 migrate-conflict list).
      throw err;
    }

    return (await response.json()) as ApiResponse<T>;
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes("Failed to fetch")) {
        throw new Error(
          "Unable to connect to server. Please check your internet connection and try again.",
        );
      }
      throw error;
    }
    throw new Error("Network error occurred");
  }
}

/** Build a `?a=b&c=d` query string, skipping undefined/null/empty values. */
export function toQueryString(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}
