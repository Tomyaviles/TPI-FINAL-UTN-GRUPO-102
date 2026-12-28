
import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // Define explícitamente la raíz del proyecto.
  outputFileTracingRoot: path.resolve(__dirname),
};

export default nextConfig;
