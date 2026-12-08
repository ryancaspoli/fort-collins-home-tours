import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Listing photos come from many CDNs (Zillow, Redfin, Realtor.com, MLS),
  // so we use plain <img> tags instead of next/image remote patterns.
  reactStrictMode: true,
};

export default nextConfig;
