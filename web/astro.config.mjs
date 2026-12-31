import { readFileSync } from 'node:fs'
import { defineConfig } from 'astro/config'
import node from '@astrojs/node'
import react from '@astrojs/react'

const { RBS_TLS_CERT, RBS_TLS_KEY } = process.env
if (Boolean(RBS_TLS_CERT) !== Boolean(RBS_TLS_KEY)) {
  throw new Error('Set both RBS_TLS_CERT and RBS_TLS_KEY')
}

export default defineConfig({
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  integrations: [react()],
  // Blood validates the unmodified Origin for every proxied write.
  security: { checkOrigin: false },
  server: { host: process.env.RBS_BIND_HOST ?? '127.0.0.1', port: 3000 },
  vite: { server: {
    strictPort: true,
    https: RBS_TLS_CERT && RBS_TLS_KEY ? {
      cert: readFileSync(RBS_TLS_CERT), key: readFileSync(RBS_TLS_KEY),
    } : undefined,
  } },
  outDir: './dist-astro',
})
