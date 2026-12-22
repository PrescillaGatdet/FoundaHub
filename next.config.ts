import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

// `FOUNDA_TARGET=cloudflare` (set by the preview/deploy scripts) builds for
// Cloudflare Workers: the Prisma client is swapped for its Workers build, which
// ships the query engine's WebAssembly as a bundled module instead of compiling
// it at runtime (Workers forbid runtime WebAssembly compilation).
const cloudflare = process.env.FOUNDA_TARGET === "cloudflare";

// Sent with every response. Founda can't be framed by other sites, browsers
// must trust the declared content type, and only Founda pages may ask for the
// camera and microphone (the Live Workspace).
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), payment=(), usb=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  ...(cloudflare && {
    turbopack: {
      resolveAlias: {
        "@/app/generated/prisma/client": "./app/generated/prisma-workers/client.ts",
      },
    },
  }),
};

export default nextConfig;

// `next dev` only: gives getCloudflareContext() the bindings from
// wrangler.jsonc, so the AI Founder Agent reaches Workers AI locally. The
// database still uses DATABASE_URL under Node (see lib/prisma.ts).
if (process.env.NODE_ENV === "development") {
  void initOpenNextCloudflareForDev();
}
