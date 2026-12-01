import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Uploads are streamed through route handlers; allow up to the 10 MB file limit plus form overhead.
  experimental: { serverActions: { bodySizeLimit: "11mb" } },
};

export default nextConfig;
