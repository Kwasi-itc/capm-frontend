/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.teamwork.com',
      },
    ],
  },
}

module.exports = nextConfig

