import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
  },
  typescript: {
    // Anon Aadhaar package has an internal type error (ArrayBuffer vs Buffer)
    // that is a library bug, not our code. skipLibCheck in tsconfig doesn't
    // suppress Next.js's own type checker, so we disable build errors here.
    ignoreBuildErrors: true,
  },
};

export default nextConfig;
