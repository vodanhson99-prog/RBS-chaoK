import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'

export default defineConfig(({ mode }) => {
  const guest = mode === 'pickup'
  return {
    plugins: [svelte()],
    publicDir: false,
    build: {
      outDir: 'dist-app',
      emptyOutDir: !guest,
      assetsDir: guest ? 'guest' : 'ops',
      rolldownOptions: { input: guest ? ['pickup.html'] : ['booth.html', 'staff.html'] },
    },
  }
})
