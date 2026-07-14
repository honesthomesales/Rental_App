/** @type {import('next').NextConfig} */
const isProd = process.env.NODE_ENV === 'production';

const nextConfig = {
  output: 'export',
  basePath: isProd ? '/Rental_App' : '',
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  swcMinify: true,
  // SECURITY_BUNDLE_SCAN=1 may skip type/lint gates for offline bundle inspection only.
  // Normal builds (unset) remain strict and are never weakened by default.
  typescript: {
    ignoreBuildErrors: process.env.SECURITY_BUNDLE_SCAN === '1',
  },
  eslint: {
    ignoreDuringBuilds: process.env.SECURITY_BUNDLE_SCAN === '1',
  },
};

module.exports = nextConfig;
