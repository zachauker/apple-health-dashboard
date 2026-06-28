import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  webpack(config) {
    config.output.workerChunkLoading = false
    return config
  },
}

export default nextConfig
