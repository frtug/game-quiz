/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Fixed at build time, so an open overlay can tell that a newer version is live.
  env: { APP_VERSION: process.env.VERCEL_GIT_COMMIT_SHA ?? "" },
};

export default nextConfig;
