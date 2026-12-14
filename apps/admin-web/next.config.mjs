/** @type {import('next').NextConfig} */
// build: 2026-05-17 â€” QA hardening (proxy whitelist, timeout, platform tenant pagination)
import { fileURLToPath } from 'node:url';

const isProd = process.env.NODE_ENV === 'production';
// Dev only: without this, a stray lockfile above the repo makes Next.js pick the
// wrong root. Docker builds contain just this app, so they keep the default.
const devRoot = isProd ? {} : { turbopack: { root: fileURLToPath(new URL('../..', import.meta.url)) } };
const showcaseUrl = process.env.TENANT_SHOWCASE_URL || (isProd
  ? `https://showcase.${process.env.BASE_DOMAIN || 'orbitahr.app'}`
  : 'http://localhost:3000');
let showcaseOrigin;
try {
  showcaseOrigin = new URL(showcaseUrl).origin;
} catch {
  showcaseOrigin = "'self'";
}

// CSP â€” strict by default; relaxed for inline styles (Tailwind generates them)
// and Google Fonts. 'unsafe-inline' on script-src is needed for the anti-flicker
// theme init script in app/layout.tsx; tighten further by replacing it with a
// nonce if you remove that pattern.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://*.googletagmanager.com${isProd ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob: https: https://www.facebook.com",
  "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://www.facebook.com https://connect.facebook.net",
  `frame-src 'self' ${showcaseOrigin}`,
  // The CMS renders private drafts in a same-origin iframe. Keep framing
  // limited to this site so external pages still cannot embed the app.
  "frame-ancestors 'self'",
  "form-action 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  ...(isProd
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' }]
    : []),
];

const nextConfig = {
  output: 'standalone',
  ...devRoot,
  ...(process.env.CMS_QA_DIST_DIR ? { distDir: process.env.CMS_QA_DIST_DIR } : {}),
  poweredByHeader: false,
  // orbitahr.app is the only public host. 301 keeps the path and query string.
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www\\.orbitahr\\.app' }],
        destination: 'https://orbitahr.app/:path*',
        statusCode: 301,
      },
    ];
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // Platform admin screens share this host with the marketing site.
      {
        source: '/:section(login|dashboard|demo-requests|dev-test|email-templates|marketing|platform-access|settings|smtp-mailing|storage|tenants|website-cms)/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
    ];
  },
};

export default nextConfig;


