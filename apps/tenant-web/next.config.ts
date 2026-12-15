import type { NextConfig } from "next";
import path from "node:path";

const allowedHosts = [
  "localhost",
  "127.0.0.1",
  "*.run.app",
  "*.google.com",
];

if (process.env.NG_ALLOWED_HOSTS) {
  allowedHosts.push(process.env.NG_ALLOWED_HOSTS);
}
if (process.env.APP_URL) {
  try {
    allowedHosts.push(new URL(process.env.APP_URL).host);
  } catch {
    // ignore
  }
}

const nextConfig: NextConfig = {
  output: "standalone",
  // Dev only: without this, a stray lockfile above the repo makes Next.js pick
  // the wrong root. Docker builds contain just this app, so they keep the default.
  ...(process.env.NODE_ENV === "production" ? {} : { turbopack: { root: path.resolve(process.cwd(), "../..") } }),
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  allowedDevOrigins: allowedHosts,
  // "www" is not a workspace. If the *.orbitahr.app wildcard sends it here,
  // forward it to the public site instead of showing a tenant login.
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www\\.orbitahr\\.app" }],
        destination: "https://orbitahr.app/:path*",
        statusCode: 301,
      },
      // The dashboard lives at "/"; older notification links point at /dashboard.
      { source: "/dashboard", destination: "/", permanent: false },
    ];
  },
};

export default nextConfig;
