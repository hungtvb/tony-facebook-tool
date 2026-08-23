import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow FB images
  images: { remotePatterns: [{ hostname: "**.fbcdn.net" }, { hostname: "**.facebook.com" }] },
};

export default nextConfig;
