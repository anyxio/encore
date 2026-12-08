import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Data lives in index (outside this app dir). Server-side fs reads only —
  // at build time for the pages, per request for the api/audio, api/sentence,
  // api/practice, api/word and api/graph route handlers; nothing is copied
  // into ui/.
};

export default nextConfig;
