import type { NextConfig } from "next";

const withSentry = (() => {
  try {
    const { withSentryConfig } = require("@sentry/nextjs");
    return (c: NextConfig) => withSentryConfig(c, { silent: true });
  } catch { return (c: NextConfig) => c; }
})();

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: { remotePatterns: [{ hostname: "**.fbcdn.net" }, { hostname: "**.facebook.com" }] },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default withSentry(nextConfig);
