import type { NextConfig } from 'next';

// In development the browser talks to this origin and Next forwards API
// traffic to the backend (like nginx does in production), so no CORS setup is
// needed. Set NEXT_PUBLIC_API_URL=/graphql in .env.local to use it.
const backend = process.env.BACKEND_ORIGIN ?? 'http://localhost:4000';

const nextConfig: NextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  // The old SPA URLs had no trailing slash; keep them identical.
  trailingSlash: false,
  // Always put <title>, description and Open Graph tags in <head> of the first
  // HTML instead of streaming them later: link-preview crawlers (WhatsApp,
  // Telegram, Facebook) and audits read only the head.
  htmlLimitedBots: /.*/,
  async rewrites() {
    return [
      { source: '/graphql', destination: `${backend}/graphql` },
      { source: '/uploads/:path*', destination: `${backend}/uploads/:path*` },
      { source: '/socket.io/:path*', destination: `${backend}/socket.io/:path*` },
      { source: '/ai/:path*', destination: `${backend}/ai/:path*` },
      { source: '/payments/:path*', destination: `${backend}/payments/:path*` },
    ];
  },
};

export default nextConfig;
