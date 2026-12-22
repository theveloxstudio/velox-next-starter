import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // A built route that points to a missing page fails the type check.
  typedRoutes: true,
};

export default nextConfig;
