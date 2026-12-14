import type { NextConfig } from "next";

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
    ];
  },
};

export default nextConfig;
