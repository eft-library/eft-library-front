import type { NextConfig } from "next";
import path from "path";

const securityHeaders = [
  // Browsers keep using HTTPS for this host. No includeSubDomains: other hosts are not checked here.
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Other sites cannot show our pages in a frame.
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async rewrites() {
    return {
      // Airflow creates new snapshot paths after `next start`. Read these at
      // request time rather than using Next's startup list of public files.
      beforeFiles: [
        {
          source: "/static/modding/v3/:path*",
          destination: "/api/static/modding/v3/:path*",
        },
        {
          source: "/static/trader/v3/:path*",
          destination: "/api/static/trader/v3/:path*",
        },
      ],
    };
  },
  async redirects() {
    return [
      { source: "/kord-breach", destination: "/modifiers", permanent: true },
      { source: "/map", destination: "/map-of-tarkov/factory", permanent: true },
      { source: "/map/:id", destination: "/map-of-tarkov/:id", permanent: true },
      { source: "/ammo", destination: "/item/ammo", permanent: true },
      { source: "/arm-band", destination: "/item/arm-band", permanent: true },
      {
        source: "/armor-vest",
        destination: "/item/armor-vest",
        permanent: true,
      },
      { source: "/backpack", destination: "/item/backpack", permanent: true },
      { source: "/container", destination: "/item/container", permanent: true },
      {
        source: "/face-cover",
        destination: "/item/face-cover",
        permanent: true,
      },
      { source: "/glasses", destination: "/item/glasses", permanent: true },
      { source: "/head-wear", destination: "/item/headwear", permanent: true },
      { source: "/headwear", destination: "/item/headwear", permanent: true },
      { source: "/headset", destination: "/item/headset", permanent: true },
      { source: "/key", destination: "/item/key", permanent: true },
      { source: "/loot", destination: "/item/loot", permanent: true },
      { source: "/medical", destination: "/item/medical", permanent: true },
      {
        source: "/provisions",
        destination: "/item/provisions",
        permanent: true,
      },
      { source: "/rig", destination: "/item/rig", permanent: true },
      { source: "/weapon", destination: "/item/weapon", permanent: true },
    ];
  },
  turbopack: {
    root: path.join(__dirname, ".."),
  },
  cacheComponents: true,
  // Preserve existing link prefetch behavior during the Next.js 16.4 upgrade.
  partialPrefetching: false,
  productionBrowserSourceMaps: false,
  experimental: {
    serverSourceMaps: true,
  },
  cacheHandler: require.resolve(
    "next/dist/server/lib/incremental-cache/file-system-cache.js",
  ),
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "image.eftlibrary.com" },
      { protocol: "https", hostname: "assets.tarkov.dev" },
      { protocol: "https", hostname: "mirrors.creativecommons.org" },
    ],
    formats: ["image/avif", "image/webp"],
  },
  reactStrictMode: false,
};

export default nextConfig;
