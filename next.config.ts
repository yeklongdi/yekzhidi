import type { NextConfig } from "next";

const isStaticExport = process.env.STATIC_EXPORT === "true";
const basePath = isStaticExport ? (process.env.NEXT_PUBLIC_BASE_PATH ?? "/yekzhidi") : "";

const nextConfig: NextConfig = {
  ...(isStaticExport
    ? {
        output: "export",
        trailingSlash: true,
        basePath,
        assetPrefix: basePath ? `${basePath}/` : undefined,
      }
    : {}),
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
