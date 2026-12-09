import type { NextConfig } from "next";

/**
 * Security headers applied to every response.
 *
 * CSP is deliberately NOT set here — it needs a per-request nonce for Next's
 * inline bootstrap scripts, so it is generated in `src/proxy.ts` instead.
 */
const securityHeaders = [
  // Stop browsers guessing a MIME type different from the declared one.
  // This is what turns an "image" upload that is really HTML into stored XSS.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Don't leak the page a student came from (which may contain a search query)
  // to third-party origins.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  // Browsers ignore this when it arrives over plain HTTP, so it does nothing
  // locally and everything on the deployed site. The directive that *does*
  // break a local HTTP server is `upgrade-insecure-requests`, which lives in
  // proxy.ts and is keyed to the transport rather than to the build.
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const nextConfig: NextConfig = {
  // Cache Components is off on purpose.
  //
  // CampusCart is almost entirely per-user dynamic data: the session, the cart,
  // order state and live listing availability. With `cacheComponents: true`
  // every one of those reads has to sit inside an explicit Suspense boundary or
  // the build fails. That is the right trade for a mostly-static marketing site
  // and the wrong one here.
  cacheComponents: false,

  // `sharp` is a native binary. Keep it out of the bundler.
  serverExternalPackages: ["sharp", "@prisma/client"],

  images: {
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
    ],
  },

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },

  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
