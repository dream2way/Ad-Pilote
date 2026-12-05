import type { NextConfig } from "next";

const isWebpack = process.env.NEXT_WEBPACK === "1" || process.argv.includes("--webpack");
const isExport = process.env.NEXT_EXPORT === "1";

const nextConfig: NextConfig = {
  ...(isWebpack
    ? {}
    : {
        reactCompiler: true,
        experimental: {
          turbopackRustReactCompiler: true,
        },
      }),
  ...(isExport
    ? {
        output: "export",
        images: { unoptimized: true },
      }
    : {}),
};

export default nextConfig;
