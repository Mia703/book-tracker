import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Room for import files (up to 4 MB) and the rows sent back to save.
      bodySizeLimit: "6mb",
    },
  },
  async redirects() {
    return [
      { source: "/pages/library", destination: "/library", permanent: true },
      { source: "/pages/auth/:path*", destination: "/", permanent: true },
    ];
  },
};

export default nextConfig;
