import type { NextConfig } from "next";

const isGithubPages = process.env.GITHUB_PAGES === "true";
const ghRepoName = process.env.GITHUB_REPOSITORY?.split("/")[1] || "Feathers-website";
const repoBasePath = isGithubPages ? `/${ghRepoName}` : "";

const nextConfig: NextConfig = {
  ...(isGithubPages
    ? {
        output: "export" as const,
        basePath: repoBasePath,
        assetPrefix: `${repoBasePath}/`,
        trailingSlash: true,
        images: {
          unoptimized: true,
        },
      }
    : {
        cacheComponents: true,
        partialPrefetching: true,
        serverExternalPackages: ["@electric-sql/pglite", "pg"],
        images: {
          formats: ["image/avif", "image/webp"],
          deviceSizes: [640, 750, 828, 1080, 1200, 1920],
          imageSizes: [64, 96, 128, 256, 384],
          minimumCacheTTL: 2592000,
        },
        experimental: {
          turbopackPluginRuntimeStrategy: "forceWorkerThreads" as const,
        },
        async headers() {
          return [
            {
              source: "/(hero|images|products)/:path*",
              headers: [
                {
                  key: "Cache-Control",
                  value: "public, max-age=2592000, stale-while-revalidate=86400",
                },
              ],
            },
          ];
        },
        async redirects() {
          return [
            {
              source: "/collections/rackets",
              destination: "/collections/racquets",
              permanent: true,
            },
            {
              source: "/collections/racket",
              destination: "/collections/racquets",
              permanent: true,
            },
            {
              source: "/collections/footwear",
              destination: "/collections/shoes",
              permanent: true,
            },
            {
              source: "/collections/essentials",
              destination: "/collections/accessories",
              permanent: true,
            },
            {
              source: "/collections/grips",
              destination: "/collections/accessories?group=Grips",
              permanent: true,
            },
            {
              source: "/collections/grip",
              destination: "/collections/accessories?group=Grips",
              permanent: true,
            },
          ];
        },
      }),
  env: {
    NEXT_PUBLIC_BASE_PATH: repoBasePath,
    ...(isGithubPages ? { NEXT_PUBLIC_ADMIN_API_MODE: "mock" } : {}),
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
