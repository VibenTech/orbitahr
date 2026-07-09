/**
 * Same-origin calls to `/api/*` — the Next.js BFF adds the Bearer token from the
 * httpOnly cookie. Never pass tokens via localStorage or an Authorization header
 * from the client.
 */
export function bffFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (init.headers) {
    new Headers(init.headers as HeadersInit).forEach((value, key) => headers.set(key, value));
  }
  return fetch(input, { ...init, credentials: "include", headers });
}
