/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // The share images read a bundled font at runtime; make sure serverless builds ship it.
  experimental: { outputFileTracingIncludes: { '/**': ['./src/assets/Poppins-Bold.ttf'] } },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    ] }];
  },
  // Links to the old site land somewhere useful.
  async redirects() {
    return [
      ...['/wikirush/:path*', '/records', '/submit'].map((source) => ({ source, destination: '/', permanent: false })),
      ...['/matchup/:path*', '/matchups', '/d/:path*'].map((source) => ({ source, destination: '/browse', permanent: false })),
      { source: '/leaderboard', destination: '/top', permanent: false },
      { source: '/profile', destination: '/me', permanent: false },
    ];
  },
};
export default nextConfig;
