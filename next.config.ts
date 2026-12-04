import type { NextConfig } from "next";

const isWebpack = process.env.NEXT_WEBPACK === "1" || process.argv.includes("--webpack");

const nextConfig: NextConfig = isWebpack
  ? {}
  : {
      reactCompiler: true,
      experimental: {
        turbopackRustReactCompiler: true,
      },
    };

export default nextConfig;
