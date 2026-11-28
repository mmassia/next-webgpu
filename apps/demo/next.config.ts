import type { NextConfig } from 'next';
import { withWebGPU } from 'next-webgpu/config';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['next-webgpu'],
};

export default withWebGPU(nextConfig);
