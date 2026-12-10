import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  // Automation and integration configuration is managed by the developer, not in the client-facing portal.
  async redirects() {
    return ["/automations", "/integrations"].flatMap((p) => [
      { source: p, destination: "/dashboard", permanent: false },
      { source: `${p}/:path*`, destination: "/dashboard", permanent: false },
    ]);
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
