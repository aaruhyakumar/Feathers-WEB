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
        experimental: {
          turbopackPluginRuntimeStrategy: "forceWorkerThreads" as const,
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
