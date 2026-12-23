/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  typescript: {
    ignoreBuildErrors: false,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        port: '',
        pathname: '/**',
      },
    ],
  },
  devIndicators: false,
  experimental: { cpus: 2 },
  ...(process.env.npm_lifecycle_event === 'build:mobile' ? { output: 'export' } : {}),
  async headers() {
    return process.env.MOBILE_ORIGIN
      ? [
          {
            source: '/api/:path*',
            headers: [
              { key: 'Access-Control-Allow-Origin', value: process.env.MOBILE_ORIGIN },
              { key: 'Access-Control-Allow-Headers', value: 'Content-Type, Authorization' },
              { key: 'Access-Control-Allow-Methods', value: 'POST, OPTIONS' },
            ],
          },
        ]
      : [];
  },
};

if (nextConfig.output === 'export') delete nextConfig.headers;
module.exports = nextConfig;
