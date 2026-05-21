import { authenticatePlatformJwt } from '@worksyncpro/shared-middleware';

/**
 * Platform admin authentication — `Authorization: Bearer <PLATFORM_JWT>`.
 *
 * ## CSRF (SEC-012)
 *
 * These routes are **not** session-cookie authenticated: the browser does not automatically
 * attach the platform JWT to cross-site requests. Combined with `PLATFORM_CORS_ORIGINS`
 * allowlisting in `index.ts`, classic CSRF against `POST/PUT/PATCH/DELETE` is not the same
 * risk model as double-submit cookies for cookie-based sessions.
 *
 * **Admin-web** should keep sending the token only via the app BFF / `Authorization` header
 * (never reflect the platform JWT into a third-party-readable cookie). If you later expose
 * platform-api directly to browsers with `Cookie` auth, add explicit CSRF (e.g. double-submit
 * cookie + `X-CSRF-Token`) for all state-changing methods.
 */
export const requirePlatformAuth = authenticatePlatformJwt;
