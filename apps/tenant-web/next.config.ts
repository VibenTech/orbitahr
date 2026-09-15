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
};

export default nextConfig;
