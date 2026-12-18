import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "@react-pdf/renderer", "postgres"],
  outputFileTracingIncludes: {
    "/**": ["./drizzle/**/*", "./public/brand/**/*", "./assets/fonts/**/*"],
  },
  images: {
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    remotePatterns: [
      { protocol: "https", hostname: "api.founderscdi.uz" },
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
      { protocol: "https", hostname: "i.ytimg.com" },
      { protocol: "https", hostname: "foundersenglishschool.uz" },
    ],
    formats: ["image/avif", "image/webp"],
  },
  poweredByHeader: false,
  // Speaking was removed: old links and bookmarks land on the map instead of a 404
  async redirects() {
    // The site moved to its own server (founderscdi.uz). The old Vercel copy only forwards there, so nobody
    // works in its stale database and its bot webhook and jobs stay off.
    if (process.env.VERCEL) return [{ source: "/:path*", destination: "https://founderscdi.uz/:path*", permanent: false }];
    return [
      { source: "/student/speaking", destination: "/student/world", permanent: true },
      { source: "/student/speaking/:path*", destination: "/student/world", permanent: true },
      { source: "/speaking", destination: "/student/world", permanent: true },
      { source: "/speaking/:path*", destination: "/student/world", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        ],
      },
    ];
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
